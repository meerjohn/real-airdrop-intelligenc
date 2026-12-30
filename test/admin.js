const { chromium } = require('playwright'), assert = require('node:assert');
const DB = require('../server/db'), { createApp } = require('../server'), Pt = require('../server/points');
(async () => {
  const db = DB.open(); const app = createApp({ db, env: { ADMIN_TOKEN: 'test-token' }, rate: async () => 2 }); await new Promise((r) => app.listen(8792, r));
  await Pt.submit(db, '0:abc', 'x', '<img src=x onerror="window.pwned=1">');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8792/admin.html'); await p.fill('#token', 'wrong'); await p.click('[data-a="login"]'); await p.waitForTimeout(300);
  assert.match(await p.innerText('#toast'), /Not authorised/);
  await p.fill('#token', 'test-token'); await p.click('[data-a="login"]'); await p.waitForSelector('text=Admin dashboard');
  assert.equal(await p.evaluate(() => window.pwned), undefined, 'user text is not run as code');
  await p.click('[data-a="ok"]'); await p.waitForTimeout(400); assert.equal(Pt.forUser(db, '0:abc').ledger.length, 1);
  await p.fill('#t-title', 'Launch mission'); await p.click('[data-a="save"]'); await p.waitForTimeout(400); assert.ok(Pt.tasks(db).some((t) => t.title === 'Launch mission'));
  await p.fill('#l-x', 'https://x.com/example'); await p.click('[data-a="links"]'); await p.waitForTimeout(400); assert.equal(Pt.settings(db).links.x, 'https://x.com/example');
  const q = await b.newPage(); await q.goto('http://localhost:8792/#community'); await q.waitForSelector('#view h1'); assert.equal(await q.locator('a[href="https://x.com/example"]').count(), 1, 'link reaches the app');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390), 'fits a phone'); assert.deepEqual(errs, []);
  await b.close(); app.close(); console.log('admin dashboard checks passed');
})().catch((e) => { console.error(e.message); process.exit(1); });
