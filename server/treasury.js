// Records only. Nothing here buys, collects or sends coins: transfers are made by an authorised person,
// outside this program, and their transaction hashes are recorded after on-chain confirmation.
const E = require('../core/engine');
const { fail: failWith } = require('./db');
const { audit } = require('./notify');
const fail = (m) => failWith('TREASURY', m);
const sum = (rows) => rows.reduce((a, r) => a + BigInt(r.units), 0n);
// Quantities are whole base units (integers as strings), so no rounding error is possible.
const amount = (v) => (/^[1-9]\d*$/.test(String(v)) ? BigInt(v) : fail('Quantity must be a positive whole number of base units.'));
async function recordPurchase(db, actor, { asset, units, txHash }) {
  if (!E.ASSETS.includes(asset)) fail('Unsupported asset.');
  if (!txHash) fail('A verified transaction hash is required.');
  amount(units);
  await db.tx(async (t) => {
    if (await t.one('SELECT 1 FROM purchases WHERE txHash=?', txHash)) fail('That transaction is already recorded.');
    await t.run('INSERT INTO purchases(asset,units,txHash,verifiedBy,at) VALUES(?,?,?,?,?)', asset, String(units), txHash, actor, Date.now());
    await audit(t, actor, 'purchase', { asset, units, txHash });
  }, 'treasury');
}
async function balances(db) {
  const out = [];
  for (const asset of E.ASSETS) {
    const purchased = sum(await db.all('SELECT units FROM purchases WHERE asset=?', asset));
    const reserved = sum(await db.all("SELECT total AS units FROM allocations WHERE asset=? AND status<>'cancelled'", asset));
    const distributed = sum(await db.all("SELECT d.units FROM distributions d JOIN allocations a ON a.id=d.allocation WHERE a.asset=? AND d.status='confirmed'", asset));
    out.push({ asset, purchased: String(purchased), allocated: String(reserved), unallocated: String(purchased - reserved), distributed: String(distributed), remaining: String(purchased - distributed) });
  }
  return out;
}
// Equal share for every entry in a closed slot. The promised amount is reserved in full or not at all.
const allocate = (db, actor, { slot, asset, perEntry }) => db.tx(async (t) => {
  const s = await t.one('SELECT * FROM slots WHERE number=?', slot);
  if (!s || s.status !== 'full') fail('Only a closed slot can be allocated.');
  const n = BigInt((await t.one('SELECT COUNT(*) AS n FROM entries WHERE slot=?', slot)).n);
  if (!n) fail('The slot has no entries.');
  const total = amount(perEntry) * n;
  const free = BigInt((await balances(t)).find((b) => b.asset === asset)?.unallocated ?? fail('Unsupported asset.'));
  if (total > free) fail('Not enough purchased ' + asset + ' to pay every entry.');
  if (await t.one('SELECT 1 FROM allocations WHERE slot=? AND asset=?', slot, asset)) fail('This slot already has an allocation for ' + asset + '.');
  const { id } = await t.one("INSERT INTO allocations(slot,asset,perEntry,total,status,at) VALUES(?,?,?,?,'proposed',?) RETURNING id", slot, asset, String(perEntry), String(total), Date.now());
  await audit(t, actor, 'allocate', { slot, asset, perEntry: String(perEntry), total: String(total) });
  return Number(id);
}, 'treasury');
const approve = (db, actor, id) => db.tx(async (t) => {
  if (!(await t.run("UPDATE allocations SET status='approved', approvedBy=? WHERE id=? AND status='proposed'", actor, id))) fail('Nothing to approve.');
  await audit(t, actor, 'approve', { id });
}, 'treasury');
const recordDistribution = (db, actor, { allocation, code, status, txHash, error }) => db.tx(async (t) => {
  const a = (await t.one("SELECT * FROM allocations WHERE id=? AND status='approved'", allocation)) || fail('Allocation is not approved.');
  if (!(await t.one('SELECT 1 FROM entries WHERE code=? AND slot=?', code, a.slot))) fail('That entry is not in this slot.');
  if (!['confirmed', 'failed'].includes(status)) fail('Status must be confirmed or failed.');
  if (status === 'confirmed' && !txHash) fail('A confirmed transfer needs its transaction hash.');
  if (status === 'confirmed' && (await t.one("SELECT 1 FROM distributions WHERE allocation=? AND code=? AND status='confirmed'", allocation, code))) fail('This entry has already been paid.');
  await t.run('INSERT INTO distributions(allocation,code,units,status,txHash,error,at) VALUES(?,?,?,?,?,?,?)', allocation, code, a.perEntry, status, txHash || null, error || null, Date.now());
  await audit(t, actor, 'distribution', { allocation, code, status, txHash, error });
}, 'treasury');
module.exports = { recordPurchase, balances, allocate, approve, recordDistribution };
