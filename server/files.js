// Uploaded pictures and videos: kept on a disk you control, or in a private Supabase Storage bucket.
// Type is decided from the file's own bytes, never from the name or header the browser sent.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { fail } = require('./db');
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' };
function sniff(b) {
  if (b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('latin1', 4, 8) === 'ftyp') return /^(isom|iso2|mp41|mp42|avc1|M4V |mmp4|iso4|iso5|iso6|dash)$/.test(b.toString('latin1', 8, 12)) ? 'video/mp4' : null;
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'video/webm';
  return null;
}
function disk(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const at = (name) => path.join(dir, name);
  return {
    kind: 'disk',
    put: (name, data) => fs.promises.writeFile(at(name), data),
    get: (name) => fs.promises.readFile(at(name)),
    remove: (name) => fs.promises.rm(at(name), { force: true }),
    // Range requests let phones seek and start playing a video before it has downloaded.
    serve(req, res, name, mime, headers) {
      let size; try { size = fs.statSync(at(name)).size; } catch { res.writeHead(404); return res.end(); }
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      let start = 0, end = size - 1;
      if (m && (m[1] || m[2])) {
        if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); } else start = Math.max(0, size - Number(m[2]));
        if (start > end || start >= size) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); }
      }
      const partial = start > 0 || end < size - 1 || !!m;
      res.writeHead(partial ? 206 : 200, { ...headers, 'content-type': mime, 'accept-ranges': 'bytes', 'content-length': end - start + 1, ...(partial ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(at(name), { start, end }).on('error', () => res.destroy()).pipe(res);
    },
  };
}
function supabase({ url, key, bucket }, fetcher = fetch) {
  const base = url.replace(/\/$/, '') + '/storage/v1';
  const call = async (method, p, init = {}) => {
    const r = await fetcher(base + p, { method, ...init, headers: { authorization: 'Bearer ' + key, apikey: key, ...init.headers } });
    if (!r.ok && !(method === 'DELETE' && r.status === 404)) { console.error('storage', method, r.status, await r.text().catch(() => '')); fail('STORAGE', 'File storage is unavailable. Try again shortly.', 502); }
    return r;
  };
  return {
    kind: 'supabase',
    put: (name, data, mime) => call('POST', `/object/${bucket}/${name}`, { body: data, headers: { 'content-type': mime } }),
    get: async (name) => Buffer.from(await (await call('GET', `/object/${bucket}/${name}`)).arrayBuffer()),
    remove: (name) => call('DELETE', `/object/${bucket}/${name}`),
    async serve(req, res, name) {
      // A short-lived signed link: the storage service handles ranges and bandwidth.
      const { signedURL } = await (await call('POST', `/object/sign/${bucket}/${name}`, { body: JSON.stringify({ expiresIn: 3600 }), headers: { 'content-type': 'application/json' } })).json();
      res.writeHead(302, { location: base + signedURL, 'cache-control': 'private, max-age=1800' });
      res.end();
    },
  };
}
function create({ db, env, store, fetcher }) {
  const storage = store || (env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY ? supabase({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_KEY, bucket: env.SUPABASE_BUCKET || 'media' }, fetcher) : env.STORAGE_DIR ? disk(env.STORAGE_DIR) : null);
  const limit = { image: Number(env.MAX_IMAGE_MB || 8) * 1048576, video: Number(env.MAX_VIDEO_MB || 50) * 1048576 };
  const quota = Number(env.USER_STORAGE_MB || 500) * 1048576;
  const need = () => storage || fail('NO_STORAGE', 'Uploads open when file storage is configured.', 503);
  const nameOf = (f) => `${f.id}.${EXT[f.mime]}`;
  async function save(userId, data, kind, { isPublic = false } = {}) {
    need();
    const mime = sniff(data);
    if (!mime || !mime.startsWith(kind + '/')) fail('BAD_FILE', kind === 'video' ? 'Upload an MP4 or WebM video.' : 'Upload a JPG, PNG or WebP picture.', 415);
    if (data.length > limit[kind]) fail('TOO_BIG', `That file is larger than ${limit[kind] / 1048576} MB.`, 413);
    const used = (await db.one('SELECT COALESCE(SUM(size),0) AS n FROM files WHERE userId=?', userId)).n;
    if (Number(used) + data.length > quota) fail('QUOTA', 'Your storage allowance is full. Delete something first.', 413);
    const f = { id: crypto.randomUUID(), mime };
    await storage.put(nameOf(f), data, mime);
    await db.run('INSERT INTO files(id,userId,mime,size,createdAt,public) VALUES(?,?,?,?,?,?)', f.id, userId, mime, data.length, Date.now(), isPublic ? 1 : 0);
    return { ...f, url: '/media/' + f.id };
  }
  const get = (id) => db.one('SELECT * FROM files WHERE id=?', String(id));
  const publish = (id, on = true) => db.run('UPDATE files SET public=? WHERE id=?', on ? 1 : 0, id);
  const read = async (f) => need().get(nameOf(f));
  async function remove(id) { const f = await get(id); if (f && storage) { await storage.remove(nameOf(f)); await db.run('DELETE FROM files WHERE id=?', id); } }
  async function serve(req, res, id, viewer) {
    const f = storage && /^[0-9a-f-]{36}$/.test(id) ? await get(id) : null;
    if (!f || (!f.public && f.userId !== viewer?.id && !['admin', 'moderator'].includes(viewer?.role))) { res.writeHead(404); return res.end(); }
    return storage.serve(req, res, nameOf(f), f.mime, { 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'cache-control': f.public ? 'public, max-age=3600' : 'private, no-store' });
  }
  return { ready: !!storage, kind: storage?.kind || null, save, get, read, remove, publish, serve, limit };
}
module.exports = { create, sniff, disk, supabase };
