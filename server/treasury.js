// Records only. Nothing here buys, collects or sends coins: transfers are made by an authorised person,
// outside this program, and their transaction hashes are recorded after on-chain confirmation.
const E = require('../core/engine');
const { tx } = require('./db');
const fail = (m) => { const e = new Error(m); e.code = 'TREASURY'; throw e; };
const log = (db, actor, action, detail) => db.prepare('INSERT INTO audit(at,actor,action,detail) VALUES(?,?,?,?)').run(Date.now(), actor, action, JSON.stringify(detail));
const sum = (rows) => rows.reduce((a, r) => a + BigInt(r.units), 0n);
// Quantities are whole base units (integers as strings), so no rounding error is possible.
const amount = (v) => (/^[1-9]\d*$/.test(String(v)) ? BigInt(v) : fail('Quantity must be a positive whole number of base units.'));
function recordPurchase(db, actor, { asset, units, txHash }) {
  if (!E.ASSETS.includes(asset)) fail('Unsupported asset.');
  if (!txHash) fail('A verified transaction hash is required.');
  amount(units);
  tx(db, () => { db.prepare('INSERT INTO purchases(asset,units,txHash,verifiedBy,at) VALUES(?,?,?,?,?)').run(asset, String(units), txHash, actor, Date.now()); log(db, actor, 'purchase', { asset, units, txHash }); });
}
function balances(db) {
  return E.ASSETS.map((asset) => {
    const purchased = sum(db.prepare('SELECT units FROM purchases WHERE asset=?').all(asset));
    const reserved = db.prepare("SELECT total units FROM allocations WHERE asset=? AND status!='cancelled'").all(asset);
    const distributed = sum(db.prepare("SELECT d.units FROM distributions d JOIN allocations a ON a.id=d.allocation WHERE a.asset=? AND d.status='confirmed'").all(asset));
    return { asset, purchased: String(purchased), allocated: String(sum(reserved)), unallocated: String(purchased - sum(reserved)), distributed: String(distributed), remaining: String(purchased - distributed) };
  });
}
// Equal share for every entry in a closed slot. The promised amount is reserved in full or not at all.
function allocate(db, actor, { slot, asset, perEntry }) {
  return tx(db, () => {
    const s = db.prepare('SELECT * FROM slots WHERE number=?').get(slot);
    if (!s || s.status !== 'full') fail('Only a closed slot can be allocated.');
    const n = BigInt(db.prepare('SELECT COUNT(*) n FROM entries WHERE slot=?').get(slot).n);
    if (!n) fail('The slot has no entries.');
    const total = amount(perEntry) * n;
    const free = BigInt(balances(db).find((b) => b.asset === asset)?.unallocated ?? fail('Unsupported asset.'));
    if (total > free) fail('Not enough purchased ' + asset + ' to pay every entry.');
    const id = db.prepare('INSERT INTO allocations(slot,asset,perEntry,total,status,at) VALUES(?,?,?,?,?,?)').run(slot, asset, String(perEntry), String(total), 'proposed', Date.now()).lastInsertRowid;
    log(db, actor, 'allocate', { slot, asset, perEntry: String(perEntry), total: String(total) });
    return Number(id);
  });
}
function approve(db, actor, id) {
  tx(db, () => {
    if (!db.prepare("UPDATE allocations SET status='approved', approvedBy=? WHERE id=? AND status='proposed'").run(actor, id).changes) fail('Nothing to approve.');
    log(db, actor, 'approve', { id });
  });
}
function recordDistribution(db, actor, { allocation, code, status, txHash, error }) {
  tx(db, () => {
    const a = db.prepare("SELECT * FROM allocations WHERE id=? AND status='approved'").get(allocation) || fail('Allocation is not approved.');
    if (!db.prepare('SELECT 1 FROM entries WHERE code=? AND slot=?').get(code, a.slot)) fail('That entry is not in this slot.');
    if (!['confirmed', 'failed'].includes(status)) fail('Status must be confirmed or failed.');
    if (status === 'confirmed' && !txHash) fail('A confirmed transfer needs its transaction hash.');
    db.prepare('INSERT INTO distributions(allocation,code,units,status,txHash,error,at) VALUES(?,?,?,?,?,?,?)').run(allocation, code, a.perEntry, status, txHash || null, error || null, Date.now());
    log(db, actor, 'distribution', { allocation, code, status, txHash, error });
  });
}
module.exports = { recordPurchase, balances, allocate, approve, recordDistribution };
