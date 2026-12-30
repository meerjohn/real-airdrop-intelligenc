// Database-backed slot service. The rules live in core/engine.js; this loads only the rows they need.
const crypto = require('node:crypto');
const E = require('../core/engine');
const { tx } = require('./db');
const COLS = ['number', 'capacity', 'filled', 'status', 'campaign', 'openedAt', 'closedAt'];
const save = (db, s) => db.prepare(`INSERT INTO slots(${COLS}) VALUES(${COLS.map(() => '?')}) ON CONFLICT(number) DO UPDATE SET ${COLS.slice(1).map((c) => c + '=excluded.' + c)}`).run(...COLS.map((c) => s[c]));
function load(db, capacity) {
  const slots = db.prepare('SELECT * FROM slots ORDER BY number').all().map((r) => ({ ...r }));
  return { capacity: capacity || slots[0]?.capacity || E.CAPACITY, slots, entries: [] };
}
// SLOT_CAPACITY applies when the slots are first created.
function init(db, now = Date.now(), capacity = Number(process.env.SLOT_CAPACITY) || E.CAPACITY) {
  tx(db, () => { if (!db.prepare('SELECT 1 FROM slots').get()) E.create(now, capacity).slots.forEach((s) => save(db, s)); });
}
function register(db, { wallet, slot, verified }, now = Date.now()) {
  return tx(db, () => {
    const st = load(db);
    st.entries = db.prepare('SELECT code,wallet,slot FROM entries WHERE slot=? AND wallet=?').all(slot, wallet);
    const e = E.register(st, { wallet, slot, verified, now, makeCode: () => E.codeFrom(crypto.randomBytes(16)) });
    st.slots.forEach((s) => save(db, s));
    db.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?,?)').run(e.code, wallet, slot, e.campaign, e.entry, e.walletVerified ? 1 : 0, now);
    return e;
  });
}
const publicSlot = (s) => ({ ...s, slotId: E.slotId(s.number), remaining: s.capacity - s.filled, percent: Math.floor((s.filled / s.capacity) * 1000) / 10 });
const list = (db) => { const st = load(db); return { visible: E.visible(st).map(publicSlot), history: E.history(st).map(publicSlot) }; };
const mine = (db, wallet) => db.prepare('SELECT * FROM entries WHERE wallet=? ORDER BY registeredAt').all(wallet).map((r) => ({ ...r, slotId: E.slotId(r.slot), walletVerified: !!r.walletVerified }));
const verify = (db, code, wallet) => mine(db, wallet).find((e) => e.code === String(code).trim().toUpperCase()) || null;
module.exports = { init, register, list, mine, verify };
