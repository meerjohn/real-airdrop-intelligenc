const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const DB = require('./db'), S = require('./slots'), T = require('./treasury'), proof = require('./tonproof'), P = require('./points'), Ref = require('./referrals'), G = require('./games'), Pay = require('./pay'), TON = require('./ton');
// Public key of a deployed wallet, read from the chain.
const toncenter = (env) => async (address) => {
  const r = await (await fetch((env.TON_NETWORK === 'testnet' ? 'https://testnet.toncenter.com' : 'https://toncenter.com') + '/api/v2/runGetMethod', { method: 'POST', headers: { 'content-type': 'application/json', ...(env.TONCENTER_KEY ? { 'x-api-key': env.TONCENTER_KEY } : {}) }, body: JSON.stringify({ address, method: 'get_public_key', stack: [] }) })).json();
  return Buffer.from(BigInt(r.result.stack[0][1]).toString(16).padStart(64, '0'), 'hex');
};
function createApp({ db = DB.open(process.env.DB_PATH || 'data.sqlite'), env = process.env, getPublicKey, rate, lookup, siteDir = path.join(__dirname, '../site') } = {}) {
  S.init(db); P.init(db); Ref.init(db); G.init(db);
  getPublicKey = getPublicKey || (env.APP_DOMAIN ? toncenter(env) : null);
  const pay = Pay.create({ db, env, rate: rate || Pay.rateSource(env), lookup: lookup || TON.toncenter(env) });
  const secret = env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  const mac = (s) => crypto.createHmac('sha256', secret).update(s).digest('base64url');
  const sign = (o) => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return b + '.' + mac(b); };
  const read = (t) => { const [b, m] = String(t || '').split('.'); if (!b || !m || m.length !== mac(b).length || !crypto.timingSafeEqual(Buffer.from(m), Buffer.from(mac(b)))) return null; const o = JSON.parse(Buffer.from(b, 'base64url')); return o.exp > Date.now() ? o : null; };
  const used = new Map(), hits = new Map();
  const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  return http.createServer(async (req, res) => {
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(body)); };
    try {
      const url = new URL(req.url, 'http://x');
      const ip = req.socket.remoteAddress, min = Math.floor(Date.now() / 60000), h = hits.get(ip);
      hits.set(ip, h && h.min === min ? { min, n: h.n + 1 } : { min, n: 1 });
      if (hits.get(ip).n > 240) return send(429, { error: 'Too many requests.' });
      if (url.pathname === '/tonconnect-manifest.json' && env.APP_DOMAIN) return res.setHeader('access-control-allow-origin', '*'), send(200, { url: 'https://' + env.APP_DOMAIN, name: 'REAL AIRDROP INTELLIGENCE', iconUrl: 'https://' + env.APP_DOMAIN + '/img/icon-192.png' });
      if (!url.pathname.startsWith('/api/')) {
        const f = path.join(siteDir, path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
        if (!f.startsWith(siteDir) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return send(404, { error: 'Not found.' });
        res.writeHead(200, { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.css': 'text/css', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'application/octet-stream' });
        return fs.createReadStream(f).pipe(res);
      }
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > (url.pathname === '/api/game' ? 150000 : 20000)) return send(413, { error: 'Request too large.' }); }
      const body = raw ? JSON.parse(raw) : {};
      const bearer = String(req.headers.authorization || '').replace(/^Bearer /, '');
      const user = read(bearer);
      const route = req.method + ' ' + url.pathname;
      if (route === 'GET /api/slots') return send(200, S.list(db));
      if (route === 'GET /api/config') return send(200, { tonConnect: !!env.APP_DOMAIN, links: P.settings(db).links || {}, payment: await pay.info() });
      if (route === 'GET /api/state') {
        const st = S.list(db), w = user?.wallet;
        const profile = w ? Ref.identify(db, w) : null, referral = Ref.summary(db, w);
        return send(200, { profile, referral, arcade: { runs: w ? G.mine(db, w) : [], boards: G.boards(db) }, user: { wallet: w || null, verified: !!(w && db.prepare('SELECT verifiedAt FROM users WHERE id=?').get(w)?.verifiedAt) }, ...st, entries: w ? S.mine(db, w) : [], payments: w ? pay.forWallet(w) : [],
          rewards: w ? db.prepare("SELECT a.asset,d.units,d.status,d.txHash,d.at,e.slot FROM distributions d JOIN allocations a ON a.id=d.allocation JOIN entries e ON e.code=d.code WHERE e.wallet=?").all(w) : [],
          tasks: P.tasks(db), ...(w ? P.forUser(db, w) : { completions: [], ledger: [] }), settings: P.settings(db), quantities: T.balances(db).filter((b) => b.purchased !== '0').map((b) => ({ asset: b.asset, units: b.purchased })) });
      }
      if (route === 'GET /api/auth/challenge') return send(200, { payload: sign({ n: crypto.randomUUID(), exp: Date.now() + 600000 }) });
      if (route === 'POST /api/auth/verify') {
        if (!getPublicKey || !env.APP_DOMAIN) return send(503, { error: 'Wallet verification is not configured.' });
        if (!read(body.payload) || used.has(body.payload)) return send(401, { error: 'Challenge expired or already used.' });
        if (!proof.verify({ ...body, publicKey: await getPublicKey(body.address) }, env.APP_DOMAIN)) return send(401, { error: 'Signature not accepted.' });
        used.set(body.payload, 1);
        const wallet = body.address.toLowerCase();
        P.upsertUser(db, wallet);
        Ref.identify(db, wallet);
        if (body.ref) { try { Ref.attach(db, wallet, body.ref); } catch { /* an unusable code never blocks sign-in */ } }
        return send(200, { token: sign({ wallet, exp: Date.now() + 30 * 864e5 }) }); // keeps the session between app launches
      }
      if (url.pathname.startsWith('/api/admin/')) {
        if (!env.ADMIN_TOKEN || !same(bearer, env.ADMIN_TOKEN)) return send(401, { error: 'Not authorised.' });
        if (route === 'GET /api/admin/tasks') return send(200, P.tasks(db));
        if (route === 'POST /api/admin/tasks') { P.saveTask(db, body); return send(201, {}); }
        if (route === 'GET /api/admin/reviews') return send(200, db.prepare("SELECT c.* FROM completions c WHERE status='pending' ORDER BY c.id LIMIT 200").all());
        if (route === 'POST /api/admin/reviews') { P.review(db, 'admin', body.id, body.approve === true); return send(200, {}); }
        if (route === 'GET /api/admin/users') return send(200, db.prepare('SELECT u.*, COALESCE(SUM(l.points),0) points FROM users u LEFT JOIN ledger l ON l.user=u.id GROUP BY u.id ORDER BY u.seenAt DESC LIMIT 500').all());
        if (route === 'GET /api/admin/points') return send(200, db.prepare('SELECT * FROM ledger ORDER BY id DESC LIMIT 500').all());
        if (route === 'POST /api/admin/settings' && ['links', 'hidden'].includes(body.key)) { P.setSetting(db, body.key, body.value); return send(200, {}); }
        if (route === 'GET /api/admin/referrals') return send(200, { config: Ref.config(db), commissions: db.prepare('SELECT * FROM commissions ORDER BY id DESC LIMIT 500').all() });
        if (route === 'POST /api/admin/referrals') { Ref.setConfig(db, body); return send(200, {}); }
        if (route === 'POST /api/admin/commissions') { Ref.review(db, 'admin', body.id, body.approve === true); return send(200, {}); }
        if (route === 'GET /api/admin/refunds') return send(200, pay.refunds());
        if (route === 'GET /api/admin/treasury') return send(200, T.balances(db));
        if (route === 'POST /api/admin/purchases') { T.recordPurchase(db, 'admin', body); return send(201, {}); }
        if (route === 'POST /api/admin/allocations') return send(201, { id: T.allocate(db, 'admin', body) });
        if (route === 'POST /api/admin/approve') { T.approve(db, 'admin', body.id); return send(200, {}); }
        if (route === 'POST /api/admin/distributions') { T.recordDistribution(db, 'admin', body); return send(201, {}); }
      }
      if (!user) return send(401, { error: 'Sign in first.' });
      if (!user.wallet) return send(401, { error: 'Connect your wallet first.' });
      if (route === 'POST /api/task') return send(201, await P.submit(db, user.wallet, body.task, body.proof));
      // There is no free registration: a seat is created only by a confirmed payment.
      if (route === 'POST /api/join/quote' && !db.prepare('SELECT verifiedAt FROM users WHERE id=?').get(user.wallet)?.verifiedAt) return send(403, { error: 'Complete face verification before joining.' });
      if (route === 'POST /api/join/quote') return send(201, await pay.quote(user.wallet, Number(body.slot)));
      if (route === 'POST /api/join/confirm') {
        const r = await pay.confirm(user.wallet, String(body.id));
        if (r.status === 'joined') Ref.onPaidSeat(db, user.wallet, r.entry.code, r.feeNano);
        return send(200, r);
      }
      if (route === 'POST /api/game') return send(201, G.submit(db, user.wallet, body));
      if (route === 'POST /api/profile') { Ref.saveProfile(db, user.wallet, body); return send(200, {}); }
      if (route === 'POST /api/referral') { Ref.attach(db, user.wallet, body.code); return send(201, {}); }
      if (route === 'GET /api/me') return send(200, S.mine(db, user.wallet));
      if (route === 'GET /api/verify') { const e = S.verify(db, url.searchParams.get('code'), user.wallet); return e ? send(200, e) : send(404, { error: 'No matching registration for this wallet.' }); }
      send(404, { error: 'Not found.' });
    } catch (e) {
      if (e instanceof SyntaxError) return send(400, { error: 'Invalid request.' });
      if (e.code && typeof e.code === 'string' && !e.code.startsWith('ERR_')) return send(409, { error: e.message, code: e.code });
      console.error(e); send(500, { error: 'Something went wrong.' });
    }
  });
}
module.exports = { createApp };
if (require.main === module) createApp().listen(process.env.PORT || 3000, () => console.log('listening'));
