const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const site = path.join(__dirname, '../site'), [routes, out] = [process.argv[2].split(','), process.argv[3] || 'shots/p'];
const s = http.createServer((q, r) => { const f = path.join(site, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
s.listen(8795, async () => {
  const b = await chromium.launch();
  for (const [n, vp] of [['m', { width: 390, height: 844 }], ['d', { width: 1366, height: 860 }]]) {
    const p = await b.newPage({ viewport: vp }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.route(/fonts.googleapis|coingecko/, (r) => r.abort());
    for (const r of routes) { await p.goto('http://localhost:8795/#' + r); await p.waitForTimeout(700); const h = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += 500) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(90); } await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(800); await p.screenshot({ path: `${out}-${n}-${r}.png`, fullPage: true }); console.log(n, r, h, await p.evaluate(() => document.documentElement.scrollWidth), errs); }
  }
  await b.close(); s.close();
});
