// Proves on the live server that a person can sign up, sign in and delete the account, calling as the app does.
const crypto = require('node:crypto'), assert = require('node:assert');
const base = process.argv[2].replace(/\/$/, ''), origin = 'https://localhost';
const call = async (method, path, body, token) => {
  const r = await fetch(base + path, { method, headers: { origin, ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  assert.equal(r.headers.get('access-control-allow-origin'), origin, 'app origin not allowed on ' + path);
  const j = await r.json(); assert.ok(r.ok, path + ' ' + r.status + ' ' + j.error); return j;
};
(async () => {
  const c = await call('GET', '/api/config');
  if (c.mail) return console.log('::notice title=SMOKE::mail is on; sign-up needs a mailbox, so it was not tried. payments=' + c.payment?.enabled);
  const { challenge, bits } = await call('GET', '/api/auth/challenge');
  let solution = 0;
  const zero = (h) => { for (let i = 0; i < bits; i++) if (h[i >> 3] & (128 >> (i & 7))) return false; return true; };
  while (!zero(crypto.createHash('sha256').update(challenge + ':' + solution).digest())) solution++;
  const email = 'check-' + crypto.randomBytes(6).toString('hex') + '@example.com', password = crypto.randomBytes(18).toString('base64url');
  await call('POST', '/api/auth/register', { email, password, challenge, solution: String(solution) });
  const { token } = await call('POST', '/api/auth/login', { email, password });
  const s = await call('GET', '/api/state', undefined, token);
  assert.equal(s.account.email, email);
  await call('POST', '/api/account/delete', { password }, token);
  console.log(`::notice title=SMOKE::sign-up, sign-in and delete work. slots=${s.visible.length} payments=${c.payment?.enabled ?? false}`);
})().catch((e) => { console.log('::error title=SMOKE::' + e.message); process.exit(1); });
