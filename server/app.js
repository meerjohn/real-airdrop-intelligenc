// HTTP server: security headers, rate limits, sessions and the JSON API.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const DB = require('./db'), { migrate } = require('./schema'), Auth = require('./auth'), Mail = require('./mail'), Wallet = require('./wallet'), Settings = require('./settings');
const S = require('./slots'), T = require('./treasury'), P = require('./points'), Ref = require('./referrals'), G = require('./games'), Pay = require('./pay'), TON = require('./ton');
const Campaigns = require('./campaigns'), Support = require('./support'), Privacy = require('./privacy');
const Files = require('./files'), Social = require('./social'), Studio = require('./studio'), Nft = require('./nft'), Admin = require('./admin');

// Public key of a deployed wallet, read from the chain.
const publicKeyReader = (env) => async (address) => {
  const r = await (await fetch((env.TON_NETWORK === 'mainnet' ? 'https://toncenter.com' : 'https://testnet.toncenter.com') + '/api/v2/runGetMethod', { method: 'POST', headers: { 'content-type': 'application/json', ...(env.TONCENTER_KEY ? { 'x-api-key': env.TONCENTER_KEY } : {}) }, body: JSON.stringify({ address, method: 'get_public_key', stack: [] }) })).json();
  return Buffer.from(BigInt(r.result.stack[0][1]).toString(16).padStart(64, '0'), 'hex');
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp4': 'video/mp4', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

async function createApp(opts = {}) {
  const env = opts.env || process.env;
  if (env.NODE_ENV === 'production') for (const k of ['SESSION_SECRET', 'APP_URL']) if (!env[k]) throw new Error(k + ' is required in production.');
  if (env.APP_URL && !env.APP_DOMAIN) env.APP_DOMAIN = new URL(env.APP_URL).host;
  const db = opts.db || DB.open(env.DATABASE_URL);
  await migrate(db); await S.init(db); await P.init(db);
  const secret = env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  const origin = env.APP_URL ? new URL(env.APP_URL).origin : null;
  const secure = !!origin?.startsWith('https:');
  const siteDir = opts.siteDir || path.join(__dirname, '../site');
  const mail = opts.mail || Mail.create(env);
  const auth = Auth.create({ db, env, mail, secret });
  const wallet = Wallet.create({ db, env, secret, getPublicKey: opts.getPublicKey || (env.APP_DOMAIN ? publicKeyReader(env) : null) });
  const pay = Pay.create({ db, env, rate: opts.rate || Pay.rateSource(env), lookup: opts.lookup || TON.toncenter(env) });
  const files = Files.create({ db, env, store: opts.store });
  const social = Social.create({ db, files });
  const studio = Studio.create({ db, env, files, fetcher: opts.aiFetch });
  const nft = Nft.create({ db, env, files, chain: opts.chain });
  const campaigns = Campaigns.create({ db, env, fetcher: opts.aiFetch });
  const support = Support.create({ db });
  const privacy = Privacy.create({ db, files, checkPassword: Auth.checkPassword });
  const admin = Admin.create({ db, files, pay, nft, campaigns, support });
  await auth.sweep();
  const sweeper = setInterval(() => auth.sweep().catch(console.error), 3600000).unref();

  // Fixed one-minute windows, held in memory. Run one instance, or put a shared limiter in front.
  const hits = new Map(); let window = 0;
  const limit = (key, max) => {
    const min = Math.floor(Date.now() / 60000);
    if (min !== window) { hits.clear(); window = min; }
    const n = (hits.get(key) || 0) + 1; hits.set(key, n);
    if (n > (env.RATE_SCALE ? max * Number(env.RATE_SCALE) : max)) DB.fail('TOO_MANY', 'Too many requests. Wait a minute and try again.', 429);
  };
  // Behind a host's proxy, name the header that the proxy itself sets (on Render: cf-connecting-ip).
  const clientIp = (req) => (env.CLIENT_IP_HEADER && String(req.headers[env.CLIENT_IP_HEADER] || '').split(',')[0].trim()) || req.socket.remoteAddress;

  const media = [origin, env.SUPABASE_URL && new URL(env.SUPABASE_URL).origin].filter(Boolean).join(' ');
  // TON Connect UI and its wallet list are the only outside code and connections.
  const CSP = ["default-src 'self'", "script-src 'self' https://cdn.jsdelivr.net", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com data:",
    `img-src 'self' data: blob: https: ${media}`, `media-src 'self' blob: ${media}`, "connect-src 'self' https: wss:", 'frame-src https://s.tradingview.com', "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
  const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'content-security-policy': CSP, 'permissions-policy': 'camera=(), microphone=(), geolocation=()', ...(secure ? { 'strict-transport-security': 'max-age=31536000' } : {}) };

  const cache = new Map();
  function sendFile(req, res, url) {
    let rel; try { rel = path.normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)); } catch { rel = ''; }
    const f = path.join(siteDir, rel);
    let st; try { st = fs.statSync(f); } catch { st = null; }
    if (!f.startsWith(siteDir + path.sep) || !st?.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    let c = cache.get(f);
    if (!c || c.mtime !== st.mtimeMs) {
      const data = fs.readFileSync(f), type = TYPES[path.extname(f)] || 'application/octet-stream';
      c = { mtime: st.mtimeMs, data, type, etag: '"' + crypto.createHash('sha1').update(data).digest('base64url') + '"', gz: /^(text|application)/.test(type) && data.length > 1000 ? zlib.gzipSync(data, { level: 9 }) : null };
      cache.set(f, c);
    }
    const head = { ...HEADERS, 'content-type': c.type, etag: c.etag, 'cache-control': /\.(png|jpg|webp|svg)$/.test(f) ? 'public, max-age=86400' : 'no-cache', vary: 'accept-encoding' };
    if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, head); return res.end(); }
    const zip = c.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const body = zip ? c.gz : c.data;
    res.writeHead(200, { ...head, 'content-length': body.length, ...(zip ? { 'content-encoding': 'gzip' } : {}) });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  async function readBody(req, max) {
    if (Number(req.headers['content-length']) > max) DB.fail('TOO_BIG', 'That request is too large.', 413);
    const parts = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > max) DB.fail('TOO_BIG', 'That request is too large.', 413); parts.push(c); }
    return Buffer.concat(parts);
  }

  async function state(user) {
    const id = user?.id;
    return {
      account: user ? { email: user.email, uid: user.uid, admin: !!Admin.ROLES[user.role], bio: user.bio || '' } : null,
      user: { wallet: user?.wallet || null, verified: user?.verifiedAt ? true : testVerified(user) ? 'test' : false },
      profile: user ? { uid: user.uid, code: user.code, username: user.username, fullName: user.fullName, avatar: user.avatar } : null,
      referral: await Ref.summary(db, id), arcade: await G.state(db, id), ...(await S.list(db)),
      entries: id ? await S.mine(db, id) : [], payments: id ? await pay.forUser(id) : [],
      rewards: id ? await db.all('SELECT a.asset,d.units,d.status,d.txHash,d.at,e.slot FROM distributions d JOIN allocations a ON a.id=d.allocation JOIN entries e ON e.code=d.code WHERE e.userId=?', id) : [],
      tasks: await P.tasks(db), ...(id ? await P.forUser(db, id) : { completions: [], ledger: [] }),
      settings: await Settings.all(db), unread: id ? (await social.notifications(id)).unread : 0,
      quantities: (await T.balances(db)).filter((b) => b.purchased !== '0').map((b) => ({ asset: b.asset, units: b.purchased })),
    };
  }

  const cookieName = secure ? '__Host-session' : 'session';
  const setCookie = (res, token, maxAge) => res.setHeader('set-cookie', `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`);
  const readCookie = (req) => String(req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(cookieName + '='))?.slice(cookieName.length + 1) || '';
  const sameString = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

  // Screens hosted elsewhere (the Android app, the web preview). They sign in with a token, not a cookie.
  const appOrigins = new Set(String(env.APP_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean));
  const bearerOf = (req) => /^Bearer ([\w-]{20,})$/.exec(req.headers.authorization || '')?.[1] || '';
  // Test network only: lets a linked wallet try joining while no identity provider is connected.
  const testVerified = (user) => env.TEST_SKIP_VERIFY === 'true' && env.TON_NETWORK !== 'mainnet' && !!user?.wallet;

  async function api(req, res, url, send) {
    // Stored and compared only as a keyed fingerprint, never as the address itself.
    const ip = crypto.createHmac('sha256', secret).update(clientIp(req)).digest('base64url').slice(0, 22), route = req.method + ' ' + url.pathname.slice(4), q = url.searchParams;
    limit('ip:' + ip, 300);
    const writing = req.method !== 'GET' && req.method !== 'HEAD';
    // Cross-site requests are refused: the browser states the origin of every write.
    const fromApp = appOrigins.has(req.headers.origin);
    if (writing && req.headers.origin && origin && req.headers.origin !== origin && !fromApp) DB.fail('ORIGIN', 'That request came from another site.', 403);
    const token = bearerOf(req) || readCookie(req), user = await auth.userFor(token);
    const video = route === 'POST /videos', picture = route === 'POST /files';
    if (video || picture) { if (!user) DB.fail('SIGN_IN', 'Sign in first.', 401); limit('up:' + user.id, 12); }
    else if (writing && !/^application\/json\b/.test(req.headers['content-type'] || 'application/json')) DB.fail('BAD_REQUEST', 'Send JSON.', 415);
    const raw = writing ? await readBody(req, video ? files.limit.video : picture ? files.limit.image : route === 'POST /game' ? 150000 : 40000) : Buffer.alloc(0);
    const body = video || picture || !raw.length ? {} : JSON.parse(raw);
    if (!body || typeof body !== 'object') DB.fail('BAD_REQUEST', 'Invalid request.', 400);

    if (route === 'GET /health') { await db.one('SELECT 1 AS ok'); return send(200, { ok: true }); }
    if (route === 'GET /config') return send(200, { server: true, accounts: true, mail: mail.ready, tonConnect: !!env.APP_DOMAIN, network: env.TON_NETWORK === 'mainnet' ? 'mainnet' : 'testnet', uploads: files.ready, ai: studio.ready, nft: nft.ready, links: (await Settings.get(db, 'links')), payment: await pay.info() });
    if (route === 'GET /slots') return send(200, await S.list(db));
    if (route === 'GET /state') return send(200, await state(user));

    if (url.pathname.startsWith('/api/auth/')) {
      if (writing) limit('auth:' + ip, 20);
      if (route === 'GET /auth/challenge') return send(200, auth.challenge());
      if (route === 'POST /auth/register') { const r = await auth.register(body, ip); if (r.userId && body.ref) await Ref.attach(db, r.userId, body.ref).catch(() => { /* an unusable code never blocks registration */ }); return send(202, { message: r.message }); }
      if (route === 'POST /auth/confirm') return send(200, await auth.verifyEmail(body.token));
      if (route === 'POST /auth/resend') { limit('mail:' + ip, 3); return send(200, await auth.resend(body.email)); }
      if (route === 'POST /auth/forgot') { limit('mail:' + ip, 3); return send(200, await auth.forgot(body.email)); }
      if (route === 'POST /auth/reset') return send(200, await auth.reset(body));
      if (route === 'POST /auth/login') { const r = await auth.login(body, ip, req.headers['user-agent']); setCookie(res, r.token, r.maxAge); return send(200, fromApp ? { token: r.token } : {}); }
      if (route === 'POST /auth/logout') { await auth.logout(token); setCookie(res, '', 0); return send(200, {}); }
      if (route === 'POST /auth/password') { if (!user) DB.fail('SIGN_IN', 'Sign in first.', 401); const r = await auth.change(user, body, ip, req.headers['user-agent']); setCookie(res, r.token, r.maxAge); return send(200, fromApp ? { token: r.token } : {}); }
    }

    if (url.pathname.startsWith('/api/admin/')) {
      // Either a signed-in administrator account or the ADMIN_TOKEN held by the owner.
      const bearer = String(req.headers.authorization || '').replace(/^Bearer /, '');
      let actor = null, role = null;
      if (user && Admin.ROLES[user.role]) { actor = user.email; role = user.role; }
      else if (bearer && env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 24) { limit('admin:' + ip, 120); if (sameString(bearer, env.ADMIN_TOKEN)) { actor = 'owner-token'; role = 'admin'; } }
      if (!actor) DB.fail('FORBIDDEN', 'Not authorised.', 401);
      const name = url.pathname.slice(11), table = req.method === 'GET' ? admin.GET : admin.POST;
      if (name === 'me' && req.method === 'GET') return send(200, { role, can: Admin.ROLES[role] });
      if (!Object.hasOwn(table, name)) DB.fail('NOT_FOUND', 'Not found.', 404);
      if (role !== 'admin' && !Admin.ROLES[role].includes(name)) DB.fail('FORBIDDEN', 'Your role does not allow this.', 403);
      if (req.method === 'GET') return send(200, await table[name](String(q.get('q') || '').toLowerCase()));
      return send(200, (await table[name](actor, body)) || {});
    }

    // Public reads.
    const feedArgs = { before: q.get('before'), filter: q.get('filter'), uid: q.get('uid') };
    if (route === 'GET /videos') return send(200, await social.feed('video', user?.id, feedArgs));
    if (route === 'GET /posts') return send(200, await social.feed('post', user?.id, feedArgs));
    if (route === 'GET /comments') return send(200, await social.comments(q.get('kind'), q.get('id'), user?.id));
    if (route === 'GET /people') return send(200, await social.people(user?.id, q.get('q')));
    if (route === 'GET /profiles') return send(200, await social.profile(q.get('uid'), user?.id));
    if (route === 'GET /nfts') return send(200, await nft.market(user));
    if (route === 'GET /campaigns') return send(200, await campaigns.list(Object.fromEntries(q)));
    if (route === 'GET /campaigns/detail') return send(200, await campaigns.detail(q.get('id'), user));
    if (route === 'POST /videos/share') { await social.share(body.id); return send(200, {}); }

    if (!user) DB.fail('SIGN_IN', 'Sign in first.', 401);
    if (writing) limit('user:' + user.id, 120);
    const needWallet = () => user.wallet || DB.fail('NO_WALLET', 'Connect your wallet first.', 401);
    if (route === 'GET /wallet/challenge') return send(200, wallet.challenge(user));
    if (route === 'POST /wallet/link') return send(200, await wallet.link(user, body));
    if (route === 'POST /wallet/unlink') { await wallet.unlink(user); return send(200, {}); }
    if (route === 'POST /task') return send(201, await P.submit(db, user.id, body.task, body.proof));
    // There is no free registration: a seat is created only by a confirmed payment.
    if (route === 'POST /join/quote') {
      needWallet();
      if (!user.verifiedAt && !testVerified(user)) DB.fail('UNVERIFIED', 'Complete identity verification before joining.', 403);
      return send(201, await pay.quote(user, Number(body.slot)));
    }
    if (route === 'POST /join/confirm') {
      const r = await pay.confirm(user.id, String(body.id));
      if (r.status === 'joined') await Ref.onPaidSeat(db, user.id, r.entry.code, r.feeNano);
      return send(200, r);
    }
    if (route === 'POST /game') return send(201, await G.submit(db, user.id, body));
    if (route === 'POST /challenge/start') return send(201, await G.start(db, user.id, body));
    if (route === 'POST /challenge/finish') return send(200, await G.finish(db, user.id, body));
    if (route === 'POST /profile') { await Ref.saveProfile(db, user.id, body); return send(200, {}); }
    if (route === 'POST /referral') { await Ref.attach(db, user.id, body.code); return send(201, {}); }

    if (route === 'POST /files') return send(201, await files.save(user.id, raw, 'image'));
    if (route === 'POST /videos') return send(201, await social.upload(user, raw, decodeURIComponent(String(req.headers['x-caption'] || '')), await Settings.get(db, 'videoReview')));
    if (route === 'POST /posts') return send(201, await social.post(user, body));
    if (route === 'POST /comments') return send(201, await social.comment(user, body));
    if (route === 'POST /likes') return send(200, await social.like(user, body));
    if (route === 'POST /follows') return send(200, await social.follow(user, body));
    if (route === 'POST /remove') { await social.removeItem(user, body.kind, body.id); return send(200, {}); }
    if (route === 'POST /reports') { await social.report(user, body); return send(201, {}); }
    if (route === 'GET /notifications') return send(200, await social.notifications(user.id));
    if (route === 'POST /notifications/read') { await social.read(user.id); return send(200, {}); }

    if (route === 'GET /campaigns/mine') return send(200, await campaigns.mine(user.id));
    if (route === 'POST /campaigns/join') return send(201, await campaigns.join(user, body.id));
    if (route === 'POST /campaigns/submit') return send(200, await campaigns.submit(user, body.id, body.proof));
    if (route === 'GET /support') return send(200, await support.mine(user.id));
    if (route === 'POST /support') return send(201, await support.open(user, body));
    if (route === 'POST /support/reply') return send(200, await support.reply(user, body));
    if (route === 'GET /account/export') { limit('export:' + user.id, 3); return send(200, await privacy.exportData(user)); }
    if (route === 'POST /account/delete') { limit('auth:' + ip, 20); await privacy.remove(user, body.password); setCookie(res, '', 0); return send(200, {}); }
    if (route === 'GET /studio') return send(200, await studio.state(user.id));
    if (route === 'POST /studio/generate') { limit('ai:' + user.id, 4); return send(201, await studio.generate(user, body)); }
    if (route === 'POST /nfts/mint') return send(201, await nft.mint(user, body));
    if (route === 'POST /nfts/list') return send(200, await nft.list(user, body));
    if (route === 'POST /nfts/buy') return send(200, await nft.buy(user, body));
    if (route === 'POST /nfts/cancel') return send(200, await nft.cancel(user, body));
    if (route === 'POST /nfts/sync') { const n = await nft.sync(body.id); return send(200, { status: n.status, mine: n.ownerWallet === user.wallet }); }
    DB.fail('NOT_FOUND', 'Not found.', 404);
  }

  const server = http.createServer(async (req, res) => {
    const send = (code, body) => { res.writeHead(code, { ...HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
    try {
      const url = new URL(req.url, 'http://x');
      if (appOrigins.has(req.headers.origin)) {
        res.setHeader('access-control-allow-origin', req.headers.origin); res.setHeader('vary', 'origin');
        if (req.method === 'OPTIONS') {
          res.writeHead(204, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'authorization, content-type, x-caption', 'access-control-max-age': '86400' });
          return res.end();
        }
      }
      // Wallets and explorers read these from anywhere.
      if (url.pathname === '/tonconnect-manifest.json' && env.APP_DOMAIN) return res.setHeader('access-control-allow-origin', '*'), send(200, { url: origin || 'https://' + env.APP_DOMAIN, name: 'REAL AIRDROP INTELLIGENCE', iconUrl: env.SITE_URL ? env.SITE_URL.replace(/\/$/, '') + '/img/icon-192.png' : (origin || 'https://' + env.APP_DOMAIN) + '/img/icon-192.png' });
      const meta = /^\/nft\/([ci])\/([A-Za-z0-9-]+)\.json$/.exec(url.pathname);
      if (meta) { const m = await nft.metadata(meta[1], meta[2]); res.setHeader('access-control-allow-origin', '*'); return m ? send(200, m) : send(404, { error: 'Not found.' }); }
      if (url.pathname.startsWith('/media/')) { limit('media:' + clientIp(req), 600); return await files.serve(req, res, url.pathname.slice(7), await auth.userFor(readCookie(req))); }
      if (!url.pathname.startsWith('/api/')) return sendFile(req, res, url);
      await api(req, res, url, send);
    } catch (e) {
      if (res.headersSent) return res.destroy();
      if (e instanceof SyntaxError || e instanceof URIError) return send(400, { error: 'Invalid request.' });
      if (e.public) return send(e.status || 409, { error: e.message, code: e.code });
      // Rule errors from the shared game, slot and profile code.
      if (typeof e.code === 'string' && /^[A-Z_]{3,20}$/.test(e.code) && !/^E[A-Z]+$/.test(e.code)) return send(409, { error: e.message, code: e.code });
      console.error(e);
      send(500, { error: 'Something went wrong.' });
    }
  });
  server.requestTimeout = 180000; server.headersTimeout = 20000;
  server.on('close', () => { clearInterval(sweeper); if (!opts.db) db.close(); });
  server.db = db;
  return server;
}
module.exports = { createApp };
