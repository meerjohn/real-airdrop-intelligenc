// Scores are never taken from the client: arcade runs are replayed move by move with the same rules,
// and challenge puzzles are created and checked here. Points are capped per day.
const crypto = require('node:crypto');
const A = require('../core/arcade');
const C = require('../core/challenges');
const Settings = require('./settings');
const P = require('./points');
const { fail } = require('./db');
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
const earnedToday = async (db, userId, game, now) => (await db.one(`SELECT COALESCE(SUM(points),0) AS n FROM game_points WHERE userId=? AND day=? AND game ${game ? 'LIKE' : 'NOT LIKE'} 'c-%'`, userId, dayOf(now))).n;
async function pay(t, userId, game, key, points, cap, now) {
  if (await t.one('SELECT 1 FROM game_points WHERE userId=? AND game=? AND key=?', userId, game, key)) return { points: 0, capped: false };
  const n = Math.max(0, Math.min(points, cap - (await earnedToday(t, userId, game.startsWith('c-'), now))));
  if (!n) return { points: 0, capped: points > 0 };
  await t.run('INSERT INTO game_points(userId,game,key,points,day) VALUES(?,?,?,?,?)', userId, game, key, n, dayOf(now));
  return { points: n, capped: false };
}
async function submit(db, userId, body, now = Date.now()) {
  const { game, mode, level, key, log } = body;
  if (!A.LEVELS[game] || !['level', 'daily'].includes(mode)) fail('BAD_RUN', 'Unknown game.');
  const opts = A.setup(game, mode, level, now);
  if (opts.key !== key) fail('EXPIRED', 'That challenge has ended.');
  let r;
  try { r = A.replay(game, opts, log); } catch (e) { fail('BAD_RUN', e.message); }
  if (!r.done) fail('BAD_RUN', 'This game was not finished.');
  const hash = crypto.createHash('sha256').update(JSON.stringify([game, mode, key, log])).digest('hex');
  const rw = await Settings.get(db, 'arcade');
  return db.tx(async (t) => {
    if (!(await t.run('INSERT INTO game_runs(userId,game,mode,key,level,score,stars,won,hash,at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(userId,hash) DO NOTHING', userId, game, mode, key, opts.level, r.score, r.stars, r.won ? 1 : 0, hash, now))) fail('DUPLICATE', 'This game has already been recorded.');
    const paid = r.won ? await pay(t, userId, game, key, mode === 'daily' ? rw.daily : rw.levels[opts.level - 1], rw.cap, now) : { points: 0, capped: false };
    return { score: r.score, won: r.won, ...paid };
  }, 'games:' + userId);
}
// Challenge games: start gives the puzzle, finish checks the answer. The seed never leaves the server.
async function start(db, userId, { game, difficulty }, now = Date.now()) {
  if (!C.GAMES[game] || !C.DIFFICULTIES.includes(difficulty)) fail('BAD_RUN', 'Unknown game.', 400);
  if ((await db.one('SELECT COUNT(*) AS n FROM challenges WHERE userId=? AND startedAt>?', userId, now - 3600000)).n >= 60) fail('SLOW_DOWN', 'Too many games in one hour. Take a short break.', 429);
  const id = crypto.randomUUID(), seed = crypto.randomInt(1, 2 ** 31);
  await db.run('INSERT INTO challenges(id,userId,game,difficulty,seed,startedAt) VALUES(?,?,?,?,?,?)', id, userId, game, difficulty, seed, now);
  return { id, puzzle: C.create(game, difficulty, seed).open };
}
async function finish(db, userId, { id, answer }, now = Date.now()) {
  const rw = await Settings.get(db, 'challenges');
  return db.tx(async (t) => {
    const c = (await t.one('SELECT * FROM challenges WHERE id=? AND userId=?', String(id), userId)) || fail('BAD_RUN', 'Unknown game.', 404);
    if (c.finishedAt) fail('DUPLICATE', 'This game has already been recorded.');
    const r = C.grade(c.game, c.difficulty, c.seed, answer, now - c.startedAt);
    const paid = r.won ? await pay(t, userId, 'c-' + c.game, `${c.difficulty}:${dayOf(now)}`, rw[c.difficulty], rw.cap, now) : { points: 0, capped: false };
    await t.run('UPDATE challenges SET finishedAt=?, score=?, won=?, points=? WHERE id=?', now, r.score, r.won ? 1 : 0, paid.points, c.id);
    return { ...r, ...paid };
  }, 'games:' + userId);
}
const NAME = "COALESCE(NULLIF(u.username,''),u.uid)";
async function challengeState(db, userId) {
  const boards = {};
  for (const r of await db.all(`SELECT c.game,c.difficulty,${NAME} AS name,MAX(c.score) AS score FROM challenges c JOIN users u ON u.id=c.userId WHERE c.won=1 AND u.status='active' GROUP BY c.game,c.difficulty,u.id ORDER BY score DESC`)) {
    const list = ((boards[r.game] ||= {})[r.difficulty] ||= []);
    if (list.length < 10) list.push({ name: r.name, score: r.score });
  }
  const best = {};
  if (userId) for (const r of await db.all('SELECT game,difficulty,MAX(score) AS score FROM challenges WHERE userId=? AND won=1 GROUP BY game,difficulty', userId)) (best[r.game] ||= {})[r.difficulty] = r.score;
  return { boards, best, rewards: await Settings.get(db, 'challenges') };
}
// Everything the Games screens need: own progress and history, plus the best ten per level.
async function state(db, userId, now = Date.now()) {
  const boards = {}, progress = {};
  for (const game in A.LEVELS) { boards[game] = {}; for (let l = 1; l <= A.LEVELS[game]; l++) boards[game]['L' + l] = []; }
  for (const r of await db.all(`SELECT g.game,g.key,${NAME} AS name,MAX(g.score) AS score FROM game_runs g JOIN users u ON u.id=g.userId WHERE g.mode='level' AND u.status='active' GROUP BY g.game,g.key,u.id ORDER BY score DESC`)) {
    const list = boards[r.game]?.[r.key];
    if (list && list.length < 10) list.push({ name: r.name, score: r.score });
  }
  const challenges = await challengeState(db, userId);
  if (!userId) return { boards, progress, runs: [], points: 0, today: 0, challenges };
  for (const r of await db.all("SELECT game,key,MAX(stars) AS stars,MAX(score) AS best FROM game_runs WHERE userId=? AND mode='level' GROUP BY game,key", userId)) (progress[r.game] ||= {})[r.key] = { stars: r.stars, best: r.best };
  const runs = (await db.all('SELECT game,mode,key,level,score,won,at FROM game_runs WHERE userId=? ORDER BY id DESC LIMIT 60', userId)).map((r) => ({ ...r, won: !!r.won }));
  const total = async (where, ...a) => (await db.one('SELECT COALESCE(SUM(points),0) AS n FROM game_points WHERE userId=?' + where, userId, ...a)).n;
  return { boards, progress, runs, points: await total(''), today: await total(' AND day=?', dayOf(now)), challenges };
}
module.exports = { submit, start, finish, state };
