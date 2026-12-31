// Rules of the slot, treasury, payment, referral, task and game services, against PostgreSQL.
const test = require('node:test'), assert = require('node:assert'), crypto = require('node:crypto');
const E = require('../core/engine'), F = require('../core/referral'), A = require('../core/arcade'), R = require('../core/tasks');
const S = require('../server/slots'), T = require('../server/treasury'), P = require('../server/points'), Ref = require('../server/referrals'), G = require('../server/games');
const Pay = require('../server/pay'), TON = require('../server/ton'), Settings = require('../server/settings'), DB = require('../server/db');
const { database } = require('./helpers');
const { play } = require('./bots');
let n = 0; const make = () => E.codeFrom(crypto.randomBytes(16));
const reg = (st, wallet, slot) => E.register(st, { wallet, slot, verified: true, now: Date.UTC(2026, 11, 31), makeCode: make });
const withDb = (fn) => async () => { const d = await database(); try { await fn(d.db); } finally { await d.drop(); } };
const addUser = async (db, id, extra = {}) => { const now = Date.now(); await db.run('INSERT INTO users(id,email,createdAt,seenAt,uid,code,signupIp) VALUES(?,?,?,?,?,?,?)', id, id + '@x.test', now, now, 'U-' + id, extra.code || 'R-' + id.toUpperCase().padEnd(8, 'X').slice(0, 8), extra.ip || null); };
const wallet = '0:' + 'ab'.repeat(32), treasury = '0:' + 'cd'.repeat(32);
const seat = (db, id, slot, w = 'w-' + id) => S.register(db, { userId: id, wallet: w, slot, verified: true });

test('column names keep their capitals and text in quotes is left alone', () => {
  assert.equal(DB.prepare("SELECT userId FROM a WHERE b='userId ?' AND createdAt>?"), "SELECT \"userId\" FROM a WHERE b='userId ?' AND \"createdAt\">$1");
});
test('every table has row level security, so a hosted database API cannot read them', withDb(async (db) => {
  const open = await db.all("SELECT relname FROM pg_class WHERE relkind='r' AND relnamespace=current_schema()::regnamespace AND NOT relrowsecurity");
  assert.deepEqual(open, []);
}));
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
test('campaign week and booking code format', () => {
  assert.equal(E.campaignId(Date.UTC(2026, 11, 31)), 'CAMPAIGN-2026-W53');
  assert.equal(E.campaignId(Date.UTC(2027, 0, 4)), 'CAMPAIGN-2027-W01');
  assert.match(make(), /^REAL-AIRDROP-INTELLIGENCE(-[A-HJ-NP-Z2-9]{4}){4}$/);
});
test('slots: advance on full, one seat per wallet and per account, concurrent joins never oversell', withDb(async (db) => {
  await S.init(db, 0, 2);
  await seat(db, 'a', 1);
  await assert.rejects(seat(db, 'a', 1), { code: 'DUPLICATE' });
  await assert.rejects(seat(db, 'a', 1, 'another-wallet'), { code: 'DUPLICATE' });
  await assert.rejects(seat(db, 'b', 1, 'w-a'), { code: 'DUPLICATE' });
  const r = await Promise.allSettled(['b', 'c', 'd', 'e'].map((id) => seat(db, id, 1)));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
  const list = await S.list(db);
  assert.equal(list.visible.length, 10); assert.equal(list.history.length, 1); assert.equal(list.history[0].filled, 2);
}));
test('treasury: cannot promise more than was bought, needs approval, never pays twice', withDb(async (db) => {
  await S.init(db, 0, 2);
  const a = await seat(db, 'a', 1); await seat(db, 'b', 1);
  await T.recordPurchase(db, 'ops', { asset: 'GRAM', units: '100', txHash: 'buy1' });
  await assert.rejects(T.allocate(db, 'ops', { slot: 1, asset: 'GRAM', perEntry: '51' }), /Not enough/);
  const id = await T.allocate(db, 'ops', { slot: 1, asset: 'GRAM', perEntry: '50' });
  await assert.rejects(T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'confirmed', txHash: 't1' }), /not approved/);
  await T.approve(db, 'boss', id);
  await T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'failed', error: 'timeout' });
  await T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'confirmed', txHash: 't1' });
  await assert.rejects(T.recordDistribution(db, 'ops', { allocation: id, code: a.code, status: 'confirmed', txHash: 't2' }), /already/);
  assert.deepEqual((await T.balances(db))[0], { asset: 'GRAM', purchased: '100', allocated: '100', unallocated: '0', distributed: '50', remaining: '50' });
}));
test('payment: no seat before the chain shows it, fakes rejected, one payment one seat', withDb(async (db) => {
  await S.init(db, 0, 1); let chain = [];
  const pay = Pay.create({ db, env: { PAYMENTS_ENABLED: 'true', TREASURY_ADDRESS: treasury }, rate: async () => 0.5, lookup: async () => chain });
  const me = { id: 'me', wallet };
  const q = await pay.quote(me, 3);
  assert.equal(q.feeNano, '5000000000');
  assert.equal((await pay.quote(me, 3)).id, q.id);
  await assert.rejects(pay.quote({ id: 'you', wallet: '0:' + 'ee'.repeat(32) }, 3), { code: 'HELD' });
  assert.equal((await pay.confirm('me', q.id)).status, 'waiting');
  await assert.rejects(pay.confirm('you', q.id), { code: 'NO_QUOTE' });
  const good = { hash: 'h1', at: Date.now(), source: wallet, destination: treasury, nano: 5000000000n, comment: q.id };
  for (const bad of [{ nano: 4999999999n }, { source: treasury }, { destination: wallet }, { comment: 'AD-other' }, { at: 1 }]) { chain = [{ ...good, ...bad }]; assert.equal((await pay.confirm('me', q.id)).status, 'waiting'); }
  assert.equal((await S.mine(db, 'me')).length, 0);
  chain = [good];
  const [one, two] = await Promise.all([pay.confirm('me', q.id), pay.confirm('me', q.id)]);
  assert.ok([one.status, two.status].includes('joined'));
  assert.equal((await pay.confirm('me', q.id)).status, 'joined'); assert.equal((await S.mine(db, 'me')).length, 1);
  await assert.rejects(pay.quote(me, 3), { code: 'FULL' });
  const q2 = await pay.quote(me, 4); chain = [{ ...good, comment: q2.id }];
  await pay.confirm('me', q2.id); assert.equal((await S.mine(db, 'me')).length, 1, 'a used transaction cannot buy a second seat');
}));
test('payments are off unless configured, and mainnet also needs approval', async () => {
  const off = (env) => Pay.create({ db: null, env, rate: async () => 2, lookup: async () => [] });
  assert.equal(off({}).enabled, false);
  assert.equal(off({ PAYMENTS_ENABLED: 'true', TREASURY_ADDRESS: treasury, TON_NETWORK: 'mainnet' }).enabled, false);
  assert.equal(off({ PAYMENTS_ENABLED: 'true', TREASURY_ADDRESS: treasury }).network, 'testnet');
  assert.equal(Pay.FEE, 5000000000n);
  await assert.rejects(off({}).quote({ id: 'a', wallet }, 1), { code: 'PAYMENTS_OFF' });
});
test('rewards follow the four tiers and cannot be configured outside them', withDb(async (db) => {
  await P.init(db);
  assert.equal((await P.tasks(db)).length, R.DEFAULTS.length);
  for (const t of await P.tasks(db)) { const [lo, hi] = R.TIERS[t.tier]; assert.ok(t.points >= lo && t.points <= hi, t.id); }
  const t = { id: 'n', title: 'N', group: 'special', tier: 'small', verify: 'review', points: 6, active: true };
  await assert.rejects(P.saveTask(db, t), /2 to 5/);
  await P.saveTask(db, { ...t, points: 5 });
  await Settings.set(db, 'rewardTiers', { ...R.TIERS, small: [1, 3] });
  await assert.rejects(P.saveTask(db, { ...t, points: 5 }), /1 to 3/);
  await assert.rejects(Settings.set(db, 'rewardTiers', { small: [5, 1] }), /not allowed/);
}));
test('points: check-in once a day, review before award, no duplicate or shared proof, daily cap', withDb(async (db) => {
  await P.init(db); for (const id of ['a', 'b']) await addUser(db, id);
  const now = Date.UTC(2026, 11, 31, 12);
  const race = await Promise.allSettled([1, 2, 3, 4].map(() => P.submit(db, 'a', 'checkin', '', { now })));
  assert.equal(race.filter((x) => x.status === 'fulfilled').length, 1);
  await P.submit(db, 'a', 'checkin', '', { now: now + 864e5 });
  await assert.rejects(P.submit(db, 'a', 'x', '', { now }), { code: 'NO_PROOF' });
  assert.equal((await P.submit(db, 'a', 'x', '@ayesha', { now })).status, 'pending');
  await assert.rejects(P.submit(db, 'b', 'x', '@AYESHA', { now }), { code: 'PROOF_USED' });
  assert.equal((await P.forUser(db, 'a')).ledger.length, 2);
  const [{ id }] = await db.all("SELECT id FROM completions WHERE status='pending'");
  await P.review(db, 'admin', id, true);
  await assert.rejects(P.review(db, 'admin', id, true), { code: 'NOT_PENDING' });
  assert.equal((await P.forUser(db, 'a')).ledger.reduce((s, l) => s + l.points, 0), 7);
  await assert.rejects(P.submit(db, 'a', 'promo', 'xyz', { now }), { code: 'NOT_LIVE' });
  await Settings.set(db, 'dailyTaskCap', 1);
  await assert.rejects(P.submit(db, 'b', 'checkin', '', { now }), { code: 'DAILY_CAP' });
}));
test('automatic missions pay once, and only when the server can see the goal', withDb(async (db) => {
  await S.init(db); await P.init(db); await addUser(db, 'w');
  await assert.rejects(P.submit(db, 'w', 'm-slot', ''), /not complete/);
  await seat(db, 'w', 1);
  assert.equal((await P.submit(db, 'w', 'm-slot', '')).points, 15);
  await assert.rejects(P.submit(db, 'w', 'm-slot', ''), /already/);
  assert.equal((await P.forUser(db, 'w')).ledger.length, 1);
}));
test('referrals: no self, duplicate, cycle, same-network or late codes; counted only after a confirmed seat', withDb(async (db) => {
  await S.init(db);
  await addUser(db, 'a', { ip: '1.1.1.1' }); await addUser(db, 'b', { ip: '2.2.2.2' }); await addUser(db, 'c', { ip: '3.3.3.3' }); await addUser(db, 'd', { ip: '1.1.1.1' });
  const code = async (id) => (await db.one('SELECT code FROM users WHERE id=?', id)).code;
  await assert.rejects(Ref.attach(db, 'a', await code('a')), /own/);
  await assert.rejects(Ref.attach(db, 'a', 'R-NOPE1234'), /does not exist/);
  await assert.rejects(Ref.attach(db, 'd', await code('a')), { code: 'SAME_NETWORK' });
  await Ref.attach(db, 'b', await code('a'));
  await assert.rejects(Ref.attach(db, 'b', await code('c')), /already/);
  await assert.rejects(Ref.attach(db, 'a', await code('b')), /each other/);
  assert.equal((await Ref.summary(db, 'a')).dates.length, 0, 'signing up is not success');
  await Ref.onPaidSeat(db, 'b', 'none', '1000000000');
  assert.equal((await Ref.summary(db, 'a')).commissions.length, 0, 'no rate, no commission');
  await Ref.setConfig(db, { rule: 'joined', percent: 5 });
  const e = await seat(db, 'b', 1);
  await Ref.onPaidSeat(db, 'b', e.code, '2000000000'); await Ref.onPaidSeat(db, 'b', e.code, '2000000000');
  const s = await Ref.summary(db, 'a');
  assert.equal(s.dates.length, 1); assert.deepEqual(s.commissions.map((x) => [x.amountNano, x.status]), [['100000000', 'pending']]);
  await seat(db, 'c', 1);
  await assert.rejects(Ref.attach(db, 'c', await code('a')), /before your first slot/);
  assert.deepEqual([F.level(0), F.level(9).id, F.level(10).id, F.level(1000).id], [null, 'bronze', 'silver', 'conqueror']);
  await assert.rejects(Ref.setConfig(db, { rule: 'joined', percent: 101 }));
  await Ref.saveProfile(db, 'a', { username: 'alpha_1' });
  await assert.rejects(Ref.saveProfile(db, 'b', { username: 'ALPHA_1' }), /taken/);
  await assert.rejects(Ref.saveProfile(db, 'b', { avatar: 'data:text/html;base64,AA==' }));
}));
test('arcade: all 50 levels winnable, scores come from replay, points are small, once and capped', withDb(async (db) => {
  await P.init(db); await addUser(db, 'w');
  let paid = 0, capped = false, count = 0;
  const day = Date.parse('2026-12-31T10:00:00Z');
  for (const game in A.LEVELS) for (let l = 1; l <= A.LEVELS[game]; l++) {
    const opts = A.setup(game, 'level', l, day), r = play(game, opts);
    assert.ok(r.s.won, game + ' level ' + l + ' is winnable'); count++;
    const body = { game, mode: 'level', level: l, key: 'L' + l, log: r.log, score: 999999 };
    const out = await G.submit(db, 'w', body, day);
    assert.equal(out.score, r.s.score, 'claimed score is ignored'); assert.ok(out.score <= 1000);
    paid += out.points; capped ||= out.capped;
    if (l === 1) await assert.rejects(G.submit(db, 'w', body, day), /already/);
  }
  assert.equal(count, 50); assert.equal(paid, 25, 'daily cap holds'); assert.ok(capped);
  await assert.rejects(G.submit(db, 'w', { game: 'forge', mode: 'level', level: 1, key: 'L1', log: [['p', 0, 9, 9]] }), /not allowed/);
  await assert.rejects(G.submit(db, 'w', { game: 'sort', mode: 'daily', key: '2000-01-01', log: [] }), /ended/);
  assert.equal((await P.forUser(db, 'w')).ledger.length, 0, 'game points never enter the task-point ledger');
  assert.equal((await G.state(db, 'w', day)).points, 25);
}));
test('address and comment encoding match the official TON library', () => {
  const core = require('@ton/core');
  const a = core.Address.parse(wallet);
  for (const s of [a.toString(), a.toString({ bounceable: false }), a.toString({ testOnly: true }), wallet]) assert.equal(TON.rawAddress(s), wallet);
  assert.equal(TON.rawAddress(a.toString().slice(0, -1) + 'x'), null);
  const cell = core.Cell.fromBase64(TON.commentPayload('AD-0123456789abcdef01234567')).beginParse();
  assert.equal(cell.loadUint(32), 0); assert.equal(cell.loadStringTail(), 'AD-0123456789abcdef01234567');
});
