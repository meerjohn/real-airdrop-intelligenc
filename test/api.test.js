// The whole HTTP API as a browser would use it.
const test = require('node:test'), assert = require('node:assert'), crypto = require('node:crypto');
const C = require('../core/challenges');
const P = require('../server/tonproof');
const { server, solve, PNG, MP4 } = require('./helpers');
const { solve: play } = require('./solvers');

test('accounts: anti-bot check, email confirmation, lockout, password reset and sign-out', async () => {
  const s = await server();
  try {
    const c = s.client(), email = 'new@example.test', password = 'correct horse battery';
    const ch = (await c.call('GET /api/auth/challenge')).body;
    assert.equal((await c.call('POST /api/auth/register', { email, password, challenge: ch.challenge, solution: 'wrong' })).body.code, 'BOT_CHECK');
    assert.equal((await c.call('POST /api/auth/register', { email, password: 'short', challenge: ch.challenge, solution: solve(ch) })).body.code, 'WEAK_PASSWORD');
    assert.equal((await c.call('POST /api/auth/register', { email, password, website: 'bot', challenge: ch.challenge, solution: solve(ch) })).status, 202);
    assert.equal(s.inbox.length, 0, 'a filled honeypot creates nothing');
    const ok = await c.call('POST /api/auth/register', { email: ' New@Example.test ', password, challenge: ch.challenge, solution: solve(ch) });
    assert.equal(ok.status, 202);
    assert.equal((await c.call('POST /api/auth/register', { email, password, challenge: ch.challenge, solution: solve(ch) })).body.code, 'BOT_CHECK', 'a puzzle works once');
    const row = await s.db.one('SELECT * FROM users');
    assert.ok(row.passHash.startsWith('scrypt$') && !row.passHash.includes(password));
    assert.equal((await c.call('POST /api/auth/login', { email, password })).body.code, 'UNCONFIRMED');
    const token = s.linkToken(email);
    assert.equal((await c.call('POST /api/auth/confirm', { token })).status, 200);
    assert.equal((await c.call('POST /api/auth/confirm', { token })).body.code, 'BAD_LINK');
    const ch2 = (await c.call('GET /api/auth/challenge')).body;
    const again = await c.call('POST /api/auth/register', { email, password, challenge: ch2.challenge, solution: solve(ch2) });
    assert.deepEqual(again.body, ok.body, 'the answer never reveals whether an address is registered');
    const login = await c.call('POST /api/auth/login', { email, password });
    assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
    assert.equal((await c.call('GET /api/state')).body.account.email, email);
    assert.equal((await c.call('POST /api/task', { task: 'checkin' }, { origin: 'https://evil.test' })).status, 201, 'origin is checked only when the site address is configured');
    for (let i = 0; i < 5; i++) assert.equal((await s.client().call('POST /api/auth/login', { email, password: 'nope nope nope' })).status, 401);
    assert.equal((await s.client().call('POST /api/auth/login', { email, password })).body.code, 'LOCKED');
    assert.equal((await c.call('POST /api/auth/forgot', { email })).status, 200);
    const reset = s.linkToken(email);
    assert.equal((await c.call('POST /api/auth/reset', { token: reset, password: 'another long passphrase' })).status, 200);
    assert.equal((await c.call('GET /api/state')).body.account, null, 'a reset signs out every device');
    assert.equal((await c.call('POST /api/auth/login', { email, password: 'another long passphrase' })).status, 200);
    assert.equal((await c.call('POST /api/auth/logout', {})).status, 200);
    assert.equal((await c.call('POST /api/task', { task: 'checkin' })).status, 401);
  } finally { await s.close(); }
});

test('security: headers, origin check, admin only, bans, no path escape, honest "not configured"', async () => {
  const s = await server({}, { APP_URL: 'http://rai.example.test', RATE_SCALE: '1000' });
  try {
    const u = await s.member('sec');
    const page = await u.call('GET /');
    assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
    assert.equal((await u.call('GET /..%2fserver%2fapp.js')).status, 404);
    assert.equal((await u.call('GET /%2e%2e/package.json')).status, 404);
    assert.equal((await u.call('POST /api/task', { task: 'checkin' }, { origin: 'https://evil.test' })).body.code, 'ORIGIN');
    assert.equal((await u.call('POST /api/task', { task: 'checkin' }, { origin: 'http://rai.example.test' })).status, 201);
    assert.equal((await u.call('GET /api/admin/users')).status, 401);
    assert.equal((await u.call('GET /api/admin/users', undefined, { authorization: 'Bearer wrong' })).status, 401);
    assert.equal((await s.admin('GET /api/admin/users')).body.length, 1);
    assert.equal((await s.admin('GET /api/admin/__proto__')).status, 404);
    assert.equal((await u.call('POST /api/join/quote', { slot: 1 })).body.code, 'NO_WALLET');
    assert.equal((await u.call('POST /api/studio/generate', { prompt: 'a robot' })).body.code, 'AI_OFF');
    const cfg = (await u.call('GET /api/config')).body;
    assert.equal(cfg.ai, false); assert.equal(cfg.payment.enabled, false); assert.equal(cfg.network, 'testnet');
    await s.admin('POST /api/admin/users', { id: u.id, action: 'ban' });
    assert.equal((await u.call('GET /api/state')).body.account, null);
    assert.equal((await u.call('POST /api/auth/login', { email: u.email, password: 'a long test passphrase' })).body.code, 'BANNED');
    assert.ok((await s.admin('GET /api/admin/audit')).body.some((a) => a.action === 'user'));
  } finally { await s.close(); }
});

test('wallet: a signed proof links a wallet once; forged or reused proofs are refused', async () => {
  const { WalletContractV4, WalletContractV5R1 } = require('@ton/ton');
  const { keyPairFromSeed, sign } = require('@ton/crypto');
  const { beginCell, storeStateInit } = require('@ton/core');
  const s = await server({}, { APP_DOMAIN: 'rai.example.test' });
  try {
    for (const [name, Kind] of [['v4', WalletContractV4], ['v5', WalletContractV5R1]]) {
      const keys = keyPairFromSeed(crypto.randomBytes(32));
      const w = Kind.create({ workchain: 0, publicKey: keys.publicKey });
      const stateInit = beginCell().store(storeStateInit(w.init)).endCell().toBoc().toString('base64');
      const u = await s.member(name), other = await s.member(name + 'x');
      const proofFor = async (client, domain = 'rai.example.test', key = keys.secretKey) => {
        const { payload } = (await client.call('GET /api/wallet/challenge')).body;
        const p = { address: w.address.toRawString(), domain, timestamp: Math.floor(Date.now() / 1000), payload };
        p.signature = sign(P.message(p), key).toString('base64');
        return { ...p, stateInit, network: '-3' };
      };
      assert.equal((await u.call('POST /api/wallet/link', await proofFor(u, 'evil.test'))).status, 401);
      assert.equal((await u.call('POST /api/wallet/link', await proofFor(u, undefined, keyPairFromSeed(crypto.randomBytes(32)).secretKey))).body.code, 'BAD_PROOF');
      assert.equal((await u.call('POST /api/wallet/link', { ...(await proofFor(u)), network: '-239' })).body.code, 'NETWORK');
      const good = await proofFor(u);
      assert.equal((await other.call('POST /api/wallet/link', good)).status, 401, 'a proof is bound to the account that asked for it');
      assert.equal((await u.call('POST /api/wallet/link', good)).body.wallet, w.address.toRawString(), name);
      assert.equal((await u.call('POST /api/wallet/link', good)).status, 401);
      assert.equal((await other.call('POST /api/wallet/link', await proofFor(other))).body.code, 'TAKEN');
    }
  } finally { await s.close(); }
});

test('challenges: every game is winnable at every difficulty, paid once a day, capped, checked by the server', async () => {
  const s = await server();
  try {
    const u = await s.member('gamer');
    let paid = 0;
    for (const game of Object.keys(C.GAMES).filter((g) => !C.GAMES[g].practice)) for (const difficulty of C.DIFFICULTIES) {
      const { body } = await u.call('POST /api/challenge/start', { game, difficulty });
      const row = await s.db.one('SELECT seed FROM challenges WHERE id=?', body.id);
      await s.db.run('UPDATE challenges SET startedAt=startedAt-59000 WHERE id=?', body.id); // as if played for 59 s
      const answer = play(game, body.puzzle, C.create(game, difficulty, row.seed).key);
      const r = (await u.call('POST /api/challenge/finish', { id: body.id, answer })).body;
      assert.equal(r.won, true, `${game} ${difficulty}: ${JSON.stringify(r)}`);
      paid += r.points;
      assert.equal((await u.call('POST /api/challenge/finish', { id: body.id, answer })).body.code, 'DUPLICATE');
    }
    assert.equal(paid, C.CAP, 'daily cap holds');
    const fast = (await u.call('POST /api/challenge/start', { game: 'memory', difficulty: 'easy' })).body;
    const cheat = (await u.call('POST /api/challenge/finish', { id: fast.id, answer: fast.puzzle.steps })).body;
    assert.equal(cheat.won, false); assert.equal(cheat.tooFast, true);
    const st = (await u.call('GET /api/state')).body.arcade.challenges;
    assert.equal(st.boards.logic.expert[0].score, st.best.logic.expert);
    assert.ok(!JSON.stringify((await u.call('POST /api/challenge/start', { game: 'logic', difficulty: 'hard' })).body).includes('right'));
  } finally { await s.close(); }
});

test('community and Discover: upload, review, play with ranges, like, comment, follow, notify, report, remove', async () => {
  const s = await server();
  try {
    const a = await s.member('alice'), b = await s.member('bob'), anon = s.client();
    assert.equal((await a.call('POST /api/videos', Buffer.from('<html>not a video</html>'), { 'x-caption': 'x', 'content-type': 'video/mp4' })).status, 415);
    const up = (await a.call('POST /api/videos', MP4, { 'x-caption': encodeURIComponent('My first clip ✨'), 'content-type': 'video/mp4' })).body;
    assert.equal(up.status, 'pending');
    assert.equal((await b.call('GET /api/videos')).body.items.length, 0, 'not public before review');
    const mine = (await a.call('GET /api/videos?filter=mine')).body.items[0];
    assert.equal(mine.caption, 'My first clip ✨');
    assert.equal((await b.call('GET ' + mine.file)).status, 404);
    assert.equal((await a.call('GET ' + mine.file)).status, 200);
    await s.admin('POST /api/admin/videos', { id: up.id, action: 'approve' });
    const part = await anon.call('GET ' + mine.file, undefined, { range: 'bytes=0-99' });
    assert.equal(part.status, 206); assert.equal(part.body.length, 100); assert.equal(part.headers.get('content-range'), `bytes 0-99/${MP4.length}`);
    assert.equal((await b.call('POST /api/follows', { uid: a.uid, on: true })).body.following, true);
    assert.equal((await b.call('POST /api/follows', { uid: b.uid, on: true })).body.code, 'SELF');
    for (let i = 0; i < 2; i++) assert.equal((await b.call('POST /api/likes', { kind: 'video', target: up.id, on: true })).body.likes, 1);
    await b.call('POST /api/likes', { kind: 'video', target: up.id, on: false }); await b.call('POST /api/likes', { kind: 'video', target: up.id, on: true });
    assert.equal((await b.call('POST /api/comments', { kind: 'video', target: up.id, body: '<b>nice</b>' })).status, 201);
    await b.call('POST /api/videos/share', { id: up.id });
    const feed = (await b.call('GET /api/videos?filter=following')).body.items[0];
    assert.deepEqual([feed.likes, feed.comments, feed.liked, feed.following, feed.shares, feed.userId], [1, 1, true, true, 1, undefined]);
    assert.equal((await anon.call(`GET /api/comments?kind=video&id=${up.id}`)).body[0].body, '<b>nice</b>');
    const notes = (await a.call('GET /api/notifications')).body;
    assert.deepEqual(notes.items.map((n) => n.type).sort(), ['comment', 'follow', 'like', 'video']);
    assert.equal(notes.unread, 4);
    await a.call('POST /api/notifications/read', {});
    assert.equal((await a.call('GET /api/notifications')).body.unread, 0);
    const pic = (await a.call('POST /api/files', PNG, { 'content-type': 'image/png' })).body;
    assert.equal((await b.call('POST /api/posts', { body: 'steal', file: pic.id })).body.code, 'BAD_FILE');
    const post = (await a.call('POST /api/posts', { body: 'Hello community', file: pic.id })).body;
    assert.equal((await b.call('GET /api/posts')).body.items[0].file, pic.url);
    assert.equal((await b.call('POST /api/remove', { kind: 'post', id: post.id })).status, 403);
    await b.call('POST /api/reports', { kind: 'post', target: post.id, reason: 'spam' });
    assert.equal((await s.admin('GET /api/admin/content')).body.reports.length, 1);
    await s.admin('POST /api/admin/content', { kind: 'post', id: post.id, action: 'remove' });
    assert.equal((await b.call('GET /api/posts')).body.items.length, 0);
    const profile = (await b.call('GET /api/profiles?uid=' + a.uid)).body;
    assert.deepEqual([profile.followers, profile.videos, profile.following, profile.email, profile.fullName], [1, 1, true, undefined, undefined]);
    assert.equal((await b.call('GET /api/people?q=')).body.length, 1);
    await a.call('POST /api/remove', { kind: 'video', id: up.id });
    assert.equal((await anon.call('GET ' + mine.file)).status, 404);
  } finally { await s.close(); }
});

test('AI studio: sends the request to the provider, stores the picture, enforces the daily limit', async () => {
  const calls = [];
  let fail = false;
  const aiFetch = async (url, init) => { calls.push({ url, init }); return { ok: !fail, status: fail ? 500 : 200, json: async () => (fail ? { error: { message: 'down' } } : { data: [{ b64_json: PNG.toString('base64') }] }) }; };
  const s = await server({ aiFetch }, { OPENAI_API_KEY: 'test-key' });
  try {
    const a = await s.member('artist');
    await s.admin('POST /api/admin/settings', { key: 'aiDailyLimit', value: 2 });
    const one = (await a.call('POST /api/studio/generate', { prompt: 'a friendly robot' })).body;
    assert.equal(calls[0].url, 'https://api.openai.com/v1/images/generations');
    assert.equal(JSON.parse(calls[0].init.body).model, 'gpt-image-2.6-flare');
    assert.equal((await s.client().call('GET ' + one.result)).status, 404, 'private until published');
    fail = true;
    assert.equal((await a.call('POST /api/studio/generate', { prompt: 'another' })).body.code, 'AI_FAILED');
    fail = false;
    assert.equal((await a.call('POST /api/studio/generate', { prompt: 'turn this into a painting', source: one.file })).status, 201);
    assert.equal(calls[2].url, 'https://api.openai.com/v1/images/edits');
    assert.equal(calls[2].init.body.get('image[]').size, PNG.length);
    assert.equal((await a.call('POST /api/studio/generate', { prompt: 'one more' })).body.code, 'AI_LIMIT');
    const state = (await a.call('GET /api/studio')).body;
    assert.deepEqual([state.left, state.jobs.length], [0, 2]);
  } finally { await s.close(); }
});

test('NFTs: mint, list, buy and cancel with the real contracts on a local TON blockchain', async () => {
  const { Blockchain } = require('@ton/sandbox');
  const { Address, Cell, loadStateInit } = require('@ton/core');
  const bc = await Blockchain.create();
  const chain = { deployed: async (a) => (await bc.getContract(a)).accountState?.type === 'active', open: (c) => bc.openContract(c) };
  const s = await server({ chain }, { APP_URL: 'http://rai.example.test', SIGNUPS_PER_IP: '10' });
  try {
    const seller = await s.member('seller'), buyer = await s.member('buyer');
    const wallets = { seller: await bc.treasury('seller'), buyer: await bc.treasury('buyer') };
    for (const [name, u] of [['seller', seller], ['buyer', buyer]]) await s.db.run('UPDATE users SET wallet=? WHERE id=?', wallets[name].address.toRawString(), u.id);
    // What the member's wallet app does after they approve.
    const approve = async (name, request) => {
      assert.equal(request.network, '-3');
      for (const m of request.messages) await wallets[name].send({ to: Address.parse(m.address), value: BigInt(m.amount), bounce: !m.stateInit, body: m.payload ? Cell.fromBase64(m.payload) : undefined, init: m.stateInit ? loadStateInit(Cell.fromBase64(m.stateInit).beginParse()) : undefined });
    };
    const sync = async (u, id) => (await u.call('POST /api/nfts/sync', { id })).body;
    const file = (await seller.call('POST /api/files', PNG, { 'content-type': 'image/png' })).body.id;
    const m = (await seller.call('POST /api/nfts/mint', { file, title: 'First work', description: 'Test' })).body;
    assert.equal((await sync(seller, m.id)).status, 'pending', 'nothing is shown as minted before the chain says so');
    assert.equal((await seller.call('POST /api/nfts/list', { id: m.id, priceGram: '2' })).body.code, 'NOT_READY');
    await approve('seller', m.request);
    assert.equal((await sync(seller, m.id)).status, 'owned');
    const meta = (await s.client().call(`GET /nft/i/${m.id}.json`)).body;
    assert.equal(meta.name, 'First work'); assert.equal((await s.client().call('GET ' + new URL(meta.image).pathname)).status, 200);
    const second = (await seller.call('POST /api/nfts/mint', { file, title: 'Second' })).body;
    assert.equal(second.request.messages.length, 1, 'the collection is deployed only once');
    await approve('seller', second.request);
    assert.equal((await sync(seller, second.id)).status, 'owned');

    assert.equal((await buyer.call('POST /api/nfts/list', { id: m.id, priceGram: '2' })).body.code, 'NOT_OWNER');
    const list = (await seller.call('POST /api/nfts/list', { id: m.id, priceGram: '2' })).body;
    assert.equal((await buyer.call('POST /api/nfts/buy', { id: m.id })).body.code, 'NOT_LISTED');
    await approve('seller', list.request);
    assert.equal((await sync(seller, m.id)).status, 'listed');
    assert.equal((await s.client().call('GET /api/nfts')).body.listed[0].priceNano, '2000000000');
    assert.equal((await seller.call('POST /api/nfts/buy', { id: m.id })).body.code, 'OWN');
    assert.equal((await buyer.call('POST /api/nfts/cancel', { id: m.id })).body.code, 'NOT_OWNER');
    const buy = (await buyer.call('POST /api/nfts/buy', { id: m.id })).body;
    await approve('buyer', buy.request);
    assert.deepEqual(await sync(buyer, m.id), { status: 'owned', mine: true });
    assert.ok((await seller.call('GET /api/notifications')).body.items.some((n) => /sold/.test(n.text)));
    const relist = (await buyer.call('POST /api/nfts/list', { id: m.id, priceGram: '3.5' })).body;
    await approve('buyer', relist.request);
    assert.equal((await sync(buyer, m.id)).status, 'listed');
    await approve('buyer', (await buyer.call('POST /api/nfts/cancel', { id: m.id })).body.request);
    assert.deepEqual(await sync(buyer, m.id), { status: 'owned', mine: true });
  } finally { await s.close(); }
});

test('NFTs stay off on mainnet without approval', async () => {
  const s = await server({ chain: {} }, { APP_URL: 'http://rai.example.test', TON_NETWORK: 'mainnet' });
  try {
    assert.equal((await s.client().call('GET /api/config')).body.nft, false);
    const u = await s.member('m');
    assert.match((await u.call('POST /api/nfts/mint', { file: 'x', title: 'y' })).body.error, /not approved/);
  } finally { await s.close(); }
});

test('admin: review a task, adjust points, change rewards, verify a member', async () => {
  const s = await server();
  try {
    const u = await s.member('worker');
    await u.call('POST /api/task', { task: 'x', proof: '@worker' });
    const [review] = (await s.admin('GET /api/admin/reviews')).body;
    await s.admin('POST /api/admin/reviews', { id: review.id, approve: true });
    await s.admin('POST /api/admin/points', { userId: u.id, points: 4, reason: 'Manual correction' });
    assert.equal((await s.admin('GET /api/admin/users')).body[0].points, 507); // 500 welcome points + 3 task + 4 manual
    assert.equal((await s.admin('POST /api/admin/settings', { key: 'challenges', value: { easy: 99, medium: 5, hard: 10, expert: 15, cap: 30 } })).status, 400);
    assert.equal((await s.admin('POST /api/admin/settings', { key: 'links', value: { x: 'javascript:alert(1)' } })).status, 400);
    await s.admin('POST /api/admin/users', { id: u.id, action: 'verify' });
    assert.equal((await u.call('GET /api/state')).body.user.verified, true);
    for (const name of ['stats', 'tasks', 'points', 'games', 'referrals', 'videos', 'content', 'nfts', 'settings', 'refunds', 'treasury', 'audit']) assert.equal((await s.admin('GET /api/admin/' + name)).status, 200, name);
  } finally { await s.close(); }
});
