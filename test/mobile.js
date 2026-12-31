// Serves the upload ZIP the way a static host does, then checks it on an emulated Android phone.
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const site = process.argv[2];
const s = http.createServer((q, r) => { let f = path.join(site, q.url.split('?')[0]); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) f = path.join(site, 'index.html'); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
s.listen(8798, async () => {
  const b = await chromium.launch(), p = await (await b.newContext(devices['Pixel 7'])).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); await p.route(/fonts.googleapis|coingecko/, (r) => r.abort());
  await p.goto('http://localhost:8798/?test=1'); await p.waitForSelector('.orbit img'); await p.waitForTimeout(1500);
  console.log(JSON.stringify(await p.evaluate(() => ({ coins: [...document.querySelectorAll('.orbit img')].map((i) => i.alt + ':' + (i.naturalWidth > 0)), width: document.documentElement.scrollWidth, vw: innerWidth, mark: !!document.querySelector('.top .mark') }))));
  await p.screenshot({ path: 'shots/m1.png' }); await p.waitForTimeout(4300); await p.screenshot({ path: 'shots/m2.png' });
  for (const r of ['slots', 'games', 'profile', 'missions', 'faq']) { await p.goto('http://localhost:8798/#' + r); await p.waitForTimeout(300); if (!(await p.locator('#view h1').count())) errs.push('blank ' + r); }
  await p.goto('http://localhost:8798/#slots'); await p.waitForTimeout(400); await p.click('#view [data-act="join"][data-arg="1"]'); await p.waitForTimeout(700); await p.screenshot({ path: 'shots/m3.png', fullPage: true });
  console.log('fee on join screen:', /5 GRAM/.test(await p.innerText('#view')), 'errors:', JSON.stringify(errs));
  await b.close(); s.close();
});
