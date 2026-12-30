// Address and comment encoding, and lookup of incoming transfers. No keys are held and nothing is sent.
const crc16 = (buf) => { let c = 0; for (const b of buf) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; };
// Accepts "0:hex" or the 48-character friendly form and returns "0:hex".
function rawAddress(a) {
  if (/^-?\d+:[0-9a-fA-F]{64}$/.test(a || '')) return a.toLowerCase();
  const b = Buffer.from(String(a || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (b.length !== 36 || crc16(b.subarray(0, 34)) !== b.readUInt16BE(34)) return null;
  return b.readInt8(1) + ':' + b.subarray(2, 34).toString('hex');
}
// A one-cell bag holding a text comment (32 zero bits, then UTF-8).
function commentPayload(text) {
  const data = Buffer.concat([Buffer.alloc(4), Buffer.from(text)]);
  if (data.length > 123) throw new Error('Comment too long.');
  return Buffer.concat([Buffer.from('b5ee9c72', 'hex'), Buffer.from([0x01, 0x01, 0x01, 0x01, 0x00, data.length + 2, 0x00, 0x00, data.length * 2]), data]).toString('base64');
}
const toncenter = (env) => async (address) => {
  const base = env.TON_NETWORK === 'testnet' ? 'https://testnet.toncenter.com' : 'https://toncenter.com';
  const r = await (await fetch(`${base}/api/v2/getTransactions?limit=100&archival=true&address=${encodeURIComponent(address)}`, { headers: env.TONCENTER_KEY ? { 'x-api-key': env.TONCENTER_KEY } : {} })).json();
  if (!r.ok) throw new Error('Blockchain service unavailable.');
  return r.result.map((t) => ({ hash: t.transaction_id.hash, at: t.utime * 1000, source: t.in_msg?.source, destination: t.in_msg?.destination, nano: BigInt(t.in_msg?.value || 0), comment: t.in_msg?.message || '' }));
};
module.exports = { rawAddress, commentPayload, toncenter };
