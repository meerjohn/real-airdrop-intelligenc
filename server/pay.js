// Slot joining fee: a fixed 5 GRAM. A seat is assigned only after the
// transfer is found on chain. Disabled unless PAYMENTS_ENABLED=true and TREASURY_ADDRESS is set.
const crypto = require('node:crypto');
const E = require('../core/engine');
const S = require('./slots');
const TON = require('./ton');
const { tx } = require('./db');
const fail = (code, m) => { const e = new Error(m); e.code = code; throw e; };
const NANO = 1000000000n, TTL = 10 * 60000, LATE = 24 * 3600000;
const FEE = 5n * NANO; // fixed joining fee: 5 GRAM per seat
const feeNano = () => FEE;
// CoinGecko still lists the coin under its former id.
function rateSource(env) {
  let cache = null;
  return async () => {
    if (cache && Date.now() - cache.at < 60000) return cache.usd;
    const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd', { headers: env.COINGECKO_KEY ? { 'x-cg-demo-api-key': env.COINGECKO_KEY } : {} });
    const usd = r.ok ? (await r.json())['the-open-network']?.usd : null;
    if (!usd) fail('NO_RATE', 'The live GRAM rate is unavailable. Try again shortly.');
    cache = { usd, at: Date.now() };
    return usd;
  };
}
function init(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS quotes(id TEXT PRIMARY KEY, wallet TEXT NOT NULL, slot INTEGER NOT NULL, nano TEXT NOT NULL, usd REAL NOT NULL, createdAt INTEGER NOT NULL, expiresAt INTEGER NOT NULL, status TEXT NOT NULL, txHash TEXT UNIQUE, code TEXT);`);
}
function create({ db, env, rate, lookup }) {
  init(db);
  const treasury = TON.rawAddress(env.TREASURY_ADDRESS);
  const enabled = env.PAYMENTS_ENABLED === 'true' && !!treasury;
  const info = async () => {
    let usd = null; try { usd = await rate(); } catch { /* shown as unavailable */ }
    return { enabled, usdPerGram: usd, feeNano: String(FEE), network: env.TON_NETWORK === 'testnet' ? 'testnet' : 'mainnet' };
  };
  const taken = (wallet, slot) => db.prepare('SELECT 1 FROM entries WHERE slot=? AND wallet=?').get(slot, wallet);
  async function quote(wallet, slot, now = Date.now()) {
    if (!enabled) fail('PAYMENTS_OFF', 'Joining payments are not switched on yet.');
    let usd = 0; try { usd = await rate(); } catch { /* the fee is fixed; the rate is information only */ }
    const nano = feeNano();
    return tx(db, () => {
      const s = db.prepare('SELECT * FROM slots WHERE number=?').get(slot);
      if (!s || s.status !== 'open') fail('FULL', 'That slot is not open.');
      if (taken(wallet, slot)) fail('DUPLICATE', 'This wallet already holds a seat in ' + E.slotId(slot) + '.');
      let q = db.prepare("SELECT * FROM quotes WHERE wallet=? AND slot=? AND status='open' AND expiresAt>?").get(wallet, slot, now);
      if (!q) {
        const held = db.prepare("SELECT COUNT(*) n FROM quotes WHERE slot=? AND status='open' AND expiresAt>?").get(slot, now).n;
        if (s.filled + held >= s.capacity) fail('HELD', 'The remaining seats are being paid for. Try again in a few minutes.');
        q = { id: 'AD-' + crypto.randomBytes(12).toString('hex'), wallet, slot, nano: String(nano), usd, createdAt: now, expiresAt: now + TTL };
        db.prepare("INSERT INTO quotes(id,wallet,slot,nano,usd,createdAt,expiresAt,status) VALUES(?,?,?,?,?,?,?,'open')").run(q.id, wallet, slot, q.nano, usd, now, q.expiresAt);
      }
      return { id: q.id, slot, feeNano: q.nano, usdPerGram: q.usd || null, expiresAt: q.expiresAt, to: env.TREASURY_ADDRESS, payload: TON.commentPayload(q.id) };
    });
  }
  // Safe to call repeatedly: the same payment always returns the same seat.
  async function confirm(wallet, id, now = Date.now()) {
    const q = db.prepare('SELECT * FROM quotes WHERE id=? AND wallet=?').get(id, wallet) || fail('NO_QUOTE', 'No such payment request.');
    const done = () => { const c = db.prepare('SELECT * FROM quotes WHERE id=?').get(id); return c.status === 'joined' ? { status: 'joined', txHash: c.txHash, feeNano: c.nano, entry: S.verify(db, c.code, wallet) } : { status: c.status, txHash: c.txHash, feeNano: c.nano }; };
    if (q.status !== 'open') return done();
    const paid = (await lookup(env.TREASURY_ADDRESS)).find((t) => t.comment === id && TON.rawAddress(t.source) === wallet && TON.rawAddress(t.destination) === treasury && t.nano >= BigInt(q.nano) && t.at >= q.createdAt - 60000 && t.at <= q.expiresAt + LATE);
    if (!paid) return { status: now > q.expiresAt ? 'expired' : 'waiting' };
    // Claim the transaction first so it can never pay for two seats.
    if (!db.prepare("UPDATE quotes SET status='paid', txHash=? WHERE id=? AND status='open' AND NOT EXISTS(SELECT 1 FROM quotes WHERE txHash=?)").run(paid.hash, id, paid.hash).changes) return done();
    try {
      const e = S.register(db, { wallet, slot: q.slot, verified: true }, now);
      db.prepare("UPDATE quotes SET status='joined', code=? WHERE id=?").run(e.code, id);
    } catch (err) {
      if (!['FULL', 'DUPLICATE'].includes(err.code)) { db.prepare("UPDATE quotes SET status='open', txHash=NULL WHERE id=?").run(id); throw err; }
      db.prepare("UPDATE quotes SET status='refund_due' WHERE id=?").run(id); // paid but no seat: an administrator must return it
    }
    return done();
  }
  const forWallet = (wallet) => db.prepare('SELECT id,slot,nano,status,txHash,code,createdAt FROM quotes WHERE wallet=? ORDER BY createdAt').all(wallet);
  const refunds = () => db.prepare("SELECT * FROM quotes WHERE status='refund_due'").all();
  return { info, quote, confirm, forWallet, refunds };
}
module.exports = { create, feeNano, rateSource };
