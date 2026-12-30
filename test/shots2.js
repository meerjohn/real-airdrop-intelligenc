const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const site = path.join(__dirname, '../site');
const s = http.createServer((q, r) => { const f = path.join(site, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
s.listen(8796, async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.route(/fonts.googleapis|coingecko/, (r) => r.abort());
  const act = (a, g) => p.click(`#view [data-act="${a}"][data-arg="${g}"]`), shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `shots/z-${n}.png`, fullPage: true }); };
  await p.goto('http://localhost:8796/#wallet'); await p.waitForSelector('#view h1'); await p.click('#view [data-act="connect"]'); await p.waitForTimeout(400);
  await p.goto('http://localhost:8796/#profile'); await p.waitForTimeout(400); await act('tab', 'profile:1'); await act('testRef', 10); await p.waitForTimeout(1000); await p.screenshot({ path: 'shots/z-unlock.png' }); await p.click('.unlock button'); await shot('ref');
  await act('tab', 'profile:2'); await shot('badges'); await p.goto('http://localhost:8796/#missions'); await shot('missions');
  await b.close(); s.close();
});
