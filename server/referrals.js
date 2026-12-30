// Profiles, referral attribution and commission records. Nothing here moves money.
const crypto = require('node:crypto');
const R = require('../core/referral');
const { tx } = require('./db');
const P = require('./points');
const fail = (code, m) => { const e = new Error(m); e.code = code; throw e; };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const random = (n) => [...crypto.randomBytes(n)].map((b) => ABC[b % 32]).join('');
function init(db) {
  const have = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  for (const c of ['uid', 'code', 'username', 'fullName', 'avatar']) if (!have.includes(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} TEXT`);
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS users_code ON users(code);
  CREATE UNIQUE INDEX IF NOT EXISTS users_name ON users(lower(username)) WHERE username!='';
  CREATE TABLE IF NOT EXISTS referrals(referee TEXT PRIMARY KEY, referrer TEXT NOT NULL, at INTEGER NOT NULL, qualifiedAt INTEGER);
  CREATE TABLE IF NOT EXISTS commissions(id INTEGER PRIMARY KEY, referrer TEXT NOT NULL, referee TEXT NOT NULL, entry TEXT NOT NULL UNIQUE, baseNano TEXT NOT NULL, percent REAL NOT NULL, amountNano TEXT NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL, reviewedBy TEXT);`);
}
function identify(db, wallet) {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(wallet);
  if (u && !u.code) db.prepare('UPDATE users SET uid=?, code=? WHERE id=?').run('U-' + random(8), 'R-' + random(8), wallet);
  return db.prepare('SELECT uid,code,username,fullName,avatar FROM users WHERE id=?').get(wallet);
}
// rule: 'joined' counts a member once a paid seat is confirmed; 'verified' once face verification passes.
const config = (db) => ({ rule: 'joined', percent: 0, ...P.settings(db).referral });
function setConfig(db, v) {
  const rule = v.rule, percent = Number(v.percent);
  if (!['joined', 'verified'].includes(rule) || !(percent >= 0 && percent <= 100)) fail('BAD_REFERRAL', 'Choose a rule and a percentage from 0 to 100.');
  P.setSetting(db, 'referral', { rule, percent });
}
const hasSeat = (db, w) => !!db.prepare('SELECT 1 FROM entries WHERE wallet=?').get(w);
function attach(db, referee, code, now = Date.now()) {
  return tx(db, () => {
    const by = db.prepare('SELECT id FROM users WHERE code=?').get(String(code || '').trim().toUpperCase()) || fail('BAD_CODE', 'That referral code does not exist.');
    if (by.id === referee) fail('SELF', 'You cannot use your own referral code.');
    if (db.prepare('SELECT 1 FROM referrals WHERE referee=?').get(referee)) fail('DUPLICATE', 'A referral code is already recorded for this account.');
    if (db.prepare('SELECT 1 FROM referrals WHERE referee=? AND referrer=?').get(by.id, referee)) fail('CYCLE', 'Members cannot refer each other.');
    if (hasSeat(db, referee)) fail('TOO_LATE', 'A code can only be added before your first slot.');
    db.prepare('INSERT INTO referrals(referee,referrer,at) VALUES(?,?,?)').run(referee, by.id, now);
  });
}
function qualify(db, now = Date.now()) {
  const { rule } = config(db);
  const test = rule === 'joined' ? 'EXISTS(SELECT 1 FROM entries e WHERE e.wallet=referrals.referee AND e.walletVerified=1)' : 'EXISTS(SELECT 1 FROM users u WHERE u.id=referrals.referee AND u.verifiedAt IS NOT NULL)';
  db.prepare(`UPDATE referrals SET qualifiedAt=? WHERE qualifiedAt IS NULL AND ${test}`).run(now);
}
// Call only for a seat whose payment was confirmed on chain.
function onPaidSeat(db, wallet, entry, baseNano, now = Date.now()) {
  const r = db.prepare('SELECT referrer FROM referrals WHERE referee=?').get(wallet), { percent } = config(db);
  if (r && percent > 0) db.prepare("INSERT OR IGNORE INTO commissions(referrer,referee,entry,baseNano,percent,amountNano,status,at) VALUES(?,?,?,?,?,?,'pending',?)").run(r.referrer, wallet, entry, String(baseNano), percent, R.commission(baseNano, percent), now);
  qualify(db, now);
}
function review(db, actor, id, approve) {
  if (!db.prepare("UPDATE commissions SET status=?, reviewedBy=? WHERE id=? AND status='pending'").run(approve ? 'confirmed' : 'rejected', actor, id).changes) fail('NOT_PENDING', 'Nothing to review.');
}
const count = (db, w) => db.prepare('SELECT COUNT(*) n FROM referrals WHERE referrer=? AND qualifiedAt IS NOT NULL').get(w).n;
const leaderboard = (db) => db.prepare('SELECT u.username, u.uid, COUNT(*) n FROM referrals r JOIN users u ON u.id=r.referrer WHERE r.qualifiedAt IS NOT NULL GROUP BY r.referrer ORDER BY n DESC, MAX(r.qualifiedAt) LIMIT 10').all().map((r) => ({ name: r.username || r.uid, count: r.n }));
function summary(db, wallet) {
  qualify(db);
  const c = config(db), base = { rule: c.rule, percent: c.percent, leaderboard: leaderboard(db) };
  if (!wallet) return { ...base, invited: 0, dates: [], commissions: [], referred: false };
  return { ...base,
    invited: db.prepare('SELECT COUNT(*) n FROM referrals WHERE referrer=?').get(wallet).n,
    dates: db.prepare('SELECT qualifiedAt t FROM referrals WHERE referrer=? AND qualifiedAt IS NOT NULL ORDER BY qualifiedAt').all(wallet).map((r) => r.t),
    commissions: db.prepare('SELECT amountNano,percent,status,at FROM commissions WHERE referrer=? ORDER BY id DESC').all(wallet),
    referred: !!db.prepare('SELECT 1 FROM referrals WHERE referee=?').get(wallet) };
}
function saveProfile(db, wallet, body) {
  const p = R.cleanProfile(body);
  try { db.prepare('UPDATE users SET username=?, fullName=?, avatar=? WHERE id=?').run(p.username, p.fullName, p.avatar, wallet); } catch { fail('TAKEN', 'That username is taken.'); }
}
module.exports = { init, identify, config, setConfig, attach, qualify, onPaidSeat, review, count, summary, saveProfile, leaderboard };
