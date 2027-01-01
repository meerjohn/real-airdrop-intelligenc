// Links a TON wallet to a signed-in account using a TON Connect ownership proof.
const crypto = require('node:crypto');
const { Address, Cell, loadStateInit } = require('@ton/core');
const proof = require('./tonproof');
const TON = require('./ton');
const { fail } = require('./db');
// A new wallet has no code on chain yet. Its state init hashes to the address, so the public key
// inside it is bound to that address. Offsets cover the v3, v4 (64 bits) and v5 (65 bits) layouts.
function keysFromStateInit(stateInit, address) {
  try {
    const cell = Cell.fromBase64(stateInit);
    if (!cell.hash().equals(Address.parse(address).hash)) return [];
    const data = loadStateInit(cell.beginParse()).data;
    return [64, 65].map((skip) => { const s = data.beginParse(); s.skip(skip); return s.loadBuffer(32); });
  } catch { return []; }
}
function create({ db, env, secret, getPublicKey }) {
  const mac = (s) => crypto.createHmac('sha256', secret).update(s).digest('base64url');
  const domain = env.APP_DOMAIN;
  const challenge = (user) => { const body = `${Date.now() + 600000}.${crypto.randomUUID()}`; return { payload: body + '.' + mac(body + user.id) }; };
  async function link(user, body) {
    if (!domain) fail('NO_WALLET', 'Wallet connection is not configured yet.', 503);
    const [exp, nonce, sig] = String(body.payload || '').split('.');
    if (!sig || sig !== mac(exp + '.' + nonce + user.id) || Number(exp) < Date.now()) fail('EXPIRED', 'The wallet request expired. Try again.', 401);
    if (!(await db.run('INSERT INTO used_nonces(nonce,expiresAt) VALUES(?,?) ON CONFLICT DO NOTHING', nonce, Number(exp)))) fail('EXPIRED', 'That wallet request was already used.', 401);
    // Which wallets may be linked can be set apart from the payment network: linking is a free signature.
    const network = (env.WALLET_NETWORK || env.TON_NETWORK) === 'mainnet' ? '-239' : '-3';
    if (body.network && String(body.network) !== network) fail('NETWORK', network === '-3' ? 'Switch your wallet to testnet.' : 'Switch your wallet to mainnet.', 400);
    const address = TON.rawAddress(body.address);
    if (!address) fail('BAD_ADDRESS', 'That wallet address is not valid.', 400);
    let keys = body.stateInit ? keysFromStateInit(body.stateInit, address) : [];
    if (!keys.length && getPublicKey) { try { keys = [await getPublicKey(address)]; } catch { /* not deployed */ } }
    if (!keys.some((publicKey) => { try { return proof.verify({ ...body, address, publicKey }, domain); } catch { return false; } })) fail('BAD_PROOF', 'The wallet signature was not accepted.', 401);
    if (await db.one('SELECT 1 FROM users WHERE wallet=? AND id<>?', address, user.id)) fail('TAKEN', 'That wallet is linked to another account.');
    await db.run('UPDATE users SET wallet=? WHERE id=?', address, user.id);
    return { wallet: address };
  }
  const unlink = (user) => db.run('UPDATE users SET wallet=NULL WHERE id=?', user.id);
  return { challenge, link, unlink };
}
module.exports = { create, keysFromStateInit };
