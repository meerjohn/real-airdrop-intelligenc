// Database-backed slot service. The rules live in core/engine.js; this loads only the rows they need.
const crypto = require('node:crypto');
const E = require('../core/engine');
const COLS = ['number', 'capacity', 'filled', 'status', 'campaign', 'openedAt', 'closedAt'];
const save = (t, s) => t.run(`INSERT INTO slots(${COLS}) VALUES(${COLS.map(() => '?')}) ON CONFLICT(number) DO UPDATE SET ${COLS.slice(1).map((c) => c + '=excluded.' + c)}`, ...COLS.map((c) => s[c] ?? null));
async function load(t) {
  const slots = await t.all('SELECT * FROM slots ORDER BY number');
  return { capacity: slots[0]?.capacity || E.CAPACITY, slots, entries: [] };
}
const init = (db, now = Date.now(), capacity = E.CAPACITY) => db.tx(async (t) => { if (!(await t.one('SELECT 1 FROM slots LIMIT 1'))) for (const s of E.create(now, capacity).slots) await save(t, s); }, 'slots');
function register(db, { userId, wallet, slot, verified }, now = Date.now()) {
  return db.tx(async (t) => {
    const st = await load(t);
    st.entries = await t.all('SELECT code,wallet,slot FROM entries WHERE slot=? AND (wallet=? OR userId=?)', slot, wallet, userId);
    if (st.entries.length) st.entries[0].wallet = wallet; // one seat per wallet and per account
    const e = E.register(st, { wallet, slot, verified, now, makeCode: () => E.codeFrom(crypto.randomBytes(16)) });
    for (const s of st.slots) await save(t, s);
    await t.run('INSERT INTO entries(code,userId,wallet,slot,campaign,entry,walletVerified,registeredAt) VALUES(?,?,?,?,?,?,?,?)', e.code, userId, wallet, slot, e.campaign, e.entry, e.walletVerified ? 1 : 0, now);
    return e;
  }, 'slots');
}
const publicSlot = (s) => ({ ...s, slotId: E.slotId(s.number), remaining: s.capacity - s.filled, percent: Math.floor((s.filled / s.capacity) * 1000) / 10 });
const list = async (db) => { const st = await load(db); return { visible: E.visible(st).map(publicSlot), history: E.history(st).map(publicSlot) }; };
const mine = async (db, userId) => (await db.all('SELECT * FROM entries WHERE userId=? ORDER BY registeredAt', userId)).map((r) => ({ ...r, slotId: E.slotId(r.slot), walletVerified: !!r.walletVerified }));
module.exports = { init, register, list, mine };
