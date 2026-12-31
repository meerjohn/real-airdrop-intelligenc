// Campaigns, verification records, participation and reward tracking.
const { fail } = require('./db');
const { notify } = require('./notify');
const Risk = require('./risk');

const STATES = ['pending_review', 'under_verification', 'verified', 'rejected', 'active', 'completed', 'suspended'];
const NEXT = { pending_review: ['under_verification', 'rejected'], under_verification: ['verified', 'rejected'], verified: ['active', 'suspended', 'rejected'],
  active: ['completed', 'suspended'], suspended: ['under_verification', 'rejected'], rejected: ['under_verification'], completed: [] };
const PUBLIC = ['verified', 'active', 'completed'];
const CATEGORIES = ['Airdrop', 'Testnet', 'Quest', 'NFT', 'Community', 'Other'];
const CHECKS = ['website', 'socials', 'domain', 'consistency', 'links', 'impersonation', 'requirements'];
const FIELDS = { name: 100, project: 100, ecosystem: 40, category: 20, summary: 2000, eligibility: 1500, instructions: 2000, reward: 500, website: 300, source: 300, rewardPool: 200 };
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, max);

function create({ db, env, fetcher }) {
  const ai = Risk.ai({ env, fetcher });
  const row = async (id, t = db) => (await t.one('SELECT * FROM campaigns WHERE id=?', Number(id) || 0)) || fail('NOT_FOUND', 'No such campaign.', 404);
  const others = (id) => db.all("SELECT id,name,project,website FROM campaigns WHERE id<>? AND state<>'rejected'", id);
  const shape = (c) => ({ id: c.id, name: c.name, project: c.project, ecosystem: c.ecosystem, category: c.category, summary: c.summary, eligibility: c.eligibility, instructions: c.instructions,
    reward: c.reward, website: c.website, source: c.source, startsAt: c.startsAt, endsAt: c.endsAt, state: c.state, verifiedAt: c.verifiedAt, demo: !!c.demo, risks: JSON.parse(c.risks), reviewNote: c.publicNote,
    open: c.state === 'active' && (!c.startsAt || c.startsAt <= Date.now()) && (!c.endsAt || c.endsAt > Date.now()) });

  // ---------- members ----------
  async function list({ q, category, ecosystem, state } = {}) {
    const where = [`state IN (${PUBLIC.map((s) => `'${s}'`).join(',')})`], args = [];
    if (PUBLIC.includes(state)) { where.push('state=?'); args.push(state); }
    if (category) { where.push('category=?'); args.push(String(category)); }
    if (ecosystem) { where.push('ecosystem=?'); args.push(String(ecosystem)); }
    if (q) { where.push("(lower(name) LIKE ? OR lower(project) LIKE ? OR lower(summary) LIKE ?)"); args.push(...Array(3).fill('%' + text(q, 60).toLowerCase().replace(/[\\%_]/g, '\\$&') + '%')); }
    const rows = await db.all(`SELECT * FROM campaigns WHERE ${where.join(' AND ')} ORDER BY (state='active') DESC, updatedAt DESC LIMIT 100`, ...args);
    const eco = await db.all(`SELECT DISTINCT ecosystem FROM campaigns WHERE ${where[0]} ORDER BY ecosystem`);
    return { items: rows.map(shape), categories: CATEGORIES, ecosystems: eco.map((e) => e.ecosystem) };
  }
  async function detail(id, user) {
    const c = await row(id);
    const mine = user ? await db.one('SELECT * FROM participations WHERE campaign=? AND userId=?', c.id, user.id) : null;
    // Someone who took part keeps seeing a campaign that was later suspended or rejected, with that status.
    if (!PUBLIC.includes(c.state) && !mine) fail('NOT_FOUND', 'No such campaign.', 404);
    return { campaign: shape(c), mine: mine ? { ...mine, userId: undefined } : null };
  }
  const mine = async (userId) => (await db.all('SELECT p.*, c.name, c.project, c.state AS campaignState FROM participations p JOIN campaigns c ON c.id=p.campaign WHERE p.userId=? ORDER BY p.updatedAt DESC', userId)).map((p) => ({ ...p, userId: undefined }));
  async function join(user, id) {
    const c = shape(await row(id));
    if (!c.open) fail('CLOSED', 'This campaign is not open for participation.');
    const now = Date.now();
    const added = await db.run('INSERT INTO participations(campaign,userId,wallet,joinedAt,updatedAt) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING', c.id, user.id, user.wallet, now, now);
    if (!added) fail('ALREADY', 'You have already joined, or this wallet is already taking part.');
    return { joined: true };
  }
  async function submit(user, id, proof) {
    const c = shape(await row(id));
    if (!c.open) fail('CLOSED', 'This campaign is not open for participation.');
    const value = text(proof, 500);
    if (value.length < 3) fail('NO_PROOF', 'Describe or link what you completed.', 400);
    const n = await db.run("UPDATE participations SET proof=?, verification='submitted', wallet=COALESCE(wallet,?), updatedAt=? WHERE campaign=? AND userId=? AND verification IN ('not_submitted','submitted','rejected')", value, user.wallet, Date.now(), c.id, user.id).catch((e) => { if (e.code === '23505') fail('WALLET_USED', 'This wallet is already taking part under another account.'); throw e; });
    if (!n) fail('ALREADY', 'Join the campaign first, or your work is already approved.');
    return { submitted: true };
  }

  // ---------- reviewers ----------
  async function all() {
    const rows = await db.all('SELECT c.*, (SELECT COUNT(*) FROM participations p WHERE p.campaign=c.id) AS participants FROM campaigns c ORDER BY c.updatedAt DESC LIMIT 200');
    const records = await db.all('SELECT * FROM verifications ORDER BY id DESC LIMIT 500');
    return { states: STATES, next: NEXT, categories: CATEGORIES, checks: CHECKS, aiReady: ai.ready, items: rows.map((c) => ({ ...shape(c), rewardPool: c.rewardPool, note: c.publicNote, participants: c.participants, ai: c.aiReview ? JSON.parse(c.aiReview) : null,
      records: records.filter((r) => r.campaign === c.id).map((r) => ({ ...r, checks: JSON.parse(r.checks) })) })) };
  }
  async function save(actor, b) {
    const v = Object.fromEntries(Object.entries(FIELDS).map(([k, max]) => [k, text(b[k], max)]));
    for (const k of ['name', 'project', 'summary']) if (!v[k]) fail('MISSING', 'Give the campaign a name, a project and a description.', 400);
    if (!CATEGORIES.includes(v.category)) v.category = 'Other';
    v.ecosystem ||= 'TON';
    for (const k of ['website', 'source']) if (v[k] && !/^https?:\/\//i.test(v[k])) fail('BAD_LINK', 'Web addresses must start with https://', 400);
    const date = (s) => { if (!s) return null; const t = typeof s === 'number' ? s : Date.parse(s); if (!Number.isFinite(t)) fail('BAD_DATE', 'Enter dates as YYYY-MM-DD.', 400); return t; };
    v.startsAt = date(b.startsAt); v.endsAt = date(b.endsAt);
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) fail('BAD_DATE', 'The end date must be after the start date.', 400);
    const risks = JSON.stringify(Risk.assess(v, await others(Number(b.id) || 0))), now = Date.now(), keys = Object.keys(v);
    if (!b.id) {
      const r = await db.one(`INSERT INTO campaigns(${keys.join(',')},risks,demo,createdBy,createdAt,updatedAt) VALUES(${keys.map(() => '?').join(',')},?,?,?,?,?) RETURNING id`, ...keys.map((k) => v[k]), risks, b.demo ? 1 : 0, actor, now, now);
      return { id: r.id };
    }
    const old = await row(b.id);
    if (old.state === 'completed') fail('CLOSED', 'A completed campaign is a record and cannot be edited.');
    // Anything a reviewer checked has changed: the campaign must be checked again before it is shown as verified.
    const changed = keys.some((k) => k !== 'rewardPool' && String(old[k] ?? '') !== String(v[k] ?? ''));
    const reset = changed && ['verified', 'active'].includes(old.state);
    await db.run(`UPDATE campaigns SET ${keys.map((k) => k + '=?').join(',')}, risks=?, demo=?, updatedAt=?${changed ? ', aiReview=NULL' : ''}${reset ? ", state='under_verification', verifiedAt=NULL" : ''} WHERE id=?`, ...keys.map((k) => v[k]), risks, b.demo ? 1 : 0, now, old.id);
    return { id: old.id, reverify: reset };
  }
  async function move(actor, b) {
    const checks = CHECKS.filter((k) => b.checks?.includes?.(k)), note = text(b.note, 600);
    await db.tx(async (t) => {
      const c = await row(b.id, t);
      if (!NEXT[c.state].includes(b.state)) fail('BAD_STATE', `A campaign cannot go from ${c.state} to ${b.state}.`);
      const risks = Risk.assess(c, await others(c.id));
      if (b.state === 'verified') {
        if (checks.length < CHECKS.length) fail('CHECKS', 'Complete every review check before marking a campaign verified.', 400);
        if (risks.some((r) => r.level === 'high') && note.length < 15) fail('HIGH_RISK', 'This campaign has high-risk warnings. Explain in the note why it is still acceptable.', 400);
      }
      if (['rejected', 'suspended'].includes(b.state) && !note) fail('NOTE', 'Give a reason.', 400);
      const now = Date.now();
      const verifiedAt = b.state === 'verified' ? now : ['active', 'completed'].includes(b.state) ? c.verifiedAt : null;
      await t.run('UPDATE campaigns SET state=?, verifiedAt=?, publicNote=?, risks=?, updatedAt=? WHERE id=?', b.state, verifiedAt, ['rejected', 'suspended'].includes(b.state) ? note : '', JSON.stringify(risks), now, c.id);
      await t.run('INSERT INTO verifications(campaign,reviewer,decision,checks,note,at) VALUES(?,?,?,?,?,?)', c.id, actor, b.state, JSON.stringify(checks), note, now);
      if (['suspended', 'rejected', 'completed'].includes(b.state)) for (const p of await t.all('SELECT userId FROM participations WHERE campaign=?', c.id)) await notify(t, p.userId, 'campaign', `“${c.name}” is now ${b.state}.`, { ref: 'campaign:' + c.id });
    }, 'campaign:' + Number(b.id));
    return { state: b.state };
  }
  async function aiReview(actor, b) {
    if (!ai.ready) fail('AI_OFF', 'AI review needs OPENAI_API_KEY and AI_TEXT_MODEL.', 503);
    const c = await row(b.id), result = { ...(await ai.review(c)), at: Date.now() };
    await db.run('UPDATE campaigns SET aiReview=? WHERE id=?', JSON.stringify(result), c.id);
    return result;
  }
  const participants = (id) => db.all("SELECT p.*, COALESCE(NULLIF(u.username,''),u.uid) AS name, u.email FROM participations p JOIN users u ON u.id=p.userId WHERE p.campaign=? ORDER BY p.id LIMIT 500", Number(id) || 0);
  // Records decisions only. The platform sends no coins; a reference is what the organiser reports.
  async function decide(actor, b) {
    const p = (await db.one('SELECT p.*, c.name FROM participations p JOIN campaigns c ON c.id=p.campaign WHERE p.id=?', Number(b.id) || 0)) || fail('NOT_FOUND', 'No such record.', 404);
    const set = (sql, ...a) => db.run(`UPDATE participations SET ${sql}, updatedAt=? WHERE id=?`, ...a, Date.now(), p.id);
    let message;
    if (b.action === 'approve') { if (p.verification !== 'submitted') fail('BAD_STATE', 'There is no submission waiting.'); await set("verification='approved', eligibility='eligible', reward='pending'"); message = 'Your work was approved. You are eligible; the reward is pending.'; }
    else if (b.action === 'reject') { if (p.distribution === 'sent') fail('BAD_STATE', 'A distribution is already recorded.'); await set("verification='rejected', eligibility='not_eligible', reward='none', note=?", text(b.note, 300)); message = 'Your submission was not accepted.'; }
    else if (b.action === 'allocate') { if (p.eligibility !== 'eligible') fail('BAD_STATE', 'Only eligible members can be allocated a reward.'); const amount = text(b.amount, 80); if (!amount) fail('MISSING', 'State the reward.', 400); await set("reward='approved', amount=?", amount); message = `A reward of ${amount} was approved. It has not been sent yet.`; }
    else if (b.action === 'sent') { if (p.reward !== 'approved') fail('BAD_STATE', 'Approve the reward first.'); const tx = text(b.txHash, 100); if (!/^([0-9a-fA-F]{64}|[A-Za-z0-9+/_-]{43}=?)$/.test(tx)) fail('BAD_TX', 'Enter the blockchain transaction hash.', 400); if (p.distribution === 'sent') fail('BAD_STATE', 'Already recorded.'); await set("distribution='sent', txHash=?", tx); message = 'The organiser recorded your reward as sent. Check the transaction reference.'; }
    else fail('BAD_ACTION', 'Unknown action.', 400);
    await notify(db, p.userId, 'campaign', `${p.name}: ${message}`, { ref: 'campaign:' + p.campaign });
  }
  return { list, detail, mine, join, submit, all, save, move, aiReview, participants, decide };
}
module.exports = { create, STATES, NEXT, CHECKS, CATEGORIES };
