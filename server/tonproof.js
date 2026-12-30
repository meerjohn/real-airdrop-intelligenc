// TON Connect "ton_proof" verification: a free signature, no transfer.
const crypto = require('node:crypto');
const sha = (b) => crypto.createHash('sha256').update(b).digest();
function message({ address, domain, timestamp, payload }) {
  const [wc, hex] = address.split(':');
  const w = Buffer.alloc(4); w.writeInt32BE(Number(wc));
  const d = Buffer.from(domain); const dl = Buffer.alloc(4); dl.writeUInt32LE(d.length);
  const t = Buffer.alloc(8); t.writeBigUInt64LE(BigInt(timestamp));
  const inner = Buffer.concat([Buffer.from('ton-proof-item-v2/'), w, Buffer.from(hex, 'hex'), dl, d, t, Buffer.from(payload)]);
  return sha(Buffer.concat([Buffer.from([0xff, 0xff]), Buffer.from('ton-connect'), sha(inner)]));
}
const spki = Buffer.from('302a300506032b6570032100', 'hex');
// publicKey must come from the chain (get_public_key) or a checked stateInit, never from the client's word alone.
function verify({ address, domain, timestamp, payload, signature, publicKey }, expectedDomain, now = Date.now() / 1000) {
  if (domain !== expectedDomain || Math.abs(now - timestamp) > 900 || !/^-?\d+:[0-9a-f]{64}$/i.test(address)) return false;
  const key = crypto.createPublicKey({ key: Buffer.concat([spki, publicKey]), format: 'der', type: 'spki' });
  return crypto.verify(null, message({ address, domain, timestamp, payload }), key, Buffer.from(signature, 'base64'));
}
module.exports = { verify, message };
