// Plays both games in a real browser: controls, scoring, replay check, records, touch and keyboard.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const site = path.join(__dirname, '../site');
const s = http.createServer((q, r) => { const f = path.join(site, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); });
let failed = 0; const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL', what); } };
s.listen(8797, async () => {
  const b = await chromium.launch();
  for (const [name, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1366, height: 860 }]]) {
    const ctx = await b.newContext({ viewport: vp, hasTouch: name === 'mobile' }), p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route(/fonts.googleapis|coingecko/, (r) => r.abort()); await p.clock.install();
    const run = async (ms) => { await p.clock.runFor(ms); };
    await p.goto('http://localhost:8797/#games'); await p.waitForSelector('.feature');
    check(await p.locator('.feature').count() === 2, 'two featured games'); await p.screenshot({ path: `shots/g-${name}-list.png` });
    await p.click('a.feature[href="#racing"]'); await p.waitForSelector('#go'); await run(200); await p.click('#go');
    await p.keyboard.down('ArrowUp'); await run(5000); await p.keyboard.up('ArrowUp');
    await p.screenshot({ path: `shots/g-${name}-race.png` });
    for (let i = 0; i < 40 && await p.locator('#over').isHidden(); i++) { await p.locator('[data-hold="l"]').dispatchEvent('pointerdown', { pointerId: 1 }).catch(() => {}); await run(200); await p.locator('[data-hold="l"]').dispatchEvent('pointerup', { pointerId: 1 }).catch(() => {}); await run(2500); }
    await run(500); let t = await p.innerText('#view');
    check(/Score checked by replay/.test(t), name + ' racing result verified: ' + (await p.innerText('#over')));
    check(/Track 1 · (won|lost)/i.test(t), 'racing history');
    await p.goto('http://localhost:8797/#defense'); await p.waitForSelector('#go'); await run(200); await p.click('#go');
    const box = await p.locator('#cv3').boundingBox(), tap = async (x, y) => { const bb = await p.locator('#cv3').boundingBox(); await p.mouse.click(bb.x + bb.width * (x + .5) / 8, bb.y + bb.height * (y + .5) / 11); };
    await tap(2, 3); await tap(3, 3); await tap(0, 2); check(/⚡|energy/.test(await p.innerText('#ctl')), 'shop shown');
    await p.click('[data-td="wave"]'); await run(5000); await p.screenshot({ path: `shots/g-${name}-td.png` });
    await tap(2, 3); check(/level 1/.test(await p.innerText('#ctl')), 'select tower');
    for (let i = 0; i < 30 && await p.locator('#over').isHidden(); i++) { await p.keyboard.press('KeyN'); await run(10000); }
    await run(500); t = await p.innerText('#view');
    check(/Score checked by replay/.test(t), name + ' defence result verified: ' + (await p.locator('#over').innerText().catch(() => '')));
    check(/Map 1 · (won|lost)/i.test(t), 'defence history');
    check(await p.evaluate(() => document.documentElement.scrollWidth) <= vp.width, 'no overflow');
    check(!errs.length, errs.join('; '));
    await ctx.close();
  }
  await b.close(); s.close(); console.log(failed ? failed + ' failed' : 'game checks passed');
});
