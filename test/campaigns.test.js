const test = require('node:test'), assert = require('node:assert/strict');
const H = require('./helpers'), Risk = require('../server/risk');

const CHECKS = ['website', 'socials', 'domain', 'consistency', 'links', 'impersonation', 'requirements'];
const draft = { name: 'Test Quest', project: 'Sample Project', category: 'Quest', summary: 'A test campaign used only by automated tests.', website: 'https://project.example', source: 'https://project.example/news', eligibility: 'Anyone', instructions: 'Do the step', reward: 'None, test only' };

test('warning signs: phishing wording and look-alike addresses', () => {
  const texts = (c) => Risk.assess({ ...draft, ...c }).map((r) => r.text).join(' | ');
  assert.equal(Risk.assess(draft).length, 0);
  assert.match(texts({ instructions: 'Enter your seed phrase to verify' }), /recovery phrase/);
  assert.match(texts({ instructions: 'Send 2 TON to receive 20' }), /send coins first/);
  assert.match(texts({ website: 'https://tonkeeper-airdrop.example' }), /looks like tonkeeper.com/);
  assert.match(texts({ website: 'http://192.168.0.1/x' }), /HTTPS.*bare IP/);
  assert.match(texts({ source: 'https://bit.ly/abc' }), /shortened/);
  assert.equal(Risk.assess({ ...draft, website: 'https://app.tonkeeper.com' }).length, 0);
});

test('campaign lifecycle, participation, reward tracking and permissions', async () => {
  const s = await H.server();
  try {
    const anon = s.client(), ann = await s.member('ann'), bob = await s.member('bob'), staff = await s.member('staff');
    const listed = async (q = '') => (await anon.call('GET /api/campaigns' + q)).body.items;
    const id = (await s.admin('POST /api/admin/campaignSave', draft)).body.id;
    assert.deepEqual(await listed(), []);
    assert.equal((await anon.call('GET /api/campaigns/detail?id=' + id)).status, 404);
    const move = (state, extra = {}) => s.admin('POST /api/admin/campaignState', { id, state, ...extra });
    assert.equal((await move('active')).status, 409, 'cannot skip review');
    assert.equal((await move('under_verification')).status, 200);
    assert.equal((await move('verified', { checks: CHECKS.slice(1) })).status, 400, 'every check is required');
    assert.equal((await move('verified', { checks: CHECKS })).status, 200);
    assert.equal((await listed())[0].state, 'verified');
    assert.equal((await ann.call('POST /api/campaigns/join', { id })).status, 409, 'not open until active');
    await move('active');
    assert.equal((await listed('?q=quest&category=Quest&state=active')).length, 1);
    assert.equal((await listed('?q=%25')).length, 0, 'search characters are literal');
    assert.equal((await ann.call('POST /api/campaigns/join', { id })).status, 201);
    assert.equal((await ann.call('POST /api/campaigns/join', { id })).status, 409);
    await bob.call('POST /api/campaigns/join', { id });
    await ann.call('POST /api/campaigns/submit', { id, proof: '@same_handle' });
    await bob.call('POST /api/campaigns/submit', { id, proof: '@same_handle' });
    assert.equal((await s.admin('GET /api/admin/alerts')).body.sameProof[0].accounts, 2);

    // staff roles: a verifier may review campaigns and nothing else
    assert.equal((await staff.call('GET /api/admin/campaigns')).status, 401);
    await s.admin('POST /api/admin/users', { id: staff.id, action: 'role', role: 'verifier' });
    await staff.call('POST /api/auth/login', { email: staff.email, password: 'a long test passphrase' });
    assert.equal((await staff.call('GET /api/admin/campaigns')).status, 200);
    assert.equal((await staff.call('GET /api/admin/users')).status, 403);
    assert.equal((await staff.call('POST /api/admin/users', { id: staff.id, action: 'role', role: 'admin' })).status, 403);

    const people = (await s.admin('GET /api/admin/participants?q=' + id)).body, row = people.find((p) => p.userId === ann.id);
    const act = (action, extra = {}) => s.admin('POST /api/admin/participation', { id: row.id, action, ...extra });
    assert.equal((await act('sent', { txHash: 'a'.repeat(64) })).status, 409, 'nothing to send yet');
    assert.equal((await act('approve')).status, 200);
    assert.equal((await act('allocate', { amount: '1 TEST' })).status, 200);
    assert.equal((await act('sent', { txHash: 'not a hash' })).status, 400);
    assert.equal((await act('sent', { txHash: 'a'.repeat(64) })).status, 200);
    const mine = (await ann.call('GET /api/campaigns/mine')).body[0];
    assert.deepEqual([mine.eligibility, mine.reward, mine.distribution, mine.txHash, mine.userId], ['eligible', 'approved', 'sent', 'a'.repeat(64), undefined]);
    assert.equal((await bob.call('GET /api/campaigns/mine')).body[0].txHash, null);

    // editing what was checked removes the verified mark
    assert.equal((await s.admin('POST /api/admin/campaignSave', { ...draft, id, website: 'https://other.example' })).body.reverify, true);
    assert.equal((await listed()).length, 0);
    const kept = (await ann.call('GET /api/campaigns/detail?id=' + id)).body.campaign;
    assert.deepEqual([kept.state, kept.verifiedAt], ['under_verification', null]);

    // high-risk wording needs an explanation
    const risky = (await s.admin('POST /api/admin/campaignSave', { ...draft, name: 'Risky', project: 'Other', instructions: 'Share your private key' })).body.id;
    await s.admin('POST /api/admin/campaignState', { id: risky, state: 'under_verification' });
    assert.equal((await s.admin('POST /api/admin/campaignState', { id: risky, state: 'verified', checks: CHECKS })).body.code, 'HIGH_RISK');
    assert.equal((await s.admin('POST /api/admin/campaignAI', { id: risky })).body.code, 'AI_OFF');
  } finally { await s.close(); }
});

test('AI second opinion sends campaign text only (stand-in service)', async () => {
  let sent;
  const aiFetch = async (url, o) => { sent = o.body; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ concerns: ['c'], checks: ['d'], summary: 'e' }) } }] }) }; };
  const s = await H.server({ aiFetch }, { OPENAI_API_KEY: 'test', AI_TEXT_MODEL: 'test-model' });
  try {
    const id = (await s.admin('POST /api/admin/campaignSave', { ...draft, rewardPool: 'internal-budget' })).body.id;
    assert.deepEqual((await s.admin('POST /api/admin/campaignAI', { id })).body.concerns, ['c']);
    assert.ok(!sent.includes('internal-budget'));
  } finally { await s.close(); }
});

test('support requests, data export and account deletion', async () => {
  const s = await H.server();
  try {
    const ann = await s.member('ann'), bob = await s.member('bob');
    const t = (await ann.call('POST /api/support', { subject: 'Help', body: 'Question' })).body.id;
    assert.equal((await bob.call('POST /api/support/reply', { id: t, body: 'x' })).status, 404, 'another member cannot write in it');
    assert.deepEqual((await bob.call('GET /api/support')).body, []);
    await s.admin('POST /api/admin/tickets', { id: t, body: 'Answer' });
    assert.equal((await ann.call('GET /api/support')).body[0].messages[1].body, 'Answer');
    const data = (await ann.call('GET /api/account/export')).body;
    assert.equal(data.account.email, ann.email);
    assert.ok(!JSON.stringify(data).includes('scrypt$'));
    assert.equal((await ann.call('POST /api/account/delete', { password: 'wrong' })).status, 401);
    assert.equal((await ann.call('POST /api/account/delete', { password: 'a long test passphrase' })).status, 200);
    assert.equal((await ann.call('GET /api/state')).body.account, null);
    const gone = await s.db.one('SELECT email,passHash,status,signupIp FROM users WHERE id=?', ann.id);
    assert.deepEqual(gone, { email: null, passHash: null, status: 'deleted', signupIp: null });
    const stored = await s.db.one('SELECT signupIp FROM users WHERE id=?', bob.id);
    assert.ok(!/\d+\.\d+\.\d+\.\d+|::/.test(stored.signupIp), 'no raw network address is stored');
  } finally { await s.close(); }
});
