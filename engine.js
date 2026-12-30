// Slot and registration rules, shared by the server and the browser preview. No I/O.
(function (root) {
  const CAPACITY = 100000, VISIBLE = 10, ASSETS = ['GRAM', 'NOT', 'DOGS'];
  const pad = (n, w) => String(n).padStart(w, '0');
  const slotId = (n) => 'SLOT-' + pad(n, 3);
  function campaignId(ts) { // ISO-8601 week, UTC
    const d = new Date(ts); d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const y = d.getUTCFullYear();
    return 'CAMPAIGN-' + y + '-W' + pad(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7), 2);
  }
  const newSlot = (n, capacity, now) => ({ number: n, capacity, filled: 0, status: 'open', campaign: campaignId(now), openedAt: now, closedAt: null });
  // Ten slots are open at any moment. When one fills, it closes and the next number opens.
  function create(now, capacity = CAPACITY) {
    const slots = []; for (let n = 1; n <= VISIBLE; n++) slots.push(newSlot(n, capacity, now));
    return { capacity, slots, entries: [] };
  }
  function advance(st, s, now) {
    if (s.filled < s.capacity) return;
    s.status = 'full'; s.closedAt = now;
    while (st.slots.filter((x) => x.status === 'open').length < VISIBLE) st.slots.push(newSlot(st.slots.length + 1, st.capacity, now));
  }
  // Also converts data saved by the earlier one-open-slot version.
  function migrate(st, now) { for (const s of st.slots) if (s.status === 'upcoming') Object.assign(s, { status: 'open', campaign: campaignId(now), openedAt: now }); return st; }
  const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
  // makeCode() must return a cryptographically random code.
  function register(st, { wallet, slot, verified, now, makeCode }) {
    if (!wallet) fail('NO_WALLET', 'Connect a wallet before registering.');
    const s = st.slots.find((x) => x.number === slot);
    if (!s) fail('NO_SLOT', 'That slot does not exist.');
    if (s.status === 'full') fail('FULL', slotId(slot) + ' is full.');
    if (st.entries.some((e) => e.slot === slot && e.wallet === wallet)) fail('DUPLICATE', 'This wallet already holds a seat in ' + slotId(slot) + '.');
    if (s.filled >= s.capacity) fail('FULL', slotId(slot) + ' is full.');
    let code; do { code = makeCode(); } while (st.entries.some((e) => e.code === code));
    s.filled += 1;
    const entry = { code, wallet, slot, slotId: slotId(slot), campaign: s.campaign, entry: pad(s.filled, 6), walletVerified: !!verified, registeredAt: now };
    st.entries.push(entry);
    advance(st, s, now);
    return entry;
  }
  // Test control for the preview and for load tests: occupy seats without creating people.
  function fill(st, number, count, now) {
    const s = st.slots.find((x) => x.number === number); if (!s || s.status !== 'open') return;
    s.filled = Math.min(s.capacity, s.filled + Math.max(0, count | 0)); advance(st, s, now);
  }
  const visible = (st) => st.slots.filter((s) => s.status === 'open');
  const history = (st) => st.slots.filter((s) => s.status === 'full');
  const lookup = (st, code, wallet) => st.entries.find((e) => e.code === String(code).trim().toUpperCase() && e.wallet === wallet) || null;
  function codeFrom(bytes) {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = '';
    for (let i = 0; i < 16; i++) c += (i && i % 4 === 0 ? '-' : '') + A[bytes[i] % 32];
    return 'REAL-AIRDROP-INTELLIGENCE-' + c;
  }
  const E = { CAPACITY, VISIBLE, ASSETS, slotId, campaignId, create, migrate, register, fill, visible, history, lookup, codeFrom };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.AirdropEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
