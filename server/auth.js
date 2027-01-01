// Email and password accounts. Passwords are stored only as scrypt hashes; sessions and
// email links are stored only as SHA-256 hashes of random tokens.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { fail } = require('./db');
const { award } = require('./points');
const scrypt = promisify(crypto.scrypt);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const token = () => crypto.randomBytes(32).toString('base64url');
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const random = (n) => [...crypto.randomBytes(n)].map((b) => ABC[b % 32]).join('');
const SESSION = 30 * 864e5, N = 2 ** 15, POW_BITS = 16;
const cost = { N, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
async function hashPassword(p) { const salt = crypto.randomBytes(16); return `scrypt$${salt.toString('base64')}$${(await scrypt(p, salt, 32, cost)).toString('base64')}`; }
async function checkPassword(p, stored) {
  const [, salt, hash] = String(stored || '').split('$');
  const want = Buffer.from(hash || '', 'base64');
  const got = await scrypt(p, Buffer.from(salt || 'AAAA', 'base64'), 32, cost); // same work for unknown accounts
  return want.length === 32 && crypto.timingSafeEqual(want, got);
}
const COMMON = new Set(['password', 'password1', 'password123', '1234567890', 'qwertyuiop', 'iloveyou123', '12345678910', 'abcdefghij']);
function validPassword(p, email) {
  if (typeof p !== 'string' || p.length < 10 || p.length > 200) fail('WEAK_PASSWORD', 'Use a password of at least 10 characters.', 400);
  if (COMMON.has(p.toLowerCase()) || p.toLowerCase() === email || new Set(p).size < 5) fail('WEAK_PASSWORD', 'That password is too easy to guess.', 400);
}
const cleanEmail = (e) => {
  const v = String(e || '').trim().toLowerCase();
  if (v.length > 254 || !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/.test(v)) fail('BAD_EMAIL', 'Enter a valid email address.', 400);
  return v;
};
const zeroBits = (buf, bits) => { for (let i = 0; i < bits; i++) if (buf[i >> 3] & (128 >> (i & 7))) return false; return true; };

function create({ db, env, mail, secret }) {
  const mac = (s) => crypto.createHmac('sha256', secret).update(s).digest('base64url');
  // Anti-bot: a signed puzzle the browser has to solve before creating an account.
  const challenge = () => { const body = `${Date.now() + 600000}.${token()}`; return { challenge: body + '.' + mac(body), bits: POW_BITS }; };
  async function solved(ch, solution) {
    const [exp, nonce, sig] = String(ch || '').split('.');
    if (!sig || mac(exp + '.' + nonce) !== sig || Number(exp) < Date.now()) fail('BOT_CHECK', 'The security check expired. Try again.', 400);
    if (!zeroBits(crypto.createHash('sha256').update(ch + ':' + solution).digest(), POW_BITS)) fail('BOT_CHECK', 'The security check failed.', 400);
    if (!(await db.run('INSERT INTO used_nonces(nonce,expiresAt) VALUES(?,?) ON CONFLICT DO NOTHING', nonce, Number(exp)))) fail('BOT_CHECK', 'The security check was already used.', 400);
  }
  async function emailToken(userId, kind, ttl) {
    const t = token();
    await db.run('DELETE FROM email_tokens WHERE userId=? AND kind=?', userId, kind);
    await db.run('INSERT INTO email_tokens(tokenHash,userId,kind,expiresAt) VALUES(?,?,?,?)', sha(t), userId, kind, Date.now() + ttl);
    return t;
  }
  const site = () => String(env.SITE_URL || env.APP_URL).replace(/\/$/, '');
  const link = (page, t) => `${site()}/#${page}?token=${t}`;
  // Test network only, and only while no mail service is set up: accounts work without a confirmation email.
  const openSignup = () => !mail.ready && env.ALLOW_UNCONFIRMED === 'true' && env.TON_NETWORK !== 'mainnet';
  const sendVerify = async (u) => mail.send(u.email, 'Confirm your email', `Welcome to REAL AIRDROP INTELLIGENCE.\n\nConfirm your email address by opening this link within 24 hours:\n${link('confirm', await emailToken(u.id, 'verify', 864e5))}\n\nIf you did not create an account, ignore this message.`);
  const openAnswer = { message: 'Done. Sign in with your email and password.' };
  const sameAnswer = { message: 'If that address can be registered, a confirmation link is on its way. Check your inbox.' };

  async function register(body, ip) {
    if (!mail.ready && !openSignup()) fail('MAIL_OFF', 'Registration opens when email delivery is configured.', 503);
    const answer = openSignup() ? openAnswer : sameAnswer;
    if (body.website) return answer; // hidden field only bots fill in
    const email = cleanEmail(body.email);
    validPassword(body.password, email);
    await solved(body.challenge, body.solution);
    const recent = await db.one('SELECT COUNT(*) AS n FROM users WHERE signupIp=? AND createdAt>?', ip, Date.now() - 864e5);
    if (recent.n >= Number(env.SIGNUPS_PER_IP || 5)) fail('TOO_MANY', 'Too many accounts from this network today.', 429);
    const hash = await hashPassword(body.password);
    const existing = await db.one('SELECT id,email,emailVerifiedAt FROM users WHERE lower(email)=?', email);
    if (existing) {
      if (openSignup()) return openAnswer;
      // Never reveal whether an address is registered.
      if (existing.emailVerifiedAt) await mail.send(email, 'You already have an account', `Someone tried to register with this address. You can sign in, or reset your password at ${site()}/#account`);
      else await sendVerify(existing);
      return sameAnswer;
    }
    const u = { id: crypto.randomUUID(), email }, now = Date.now();
    await db.run('INSERT INTO users(id,email,passHash,createdAt,seenAt,uid,code,signupIp) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING', u.id, email, hash, now, now, 'U-' + random(8), 'R-' + random(8), ip);
    await award(db, u.id, 'welcome', 500, 'Welcome points');
    if (!openSignup()) await sendVerify(u);
    return { ...answer, userId: u.id };
  }
  async function useToken(t, kind) {
    const r = await db.one('DELETE FROM email_tokens WHERE tokenHash=? AND kind=? RETURNING userId,expiresAt', sha(String(t || '')), kind);
    if (!r || r.expiresAt < Date.now()) fail('BAD_LINK', 'This link has expired or was already used.', 400);
    return r.userId;
  }
  async function verifyEmail(t) {
    const id = await useToken(t, 'verify');
    await db.run('UPDATE users SET emailVerifiedAt=? WHERE id=?', Date.now(), id);
    const u = await db.one('SELECT email FROM users WHERE id=?', id);
    if (String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).includes(u.email)) await db.run("UPDATE users SET role='admin' WHERE id=?", id);
    return { message: 'Email confirmed. You can sign in now.' };
  }
  async function resend(email) {
    if (!mail.ready) fail('MAIL_OFF', 'Email delivery is not configured.', 503);
    const u = await db.one('SELECT id,email,emailVerifiedAt FROM users WHERE lower(email)=?', cleanEmail(email));
    if (u && !u.emailVerifiedAt) await sendVerify(u);
    return { message: 'If a confirmation is pending, a new link has been sent.' };
  }
  async function session(userId, ip, agent) {
    const t = token(), now = Date.now();
    await db.run('INSERT INTO sessions(tokenHash,userId,createdAt,expiresAt,ip,agent) VALUES(?,?,?,?,?,?)', sha(t), userId, now, now + SESSION, ip, String(agent || '').slice(0, 200));
    return t;
  }
  async function login(body, ip, agent) {
    const email = cleanEmail(body.email), now = Date.now();
    const u = await db.one('SELECT * FROM users WHERE lower(email)=?', email);
    if (u && u.lockedUntil > now) fail('LOCKED', 'Too many attempts. Try again in 15 minutes.', 429);
    const ok = await checkPassword(String(body.password || '').slice(0, 200), u?.passHash);
    if (!u || !ok) {
      if (u) await db.run('UPDATE users SET failedLogins = failedLogins+1, lockedUntil = CASE WHEN failedLogins >= 4 THEN ? ELSE lockedUntil END WHERE id=?', now + 15 * 60000, u.id);
      fail('BAD_LOGIN', 'Email or password is incorrect.', 401);
    }
    if (!u.emailVerifiedAt && !openSignup()) fail('UNCONFIRMED', 'Confirm your email address first. Check your inbox.', 403);
    if (u.status !== 'active') fail('BANNED', 'This account is suspended. Contact support.', 403);
    await db.run('UPDATE users SET failedLogins=0, lockedUntil=0, seenAt=? WHERE id=?', now, u.id);
    return { token: await session(u.id, ip, agent), maxAge: SESSION / 1000 };
  }
  async function userFor(t) {
    if (!t) return null;
    return (await db.one("SELECT u.* FROM sessions s JOIN users u ON u.id=s.userId WHERE s.tokenHash=? AND s.expiresAt>? AND u.status='active'", sha(t), Date.now())) || null;
  }
  const logout = (t) => db.run('DELETE FROM sessions WHERE tokenHash=?', sha(String(t || '')));
  async function forgot(email) {
    if (!mail.ready) fail('MAIL_OFF', 'Email delivery is not configured.', 503);
    const u = await db.one('SELECT id,email FROM users WHERE lower(email)=?', cleanEmail(email));
    if (u) await mail.send(u.email, 'Reset your password', `Open this link within one hour to choose a new password:\n${link('reset', await emailToken(u.id, 'reset', 3600000))}\n\nIf you did not ask for this, ignore this message.`);
    return { message: 'If that address has an account, a reset link has been sent.' };
  }
  // A reset proves control of the mailbox, and signs out every device.
  async function setPassword(userId, password) {
    const u = await db.one('SELECT email FROM users WHERE id=?', userId);
    validPassword(password, u.email);
    await db.run('UPDATE users SET passHash=?, failedLogins=0, lockedUntil=0, emailVerifiedAt=COALESCE(emailVerifiedAt,?) WHERE id=?', await hashPassword(password), Date.now(), userId);
    await db.run('DELETE FROM sessions WHERE userId=?', userId);
  }
  async function reset(body) {
    validPassword(body.password, '');
    await setPassword(await useToken(body.token, 'reset'), body.password);
    return { message: 'Password changed. Sign in with the new one.' };
  }
  async function change(user, body, ip, agent) {
    if (!(await checkPassword(String(body.current || ''), user.passHash))) fail('BAD_LOGIN', 'Your current password is incorrect.', 401);
    await setPassword(user.id, body.password);
    return { token: await session(user.id, ip, agent), maxAge: SESSION / 1000 };
  }
  const sweep = async () => { for (const t of ['sessions', 'email_tokens', 'used_nonces']) await db.run(`DELETE FROM ${t} WHERE expiresAt<?`, Date.now()); };
  return { challenge, register, verifyEmail, resend, login, logout, userFor, forgot, reset, change, sweep };
}
module.exports = { checkPassword, create, hashPassword, checkPassword, POW_BITS };
