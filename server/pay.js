// Slot joining fee: a fixed 5 GRAM. A seat is assigned only after the transfer is found on chain.
// Disabled unless PAYMENTS_ENABLED=true and TREASURY_ADDRESS is set; mainnet also needs MAINNET_APPROVED=true.
const crypto = require('node:crypto');
const E = require('../core/engine');
const S = require('./slots');
const TON = require('./ton');
const { fail } = require('./db');
const TTL = 10 * 60000, LATE = 24 * 3600000, FEE = 5000000000n;
// CoinGecko still lists the coin under its former id. Information only: the fee is fixed.
function rateSource(env) {
  let cache = null;
  return async () => {
    if (cache && Date.now() - cache.at < 60000) return cache.usd;
    const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd', { headers: env.COINGECKO_KEY ? { 'x-cg-demo-api-key': env.COINGECKO_KEY } : {}, signal: AbortSignal.timeout(4000) });
    const usd = r.ok ? (await r.json())['the-open-network']?.usd : null;
    if (!usd) throw new Error('rate unavailable');
    cache = { usd, at: Date.now() };
    return usd;
  };
}
function create({ db, env, rate, lookup }) {
  const treasury = TON.rawAddress(env.TREASURY_ADDRESS);
  const network = env.TON_NETWORK === 'mainnet' ? 'mainnet' : 'testnet';
  const enabled = env.PAYMENTS_ENABLED === 'true' && !!treasury && (network === 'testnet' || env.MAINNET_APPROVED === 'true');
  const info = async () => {
    let usd = null; try { usd = await rate(); } catch { /* shown as unavailable */ }
    return { enabled, usdPerGram: usd, feeNano: String(FEE), network };
  };
  async function quote(user, slot, now = Date.now()) {
    if (!enabled) fail('PAYMENTS_OFF', 'Joining payments are not switched on yet.');
    let usd = 0; try { usd = await rate(); } catch { /* information only */ }
    return db.tx(async (t) => {
      const s = await t.one('SELECT * FROM slots WHERE number=?', slot);
      if (!s || s.status !== 'open') fail('FULL', 'That slot is not open.');
      if (await t.one('SELECT 1 FROM entries WHERE slot=? AND (wallet=? OR userId=?)', slot, user.wallet, user.id)) fail('DUPLICATE', 'You already hold a seat in ' + E.slotId(slot) + '.');
      let q = await t.one("SELECT * FROM quotes WHERE userId=? AND wallet=? AND slot=? AND status='open' AND expiresAt>?", user.id, user.wallet, slot, now);
      if (!q) {
        const held = (await t.one("SELECT COUNT(*) AS n FROM quotes WHERE slot=? AND status='open' AND expiresAt>?", slot, now)).n;
        if (s.filled + held >= s.capacity) fail('HELD', 'The remaining seats are being paid for. Try again in a few minutes.');
        q = { id: 'AD-' + crypto.randomBytes(12).toString('hex'), nano: String(FEE), usd, expiresAt: now + TTL };
        await t.run("INSERT INTO quotes(id,userId,wallet,slot,nano,usd,createdAt,expiresAt,status) VALUES(?,?,?,?,?,?,?,?,'open')", q.id, user.id, user.wallet, slot, q.nano, usd, now, q.expiresAt);
      }
      return { id: q.id, slot, feeNano: q.nano, usdPerGram: q.usd || null, expiresAt: q.expiresAt, to: env.TREASURY_ADDRESS, payload: TON.commentPayload(q.id) };
    }, 'slots');
  }
  // Safe to call repeatedly: the same payment always returns the same seat.
  async function confirm(userId, id, now = Date.now()) {
    const q = (await db.one('SELECT * FROM quotes WHERE id=? AND userId=?', id, userId)) || fail('NO_QUOTE', 'No such payment request.', 404);
    const done = async () => {
      const c = await db.one('SELECT * FROM quotes WHERE id=?', id), base = { status: c.status, txHash: c.txHash, feeNano: c.nano };
      return c.status === 'joined' ? { ...base, entry: (await S.mine(db, userId)).find((e) => e.code === c.code) } : base;
    };
    if (q.status !== 'open') return done();
    const paid = (await lookup(env.TREASURY_ADDRESS)).find((t) => t.comment === id && TON.rawAddress(t.source) === q.wallet && TON.rawAddress(t.destination) === treasury && t.nano >= BigInt(q.nano) && t.at >= q.createdAt - 60000 && t.at <= q.expiresAt + LATE);
    if (!paid) return { status: now > q.expiresAt ? 'expired' : 'waiting' };
    // Claim the transaction first so it can never pay for two seats.
    try { if (!(await db.run("UPDATE quotes SET status='paid', txHash=? WHERE id=? AND status='open'", paid.hash, id))) return done(); }
    catch (e) { if (e.code === '23505') return done(); throw e; }
    try {
      const e = await S.register(db, { userId, wallet: q.wallet, slot: q.slot, verified: true }, now);
      await db.run("UPDATE quotes SET status='joined', code=? WHERE id=?", e.code, id);
    } catch (err) {
      if (!['FULL', 'DUPLICATE'].includes(err.code)) { await db.run("UPDATE quotes SET status='open', txHash=NULL WHERE id=?", id); throw err; }
      await db.run("UPDATE quotes SET status='refund_due' WHERE id=?", id); // paid but no seat: an administrator must return it
    }
    return done();
  }
  const forUser = (userId) => db.all('SELECT id,slot,nano,status,txHash,code,createdAt FROM quotes WHERE userId=? ORDER BY createdAt', userId);
  const refunds = () => db.all("SELECT * FROM quotes WHERE status='refund_due'");
  return { info, quote, confirm, forUser, refunds, enabled, network };
}
module.exports = { create, rateSource, FEE };
