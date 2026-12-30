// Scores are never taken from the client: the server replays the recorded controls with the same rules.
const crypto = require('node:crypto');
const A = require('../core/arcade');
const { tx } = require('./db');
const fail = (code, m) => { const e = new Error(m); e.code = code; throw e; };
function init(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY, user TEXT NOT NULL, game TEXT NOT NULL, mode TEXT NOT NULL, key TEXT NOT NULL, level INTEGER NOT NULL, score INTEGER NOT NULL, won INTEGER NOT NULL, stats TEXT NOT NULL, hash TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE(user,hash));
  CREATE TABLE IF NOT EXISTS game_rewards(user TEXT NOT NULL, game TEXT NOT NULL, key TEXT NOT NULL, PRIMARY KEY(user,game,key));`);
}
function submit(db, user, body, now = Date.now()) {
  const { game, mode, level, key, log } = body;
  if (!A.LEVELS[game] || !['level', 'daily', 'weekly'].includes(mode)) fail('BAD_RUN', 'Unknown game.');
  const opts = A.setup(game, mode, level, now);
  if (opts.key !== key) fail('EXPIRED', 'That challenge has ended.');
  const r = A.replay(game, opts, log);
  const hash = crypto.createHash('sha256').update(JSON.stringify([game, mode, key, log])).digest('hex');
  const stats = { crashes: r.s.crashes, lives: r.s.lives, coins: r.s.coins, wave: r.s.wave };
  return tx(db, () => {
    let id;
    try { id = db.prepare('INSERT INTO runs(user,game,mode,key,level,score,won,stats,hash,at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(user, game, mode, key, opts.level, r.score, r.won ? 1 : 0, JSON.stringify(stats), hash, now).lastInsertRowid; }
    catch { fail('DUPLICATE', 'This game has already been recorded.'); }
    let points = 0;
    if (mode === 'daily' && r.won && db.prepare('INSERT OR IGNORE INTO game_rewards VALUES(?,?,?)').run(user, game, key).changes) {
      points = A.DAILY_POINTS;
      db.prepare('INSERT INTO ledger(user,completion,points,reason,at) VALUES(?,?,?,?,?)').run(user, -Number(id), points, 'Daily challenge: ' + game, now);
    }
    return { score: r.score, won: r.won, points };
  });
}
// Level boards and this week's tournament; best score per member.
function boards(db, now = Date.now()) {
  const q = db.prepare('SELECT COALESCE(NULLIF(u.username,\'\'),u.uid) name, MAX(r.score) score FROM runs r JOIN users u ON u.id=r.user WHERE r.game=? AND r.mode=? AND r.key=? GROUP BY r.user ORDER BY score DESC LIMIT 10');
  const out = {};
  for (const game in A.LEVELS) {
    out[game] = {};
    for (let l = 1; l <= A.LEVELS[game]; l++) out[game]['L' + l] = q.all(game, 'level', 'L' + l).map((r) => ({ ...r }));
    for (const mode of ['daily', 'weekly']) { const k = A.setup(game, mode, 0, now).key; out[game][k] = q.all(game, mode, k).map((r) => ({ ...r })); }
  }
  return out;
}
const mine = (db, user) => db.prepare('SELECT game,mode,key,level,score,won,stats,at FROM runs WHERE user=? ORDER BY id DESC LIMIT 200').all(user).map((r) => ({ ...r, won: !!r.won, stats: JSON.parse(r.stats) }));
module.exports = { init, submit, boards, mine };
