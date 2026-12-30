const test = require('node:test'), assert = require('node:assert'), crypto = require('node:crypto');
const Pt = require('../server/points');
const E = require('../core/engine'), DB = require('../server/db'), S = require('../server/slots'), T = require('../server/treasury'), P = require('../server/tonproof');
const { createApp } = require('../server');
let n = 0; const make = () => E.codeFrom(crypto.randomBytes(16));
const reg = (st, wallet, slot) => E.register(st, { wallet, slot, verified: true, now: Date.UTC(2026, 11, 31), makeCode: make });

test('ten slots stay open; a full one closes and the next number opens', () => {
  const st = E.create(Date.UTC(2026, 11, 31), 2);
  assert.equal(E.visible(st).length, 10);
  reg(st, 'a', 7); reg(st, 'b', 7);
  assert.throws(() => reg(st, 'c', 7), { code: 'FULL' });
  assert.deepEqual(E.visible(st).map((x) => x.number), [1, 2, 3, 4, 5, 6, 8, 9, 10, 11]);
  for (let n = 1; n <= 25; n++) E.fill(st, n, 2, 0);
  assert.equal(E.visible(st).length, 10); assert.ok(E.visible(st).every((x) => x.status === 'open' && x.number > 11));
});
test('full capacity of 100,000 closes exactly and never oversells', () => {
  const st = E.create(0); E.fill(st, 1, 99999, 1);
  assert.equal(reg(st, 'last', 1).entry, '100000');
  assert.equal(st.slots[0].status, 'full');
  E.fill(st, 2, 10 ** 9, 2); assert.equal(st.slots[1].filled, 100000);
});
test('one seat per wallet per slot; several slots allowed', () => {
  const st = E.create(0, 5); reg(st, 'a', 1);
  assert.throws(() => reg(st, 'a', 1), { code: 'DUPLICATE' });
  assert.equal(reg(st, 'a', 4).entry, '000001');
});
test('campaign week and booking code format', () => {
  assert.equal(E.campaignId(Date.UTC(2026, 11, 31)), 'CAMPAIGN-2026-W53');
  assert.equal(E.campaignId(Date.UTC(2027, 0, 4)), 'CAMPAIGN-2027-W01');
  assert.match(make(), /^REAL-AIRDROP-INTELLIGENCE(-[A-HJ-NP-Z2-9]{4}){4}$/);
});
test('database: advance, duplicates, lookup bound to the wallet', () => {
  const db = DB.open(); S.init(db, 0, 2);
  const a = S.register(db, { wallet: 'a', slot: 1, verified: true });
  assert.throws(() => S.register(db, { wallet: 'a', slot: 1, verified: true }), { code: 'DUPLICATE' });
  S.register(db, { wallet: 'b', slot: 1, verified: true });
  assert.throws(() => S.register(db, { wallet: 'c', slot: 1, verified: true }), { code: 'FULL' });
  assert.equal(S.list(db).visible.length, 10); assert.equal(S.list(db).history.length, 1);
  assert.equal(S.verify(db, a.code, 'a').entry, '000001'); assert.equal(S.verify(db, a.code, 'b'), null);
});
test('treasury: cannot promise more than was bought, needs approval, never pays twice', () => {
  const db = DB.open(); S.init(db, 0, 2);
  const a = S.register(db, { wallet: 'a', slot: 1, verified: true }); S.register(db, { wallet: 'b', slot: 1, verified: true });
  T.recordPurchase(db, 'ops', { asset: 'GRAM', units: '100', txHash: 'buy1' });
  assert.throws(() => T.allocate(db, 'ops', { slot: 1, asset: 'GRAM', perEntry: '51' }), /Not enough/);
  const id = T.allocate(db, 'ops', { slot: 1, asset: 'GRAM', perEntry: '50' });
  assert.throws(() => T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'confirmed', txHash: 't1' }), /not approved/);
  T.approve(db, 'boss', id);
  T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'failed', error: 'timeout' });
  T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'confirmed', txHash: 't1' });
  assert.throws(() => T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'confirmed', txHash: 't2' }));
  assert.deepEqual(T.balances(db)[0], { asset: 'GRAM', purchased: '100', allocated: '100', unallocated: '0', distributed: '50', remaining: '50' });
});
const Pay = require('../server/pay'), TON = require('../server/ton');
test('the joining fee is a fixed 5 GRAM, whatever the rate', () => {
  assert.equal(Pay.feeNano(0.1), 5000000000n); assert.equal(Pay.feeNano(50), 5000000000n);
});
const wallet = '0:' + 'ab'.repeat(32), treasury = '0:' + 'cd'.repeat(32);
const payEnv = { PAYMENTS_ENABLED: 'true', TREASURY_ADDRESS: treasury };
test('payment: no seat before the chain shows it, fakes rejected, one payment one seat', async () => {
  const db = DB.open(); S.init(db, 0, 1); let chain = [];
  const pay = Pay.create({ db, env: payEnv, rate: async () => 0.5, lookup: async () => chain });
  const q = await pay.quote(wallet, 3);
  assert.equal(q.feeNano, '5000000000');
  assert.equal((await pay.quote(wallet, 3)).id, q.id);
  await assert.rejects(pay.quote('0:' + 'ee'.repeat(32), 3), { code: 'HELD' });
  assert.equal((await pay.confirm(wallet, q.id)).status, 'waiting');
  const good = { hash: 'h1', at: Date.now(), source: wallet, destination: treasury, nano: 5000000000n, comment: q.id };
  for (const bad of [{ nano: 4999999999n }, { source: treasury }, { destination: wallet }, { comment: 'AD-other' }, { at: 1 }]) { chain = [{ ...good, ...bad }]; assert.equal((await pay.confirm(wallet, q.id)).status, 'waiting'); }
  assert.equal(S.mine(db, wallet).length, 0);
  chain = [good];
  const [one, two] = await Promise.all([pay.confirm(wallet, q.id), pay.confirm(wallet, q.id)]);
  assert.equal(one.status, 'joined'); assert.equal(two.status, 'joined'); assert.equal(S.mine(db, wallet).length, 1);
  await assert.rejects(pay.quote(wallet, 3), { code: 'FULL' });
  const q2 = await pay.quote(wallet, 4); chain = [{ ...good, comment: q2.id }];
  await pay.confirm(wallet, q2.id); assert.equal(S.mine(db, wallet).length, 1, 'a used transaction cannot buy a second seat');
});
test('payments are off unless explicitly configured', async () => {
  const db = DB.open(); S.init(db);
  const pay = Pay.create({ db, env: {}, rate: async () => 2, lookup: async () => [] });
  assert.equal((await pay.info()).enabled, false);
  await assert.rejects(pay.quote(wallet, 1), { code: 'PAYMENTS_OFF' });
});
test('points: check-in once a day, review before award, no duplicates', async () => {
  const db = DB.open(); S.init(db); Pt.init(db); const now = Date.UTC(2026, 11, 31);
  await Pt.submit(db, wallet, 'checkin', '', { now });
  await assert.rejects(Pt.submit(db, wallet, 'checkin', '', { now }), { code: 'DUPLICATE' });
  await Pt.submit(db, wallet, 'checkin', '', { now: now + 864e5 });
  await assert.rejects(Pt.submit(db, wallet, 'x', '', { now }), { code: 'NO_PROOF' });
  assert.equal((await Pt.submit(db, wallet, 'x', '@ayesha', { now })).status, 'pending');
  assert.equal(Pt.forUser(db, wallet).ledger.length, 2);
  Pt.review(db, 'admin', 3, true);
  assert.throws(() => Pt.review(db, 'admin', 3, true), { code: 'NOT_PENDING' });
  assert.equal(Pt.forUser(db, wallet).ledger.reduce((a, l) => a + l.points, 0), 50);
  await assert.rejects(Pt.submit(db, wallet, 'promo', 'x', { now }), { code: 'NOT_LIVE' });
});
test('API: wallet proof signs in, then quote, pay and join', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  let chain = [];
  const db0 = DB.open();
  const app = createApp({ db: db0, env: { APP_DOMAIN: 'example.test', ADMIN_TOKEN: 'secret-token', ...payEnv }, getPublicKey: async () => raw, rate: async () => 4, lookup: async () => chain });
  await new Promise((r) => app.listen(0, r));
  const verifyUser = () => db0.prepare('UPDATE users SET verifiedAt=1').run();
  const call = async (path, body, token) => { const r = await fetch('http://127.0.0.1:' + app.address().port + path, { method: body ? 'POST' : 'GET', headers: token ? { authorization: 'Bearer ' + token } : {}, body: body && JSON.stringify(body) }); return [r.status, await r.json()]; };
  assert.equal((await call('/api/join/quote', { slot: 1 }))[0], 401);
  assert.equal((await call('/api/admin/treasury'))[0], 401);
  const [, { payload }] = await call('/api/auth/challenge');
  const p = { address: wallet, domain: 'example.test', timestamp: Math.floor(Date.now() / 1000), payload };
  p.signature = crypto.sign(null, P.message(p), privateKey).toString('base64');
  assert.equal((await call('/api/auth/verify', { ...p, domain: 'evil.test' }))[0], 401);
  const [s, { token }] = await call('/api/auth/verify', p); assert.equal(s, 200);
  assert.equal((await call('/api/auth/verify', p))[0], 401);
  assert.equal((await call('/api/register', { slot: 1 }, token))[0], 404, 'no free registration');
  assert.equal((await call('/api/join/quote', { slot: 1 }, token))[0], 403, 'unverified wallets cannot pay');
  verifyUser();
  const [c, q] = await call('/api/join/quote', { slot: 1 }, token); assert.equal(c, 201); assert.equal(q.feeNano, '5000000000');
  chain = [{ hash: 'z', at: Date.now(), source: wallet, destination: treasury, nano: 5000000000n, comment: q.id }];
  const [, j] = await call('/api/join/confirm', { id: q.id }, token);
  assert.equal(j.status, 'joined'); assert.equal(j.entry.slotId, 'SLOT-001');
  assert.equal((await call('/api/state', null, token))[1].entries.length, 1);
  app.close();
});
const core = (() => { try { return require('../../tondev/node_modules/@ton/core'); } catch { return null; } })();
test('address and comment encoding match the official TON library', { skip: !core }, () => {
  const a = core.Address.parse(wallet);
  for (const s of [a.toString(), a.toString({ bounceable: false }), a.toString({ testOnly: true }), wallet]) assert.equal(TON.rawAddress(s), wallet);
  assert.equal(TON.rawAddress(a.toString().slice(0, -1) + 'x'), null);
  const cell = core.Cell.fromBase64(TON.commentPayload('AD-0123456789abcdef01234567')).beginParse();
  assert.equal(cell.loadUint(32), 0); assert.equal(cell.loadStringTail(), 'AD-0123456789abcdef01234567');
});

test('referrals: no self, duplicate, cycle or late codes; counted and commissioned only after a confirmed seat', () => {
  const Ref = require('../server/referrals'), F = require('../core/referral'), db = DB.open();
  S.init(db); Pt.init(db); Ref.init(db);
  const [a, b, c] = ['a', 'b', 'c'].map((w) => { Pt.upsertUser(db, w); return { w, ...Ref.identify(db, w) }; });
  assert.throws(() => Ref.attach(db, 'a', a.code), /own/);
  assert.throws(() => Ref.attach(db, 'a', 'R-NOPE1234'), /does not exist/);
  Ref.attach(db, 'b', a.code);
  assert.throws(() => Ref.attach(db, 'b', c.code), /already/);
  assert.throws(() => Ref.attach(db, 'a', b.code), /each other/);
  assert.equal(Ref.summary(db, 'a').dates.length, 0, 'signing up is not success');
  Ref.onPaidSeat(db, 'b', 'none', '1000000000');
  assert.equal(Ref.summary(db, 'a').commissions.length, 0, 'no rate, no commission');
  Ref.setConfig(db, { rule: 'joined', percent: 5 });
  const e = S.register(db, { wallet: 'b', slot: 1, verified: true });
  Ref.onPaidSeat(db, 'b', e.code, '2000000000'); Ref.onPaidSeat(db, 'b', e.code, '2000000000');
  const s = Ref.summary(db, 'a');
  assert.equal(s.dates.length, 1); assert.deepEqual(s.commissions.map((x) => [x.amountNano, x.status]), [['100000000', 'pending']]);
  S.register(db, { wallet: 'c', slot: 1, verified: true });
  assert.throws(() => Ref.attach(db, 'c', a.code), /before your first slot/);
  assert.deepEqual([F.level(0), F.level(9).id, F.level(10).id, F.level(1000).id], [null, 'bronze', 'silver', 'conqueror']);
  assert.throws(() => Ref.setConfig(db, { rule: 'joined', percent: 101 }));
  Ref.saveProfile(db, 'a', { username: 'alpha_1' });
  assert.throws(() => Ref.saveProfile(db, 'b', { username: 'ALPHA_1' }), /taken/);
  assert.throws(() => Ref.saveProfile(db, 'b', { avatar: 'data:text/html;base64,AA==' }));
});

test('automatic missions pay once, and only when the server can see the goal', async () => {
  const Ref = require('../server/referrals'), db = DB.open();
  S.init(db); Pt.init(db); Ref.init(db); Pt.upsertUser(db, 'w');
  await assert.rejects(Pt.submit(db, 'w', 'm-slot', ''), /not complete/);
  S.register(db, { wallet: 'w', slot: 1, verified: true });
  await Pt.submit(db, 'w', 'm-slot', '');
  await assert.rejects(Pt.submit(db, 'w', 'm-slot', ''), /already/);
  assert.equal(Pt.forUser(db, 'w').ledger.length, 1);
});

test('games: all 50 levels winnable, scores come from replay, points are small, once and capped', () => {
  const G = require('../server/games'), A = require('../core/arcade'), Ref = require('../server/referrals'), { play } = require('./bots'), db = DB.open();
  S.init(db); Pt.init(db); Ref.init(db); G.init(db); Pt.upsertUser(db, 'w'); Ref.identify(db, 'w');
  let paid = 0, capped = false, n = 0;
  const day = Date.parse('2026-12-31T10:00:00Z');
  for (const game in A.LEVELS) for (let l = 1; l <= A.LEVELS[game]; l++) {
    const opts = A.setup(game, 'level', l, day), r = play(game, opts);
    assert.ok(r.s.won, game + ' level ' + l + ' is winnable'); n++;
    const body = { game, mode: 'level', level: l, key: 'L' + l, log: r.log, score: 999999 };
    const out = G.submit(db, 'w', body, day);
    assert.equal(out.score, r.s.score, 'claimed score is ignored'); assert.ok(out.score <= 1000);
    paid += out.points; capped ||= out.capped;
    assert.throws(() => G.submit(db, 'w', body, day), /already/);
  }
  assert.equal(n, 50); assert.equal(paid, A.DAILY_CAP, 'daily cap holds'); assert.ok(capped);
  assert.throws(() => G.submit(db, 'w', { game: 'forge', mode: 'level', level: 1, key: 'L1', log: [['p', 0, 9, 9]] }), /not allowed/);
  assert.throws(() => G.submit(db, 'w', { game: 'sort', mode: 'daily', key: '2000-01-01', log: [] }), /ended/);
  assert.equal(Pt.forUser(db, 'w').ledger.length, 0, 'game points never enter the task-point ledger');
  assert.equal(G.state(db, 'w', day).points, A.DAILY_CAP);
});
