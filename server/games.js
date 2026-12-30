// Scores are never taken from the client: the server replays the recorded moves with the same rules.
// Game points are practice points, kept apart from the task-point ledger and capped per day.
const crypto = require('node:crypto');
const A = require('../core/arcade');
const { tx } = require('./db');
const fail = (code, m) => { const e = new Error(m); e.code = code; throw e; };
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
function init(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS game_runs(id INTEGER PRIMARY KEY, user TEXT NOT NULL, game TEXT NOT NULL, mode TEXT NOT NULL, key TEXT NOT NULL, level INTEGER NOT NULL, score INTEGER NOT NULL, stars INTEGER NOT NULL, won INTEGER NOT NULL, hash TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE(user,hash));
  CREATE TABLE IF NOT EXISTS game_points(user TEXT NOT NULL, game TEXT NOT NULL, key TEXT NOT NULL, points INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY(user,game,key));`);
}
function submit(db, user, body, now = Date.now()) {
  const { game, mode, level, key, log } = body;
  if (!A.LEVELS[game] || !['level', 'daily'].includes(mode)) fail('BAD_RUN', 'Unknown game.');
  const opts = A.setup(game, mode, level, now);
  if (opts.key !== key) fail('EXPIRED', 'That challenge has ended.');
  let r;
  try { r = A.replay(game, opts, log); } catch (e) { fail('BAD_RUN', e.message); }
  if (!r.done) fail('BAD_RUN', 'This game was not finished.');
  const hash = crypto.createHash('sha256').update(JSON.stringify([game, mode, key, log])).digest('hex');
  return tx(db, () => {
    try { db.prepare('INSERT INTO game_runs(user,game,mode,key,level,score,stars,won,hash,at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(user, game, mode, key, opts.level, r.score, r.stars, r.won ? 1 : 0, hash, now); }
    catch { fail('DUPLICATE', 'This game has already been recorded.'); }
    let points = 0, capped = false;
    if (r.won && !db.prepare('SELECT 1 FROM game_points WHERE user=? AND game=? AND key=?').get(user, game, key)) {
      const today = db.prepare('SELECT COALESCE(SUM(points),0) n FROM game_points WHERE user=? AND day=?').get(user, dayOf(now)).n;
      points = Math.max(0, Math.min(mode === 'daily' ? A.DAILY_POINTS : A.REWARD[opts.level - 1], A.DAILY_CAP - today));
      if (points) db.prepare('INSERT INTO game_points VALUES(?,?,?,?,?)').run(user, game, key, points, dayOf(now)); else capped = true;
    }
    return { score: r.score, won: r.won, points, capped };
  });
}
// Everything the Games screens need: own progress and history, plus the best ten per level.
function state(db, user, now = Date.now()) {
  const q = db.prepare('SELECT COALESCE(NULLIF(u.username,\'\'),u.uid) name, MAX(r.score) score FROM game_runs r JOIN users u ON u.id=r.user WHERE r.game=? AND r.key=? GROUP BY r.user ORDER BY score DESC LIMIT 10');
  const boards = {}, progress = {};
  for (const game in A.LEVELS) {
    boards[game] = {};
    for (let l = 1; l <= A.LEVELS[game]; l++) boards[game]['L' + l] = q.all(game, 'L' + l).map((r) => ({ ...r }));
  }
  if (!user) return { boards, progress, runs: [], points: 0, today: 0 };
  for (const r of db.prepare("SELECT game,key,MAX(stars) stars,MAX(score) best FROM game_runs WHERE user=? AND mode='level' GROUP BY game,key").all(user)) (progress[r.game] ||= {})[r.key] = { stars: r.stars, best: r.best };
  const runs = db.prepare('SELECT game,mode,key,level,score,won,at FROM game_runs WHERE user=? ORDER BY id DESC LIMIT 60').all(user).map((r) => ({ ...r, won: !!r.won }));
  const sum = (where, ...a) => db.prepare('SELECT COALESCE(SUM(points),0) n FROM game_points WHERE user=?' + where).get(user, ...a).n;
  return { boards, progress, runs, points: sum(''), today: sum(' AND day=?', dayOf(now)) };
}
module.exports = { init, submit, state };
