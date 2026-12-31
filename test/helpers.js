// Test set-up: a real PostgreSQL database (one schema per test), a captured mailbox and an HTTP client
// that behaves like a browser (session cookie and Origin header).
const crypto = require('node:crypto'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const DB = require('../server/db'), { migrate } = require('../server/schema');
const { createApp } = require('../server/app');
const URL_ = process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5433/rai_test';

async function database(name = 't' + crypto.randomBytes(6).toString('hex')) {
  const admin = DB.open(URL_);
  await admin.exec(`CREATE SCHEMA ${name}`);
  const db = DB.open(URL_, { schema: name });
  await migrate(db);
  return { db, drop: async () => { await db.close(); await admin.exec(`DROP SCHEMA ${name} CASCADE`); await admin.close(); } };
}
const solve = ({ challenge, bits }) => {
  for (let i = 0; ; i++) {
    const h = crypto.createHash('sha256').update(challenge + ':' + i).digest();
    let ok = true;
    for (let b = 0; b < bits; b++) if (h[b >> 3] & (128 >> (b & 7))) { ok = false; break; }
    if (ok) return String(i);
  }
};
async function server(extra = {}, env = {}) {
  const d = await database();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rai-'));
  const inbox = [];
  const mail = { ready: true, send: async (to, subject, text) => inbox.push({ to, subject, text }) };
  const app = await createApp({ db: d.db, mail, rate: async () => 1, lookup: async () => [], ...extra,
    env: { SESSION_SECRET: 'x'.repeat(40), ADMIN_TOKEN: 'owner-token-' + 'y'.repeat(24), STORAGE_DIR: dir, RATE_SCALE: '1000', SIGNUPS_PER_IP: '1000', ...env } });
  await new Promise((r) => app.listen(env.PORT || 0, r));
  const base = 'http://127.0.0.1:' + app.address().port;
  const config = app.config;
  function client() {
    let cookie = '';
    const call = async (route, body, headers = {}) => {
      const [method, url] = route.split(' ');
      const raw = Buffer.isBuffer(body);
      const r = await fetch(base + url, { method, redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...(body !== undefined && !raw ? { 'content-type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
      const set = r.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const type = r.headers.get('content-type') || '';
      return { status: r.status, headers: r.headers, body: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
    };
    return { call, get cookie() { return cookie; } };
  }
  const linkToken = (to) => /token=([\w-]+)/.exec(inbox.filter((m) => m.to === to).pop().text)[1];
  // A confirmed, signed-in member.
  async function member(name, password = 'a long test passphrase') {
    const c = client(), email = name + '@example.test';
    const ch = (await c.call('GET /api/auth/challenge')).body;
    const r = await c.call('POST /api/auth/register', { email, password, challenge: ch.challenge, solution: solve(ch) });
    if (r.status !== 202) throw new Error('register ' + JSON.stringify(r.body));
    await c.call('POST /api/auth/confirm', { token: linkToken(email) });
    const l = await c.call('POST /api/auth/login', { email, password });
    if (l.status !== 200) throw new Error('login ' + JSON.stringify(l.body));
    c.email = email; c.id = (await d.db.one('SELECT id FROM users WHERE email=?', email)).id; c.uid = (await c.call('GET /api/state')).body.account.uid;
    return c;
  }
  const owner = client();
  const admin = (route, body) => owner.call(route, body, { authorization: 'Bearer owner-token-' + 'y'.repeat(24) });
  return { app, db: d.db, base, client, member, admin, inbox, linkToken, dir, close: async () => { app.closeAllConnections(); await new Promise((r) => app.close(r)); await d.drop(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
// The smallest byte strings that pass the type checks.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(2000, 7)]);
module.exports = { database, server, solve, PNG, MP4 };
