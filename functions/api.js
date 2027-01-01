// Runs the ordinary Node server inside a Neon Function: the function's fetch() passes each
// request to the server listening on a private local port. DATABASE_URL is injected by Neon.
const { createApp } = require('../server/app');

let ready = null;
const start = (publicUrl) => createApp({ env: { ...process.env, NODE_ENV: 'production', APP_URL: process.env.APP_URL || publicUrl, CLIENT_IP_HEADER: process.env.CLIENT_IP_HEADER || 'x-forwarded-for' } })
  .then((server) => new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => resolve(server.address().port)); }));
// Headers that belong to one connection only are not passed along.
const HOP = ['connection', 'keep-alive', 'transfer-encoding', 'content-length', 'content-encoding', 'host', 'accept-encoding', 'upgrade', 'expect'];

module.exports = {
  async fetch(request) {
    const url = new URL(request.url);
    let port;
    try { port = await (ready ||= start('https://' + url.host)); } catch (e) { ready = null; console.error(e); return Response.json({ error: 'The server is starting. Try again shortly.' }, { status: 503 }); }
    const headers = new Headers(request.headers);
    for (const h of HOP) headers.delete(h);
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : Buffer.from(await request.arrayBuffer());
    const r = await fetch('http://127.0.0.1:' + port + url.pathname + url.search, { method: request.method, headers, body, redirect: 'manual' });
    const out = new Headers(r.headers);
    for (const h of HOP) out.delete(h);
    return new Response([204, 304].includes(r.status) ? null : r.body, { status: r.status, headers: out });
  },
};
