const R = require('../core/tasks');
const { tx } = require('./db');
const fail = (code, m) => { const e = new Error(m); e.code = code; throw e; };
function init(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, createdAt INTEGER NOT NULL, seenAt INTEGER NOT NULL, verifiedAt INTEGER);
  CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS completions(id INTEGER PRIMARY KEY, user TEXT NOT NULL, task TEXT NOT NULL, period TEXT NOT NULL, status TEXT NOT NULL, proof TEXT, at INTEGER NOT NULL, reviewedBy TEXT);
  CREATE UNIQUE INDEX IF NOT EXISTS one_open ON completions(user,task,period) WHERE status!='rejected';
  CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, user TEXT NOT NULL, completion INTEGER NOT NULL UNIQUE, points INTEGER NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  if (!db.prepare('SELECT 1 FROM tasks').get()) R.DEFAULTS.forEach((t) => saveTask(db, t));
  R.DEFAULTS.filter((t) => t.verify === 'auto').forEach((t) => { if (!db.prepare('SELECT 1 FROM tasks WHERE id=?').get(t.id)) saveTask(db, t); });
}
// Automatic missions are checked against the server's own records, never against the client.
const METRICS = {
  verified: (db, u) => (db.prepare('SELECT verifiedAt FROM users WHERE id=?').get(u)?.verifiedAt ? 1 : 0),
  seats: (db, u) => db.prepare('SELECT COUNT(*) n FROM entries WHERE wallet=? AND walletVerified=1').get(u).n,
  checkins: (db, u) => db.prepare("SELECT COUNT(*) n FROM completions WHERE user=? AND task='checkin' AND status='done'").get(u).n,
  referrals: (db, u) => db.prepare('SELECT COUNT(*) n FROM referrals WHERE referrer=? AND qualifiedAt IS NOT NULL').get(u).n,
};
function saveTask(db, t) {
  if (!/^[a-z0-9-]{1,40}$/.test(t.id || '') || !t.title || !Number.isInteger(t.points) || t.points < 0) fail('BAD_TASK', 'A task needs an id, a title and whole-number points.');
  if (t.verify === 'auto' && (!METRICS[t.metric] || !Number.isInteger(t.goal) || t.goal < 1)) fail('BAD_TASK', 'An automatic mission needs a known measure and a goal.');
  if (!['daily', 'social', 'special', 'mission'].includes(t.group) || !['checkin', 'review', 'auto'].includes(t.verify)) fail('BAD_TASK', 'Unknown task group or verification method.');
  db.prepare('INSERT INTO tasks VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(t.id, JSON.stringify(t));
}
const tasks = (db) => db.prepare('SELECT body FROM tasks').all().map((r) => JSON.parse(r.body));
// The verified wallet address is the account.
const upsertUser = (db, id, now = Date.now()) => db.prepare('INSERT INTO users(id,createdAt,seenAt) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET seenAt=excluded.seenAt').run(id, now, now);
const award = (db, user, completion, task, now) => db.prepare('INSERT INTO ledger(user,completion,points,reason,at) VALUES(?,?,?,?,?)').run(user, completion, task.points, task.title, now);
// Nothing is awarded on a click: check-in is dated by the server, everything else waits for review.
async function submit(db, user, taskId, proofText, { now = Date.now() } = {}) {
  const t = tasks(db).find((x) => x.id === taskId);
  if (!t || !R.live(t, now)) fail('NOT_LIVE', 'This task is not open.');
  let status = 'pending';
  if (t.verify === 'checkin') status = 'done';
  if (t.verify === 'auto') { if (METRICS[t.metric](db, user) < t.goal) fail('NOT_REACHED', 'This mission is not complete yet.'); status = 'done'; }
  if (t.verify === 'review' && !String(proofText || '').trim()) fail('NO_PROOF', 'Add your proof before submitting.');
  return tx(db, () => {
    let id;
    try { id = db.prepare('INSERT INTO completions(user,task,period,status,proof,at) VALUES(?,?,?,?,?,?)').run(user, t.id, R.period(t, now), status, String(proofText || '').slice(0, 500), now).lastInsertRowid; }
    catch (e) { fail('DUPLICATE', 'You have already completed or submitted this task.'); }
    if (status === 'done') award(db, user, id, t, now);
    return { status };
  });
}
function review(db, actor, id, approve, now = Date.now()) {
  tx(db, () => {
    const c = db.prepare("SELECT * FROM completions WHERE id=? AND status='pending'").get(id) || fail('NOT_PENDING', 'Nothing to review.');
    db.prepare('UPDATE completions SET status=?, reviewedBy=? WHERE id=?').run(approve ? 'done' : 'rejected', actor, id);
    if (approve) award(db, c.user, c.id, tasks(db).find((t) => t.id === c.task), now);
  });
}
const forUser = (db, user) => ({
  completions: db.prepare('SELECT task,period,status,at FROM completions WHERE user=? ORDER BY id').all(user),
  ledger: db.prepare('SELECT points,reason,at FROM ledger WHERE user=? ORDER BY id').all(user),
});
const settings = (db) => Object.fromEntries(db.prepare('SELECT * FROM settings').all().map((r) => [r.key, JSON.parse(r.value)]));
const setSetting = (db, k, v) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, JSON.stringify(v));
module.exports = { init, saveTask, tasks, upsertUser, submit, review, forUser, settings, setSetting };
