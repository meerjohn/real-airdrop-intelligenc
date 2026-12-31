// Profiles, referral attribution and commission records. Nothing here moves money.
const R = require('../core/referral');
const Settings = require('./settings');
const { fail } = require('./db');
const config = async (db) => Settings.get(db, 'referral');
const setConfig = (db, v) => Settings.set(db, 'referral', { rule: v.rule, percent: Number(v.percent) });
const hasSeat = async (db, userId) => !!(await db.one('SELECT 1 FROM entries WHERE userId=?', userId));
async function attach(db, referee, code, now = Date.now()) {
  return db.tx(async (t) => {
    const by = (await t.one('SELECT id FROM users WHERE code=?', String(code || '').trim().toUpperCase())) || fail('BAD_CODE', 'That referral code does not exist.');
    if (by.id === referee) fail('SELF', 'You cannot use your own referral code.');
    // Accounts created from the same network cannot refer each other: a common farming pattern.
    const [a, b] = [await t.one('SELECT signupIp FROM users WHERE id=?', by.id), await t.one('SELECT signupIp FROM users WHERE id=?', referee)];
    if (a?.signupIp && a.signupIp === b?.signupIp) fail('SAME_NETWORK', 'That code cannot be used from this network.');
    if (await t.one('SELECT 1 FROM referrals WHERE referee=?', referee)) fail('DUPLICATE', 'A referral code is already recorded for this account.');
    if (await t.one('SELECT 1 FROM referrals WHERE referee=? AND referrer=?', by.id, referee)) fail('CYCLE', 'Members cannot refer each other.');
    if (await hasSeat(t, referee)) fail('TOO_LATE', 'A code can only be added before your first slot.');
    await t.run('INSERT INTO referrals(referee,referrer,at) VALUES(?,?,?)', referee, by.id, now);
  }, 'referrals');
}
async function qualify(db, now = Date.now()) {
  const { rule } = await config(db);
  const test = rule === 'joined' ? 'EXISTS(SELECT 1 FROM entries e WHERE e.userId=referrals.referee AND e.walletVerified=1)' : 'EXISTS(SELECT 1 FROM users u WHERE u.id=referrals.referee AND u.verifiedAt IS NOT NULL)';
  await db.run(`UPDATE referrals SET qualifiedAt=? WHERE qualifiedAt IS NULL AND ${test}`, now);
}
// Call only for a seat whose payment was confirmed on chain.
async function onPaidSeat(db, userId, entry, baseNano, now = Date.now()) {
  const r = await db.one('SELECT referrer FROM referrals WHERE referee=?', userId), { percent } = await config(db);
  if (r && percent > 0) await db.run("INSERT INTO commissions(referrer,referee,entry,baseNano,percent,amountNano,status,at) VALUES(?,?,?,?,?,?,'pending',?) ON CONFLICT(entry) DO NOTHING", r.referrer, userId, entry, String(baseNano), percent, R.commission(baseNano, percent), now);
  await qualify(db, now);
}
async function review(db, actor, id, approve) {
  if (!(await db.run("UPDATE commissions SET status=?, reviewedBy=? WHERE id=? AND status='pending'", approve ? 'confirmed' : 'rejected', actor, id))) fail('NOT_PENDING', 'Nothing to review.');
}
const leaderboard = async (db) => (await db.all('SELECT u.username, u.uid, COUNT(*) AS n FROM referrals r JOIN users u ON u.id=r.referrer WHERE r.qualifiedAt IS NOT NULL GROUP BY u.id ORDER BY n DESC, MAX(r.qualifiedAt) LIMIT 10')).map((r) => ({ name: r.username || r.uid, count: r.n }));
async function summary(db, userId) {
  await qualify(db);
  const c = await config(db), base = { rule: c.rule, percent: c.percent, leaderboard: await leaderboard(db) };
  if (!userId) return { ...base, invited: 0, dates: [], commissions: [], referred: false };
  return { ...base,
    invited: (await db.one('SELECT COUNT(*) AS n FROM referrals WHERE referrer=?', userId)).n,
    dates: (await db.all('SELECT qualifiedAt AS t FROM referrals WHERE referrer=? AND qualifiedAt IS NOT NULL ORDER BY qualifiedAt', userId)).map((r) => r.t),
    commissions: await db.all('SELECT amountNano,percent,status,at FROM commissions WHERE referrer=? ORDER BY id DESC', userId),
    referred: !!(await db.one('SELECT 1 FROM referrals WHERE referee=?', userId)) };
}
async function saveProfile(db, userId, body) {
  const p = R.cleanProfile(body), bio = String(body.bio || '').trim().slice(0, 200);
  try { await db.run('UPDATE users SET username=?, fullName=?, avatar=?, bio=? WHERE id=?', p.username, p.fullName, p.avatar, bio, userId); } catch (e) { if (e.code !== '23505') throw e; fail('TAKEN', 'That username is taken.'); }
}
module.exports = { config, setConfig, attach, qualify, onPaidSeat, review, summary, saveProfile, leaderboard };
