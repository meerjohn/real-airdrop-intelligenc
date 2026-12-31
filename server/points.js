// Tasks and the points ledger. Every award has a unique reference per account, so nothing pays twice.
const R = require('../core/tasks');
const Settings = require('./settings');
const { notify, audit } = require('./notify');
const { fail } = require('./db');
const dayStart = (now) => Date.parse(R.day(now));
// Automatic missions are checked against the server's own records, never against the client.
const count = async (db, sql, ...a) => (await db.one(sql, ...a)).n;
const METRICS = {
  verified: async (db, u) => ((await db.one('SELECT verifiedAt FROM users WHERE id=?', u))?.verifiedAt ? 1 : 0),
  seats: (db, u) => count(db, 'SELECT COUNT(*) AS n FROM entries WHERE userId=? AND walletVerified=1', u),
  checkins: (db, u) => count(db, "SELECT COUNT(*) AS n FROM completions WHERE userId=? AND task='checkin' AND status='done'", u),
  referrals: (db, u) => count(db, 'SELECT COUNT(*) AS n FROM referrals WHERE referrer=? AND qualifiedAt IS NOT NULL', u),
};
async function saveTask(db, t) {
  const tiers = await Settings.get(db, 'rewardTiers');
  const bad = (m) => fail('BAD_TASK', m, 400);
  if (!/^[a-z0-9-]{1,40}$/.test(t.id || '') || !t.title) bad('A task needs an id and a title.');
  if (!['daily', 'social', 'special', 'mission'].includes(t.group) || !['checkin', 'review', 'auto'].includes(t.verify)) bad('Unknown task group or verification method.');
  if (!tiers[t.tier]) bad('Choose a difficulty: small, normal, difficult or special.');
  const [lo, hi] = tiers[t.tier];
  if (!Number.isInteger(t.points) || t.points < lo || t.points > hi) bad(`A ${t.tier} task pays ${lo} to ${hi} points.`);
  if (t.verify === 'auto' && (!METRICS[t.metric] || !Number.isInteger(t.goal) || t.goal < 1)) bad('An automatic mission needs a known measure and a goal.');
  await db.run('INSERT INTO tasks(id,body) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body', t.id, JSON.stringify(t));
}
const tasks = async (db) => (await db.all('SELECT body FROM tasks')).map((r) => JSON.parse(r.body));
const init = async (db) => { if (!(await db.one('SELECT 1 FROM tasks LIMIT 1'))) for (const t of R.DEFAULTS) await saveTask(db, t); };
// Returns false when this reference was already paid.
const award = async (db, userId, ref, points, reason, now = Date.now()) => !!(await db.run('INSERT INTO ledger(userId,ref,points,reason,at) VALUES(?,?,?,?,?) ON CONFLICT(userId,ref) DO NOTHING', userId, ref, points, reason, now));
const earned = async (db, userId, prefix, since) => count(db, 'SELECT COALESCE(SUM(points),0) AS n FROM ledger WHERE userId=? AND ref LIKE ? AND at>=?', userId, prefix + '%', since);
// Nothing is awarded on a click: check-in is dated by the server, everything else waits for review.
async function submit(db, userId, taskId, proofText, { now = Date.now() } = {}) {
  const t = (await tasks(db)).find((x) => x.id === taskId);
  if (!t || !R.live(t, now)) fail('NOT_LIVE', 'This task is not open.');
  const proof = String(proofText || '').trim().slice(0, 500);
  let status = 'pending';
  if (t.verify === 'checkin') status = 'done';
  if (t.verify === 'auto') { if ((await METRICS[t.metric](db, userId)) < t.goal) fail('NOT_REACHED', 'This mission is not complete yet.'); status = 'done'; }
  if (t.verify === 'review' && proof.length < 3) fail('NO_PROOF', 'Add your proof before submitting.');
  const cap = await Settings.get(db, 'dailyTaskCap');
  return db.tx(async (tx) => {
    if (status === 'done' && (await earned(tx, userId, 'task:', dayStart(now))) + t.points > cap) fail('DAILY_CAP', 'You have reached today’s task reward limit. Claim this one tomorrow.');
    const period = R.period(t, now);
    if (await tx.one("SELECT 1 FROM completions WHERE userId=? AND task=? AND period=? AND status<>'rejected'", userId, t.id, period)) fail('DUPLICATE', 'You have already completed or submitted this task.');
    if (t.verify === 'review' && (await tx.one("SELECT 1 FROM completions WHERE task=? AND period=? AND lower(proof)=lower(?) AND status<>'rejected'", t.id, period, proof))) fail('PROOF_USED', 'That proof has already been used by another submission.');
    await tx.run('INSERT INTO completions(userId,task,period,status,proof,points,at) VALUES(?,?,?,?,?,?,?)', userId, t.id, period, status, t.verify === 'review' ? proof : '', t.points, now);
    if (status === 'done') await award(tx, userId, `task:${t.id}:${period}`, t.points, t.title, now);
    return { status, points: status === 'done' ? t.points : 0 };
  }, 'points:' + userId);
}
async function review(db, actor, id, approve, now = Date.now()) {
  await db.tx(async (tx) => {
    const c = (await tx.one("SELECT * FROM completions WHERE id=? AND status='pending'", id)) || fail('NOT_PENDING', 'Nothing to review.');
    const t = (await tasks(tx)).find((x) => x.id === c.task);
    await tx.run('UPDATE completions SET status=?, reviewedBy=? WHERE id=?', approve ? 'done' : 'rejected', actor, id);
    // The amount shown when the member submitted is the amount paid.
    if (approve) await award(tx, c.userId, `task:${c.task}:${c.period}`, c.points, t?.title || c.task, now);
    await notify(tx, c.userId, 'task', approve ? `“${t?.title || c.task}” was approved: +${c.points} points.` : `“${t?.title || c.task}” was not approved. You can submit again.`);
  }, 'review');
}
// Manual correction by an administrator, always with a reason and an audit record.
async function adjust(db, actor, userId, points, reason) {
  if (!Number.isInteger(points) || !points || Math.abs(points) > 10000 || !String(reason || '').trim()) fail('BAD_ADJUST', 'Give a whole number of points and a reason.', 400);
  if (!(await db.one('SELECT 1 FROM users WHERE id=?', userId))) fail('NO_USER', 'No such user.', 404);
  await award(db, userId, `admin:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, points, String(reason).slice(0, 200));
  await audit(db, actor, 'points', { userId, points, reason });
  await notify(db, userId, 'points', `${points > 0 ? '+' : ''}${points} points: ${String(reason).slice(0, 200)}`);
}
const forUser = async (db, userId) => ({
  completions: await db.all('SELECT task,period,status,at FROM completions WHERE userId=? ORDER BY id', userId),
  ledger: await db.all('SELECT points,reason,at FROM ledger WHERE userId=? ORDER BY id', userId),
});
module.exports = { init, saveTask, tasks, submit, review, adjust, award, earned, forUser, dayStart, METRICS };
