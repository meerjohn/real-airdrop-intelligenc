// Browser test of the app, desktop and phone, in preview mode and against the real server.
const { chromium } = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const site = path.join(__dirname, '../site'), shots = process.env.SHOTS || '/tmp';
const statics = http.createServer((q, r) => { const f = path.join(site, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }[path.extname(f)] }); r.end(fs.readFileSync(f)); });
let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
(async () => {
  await new Promise((r) => statics.listen(8790, r)); const b = await chromium.launch();
  for (const [name, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp, hasTouch: name === 'mobile' }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.SOON = []; }); // exercise the unfinished studio and market too
    const url = 'http://localhost:8790/?test=1'; await p.route(/fonts.googleapis|coingecko/, (r) => r.abort()); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text())); await p.goto(url); await p.waitForTimeout(1500); console.log('boot', errs, (await p.innerText('#view')).slice(0, 80)); await p.waitForSelector('#view h1');
    const act = (a, arg) => p.locator(`#view [data-act="${a}"]` + (arg === undefined ? '' : `[data-arg="${arg}"]`)).first().click();
    const to = async (r) => { await p.goto(url + '#' + r); await p.waitForTimeout(250); };
    for (const r of ['home', 'markets', 'convert', 'about', 'airdrops', 'slots', 'tasks', 'wallet', 'games', 'studio', 'market', 'missions', 'profile', 'roadmap', 'community', 'faq', 'support', 'coin', 'points', 'install', 'slot', 'verify', 'nftpass', 'item', 'admin', 'campaigns', 'campaign', 'myrewards', 'privacy', 'terms', 'risk']) {
      await to(r); const m = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, t: document.body.innerText, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).length }));
      check(m.w <= vp.width, `${name} ${r} overflows ${m.w}`); check(!/\bRAI\b|upcoming/i.test(m.t.replace(/raid/gi, '')) && (r === 'admin' || !/telegram/i.test(m.t)), `${name} ${r} shows a removed word`); check(!m.broken, `${name} ${r} broken image`);
      if (['home', 'tasks', 'wallet', 'airdrops', 'games', 'profile', 'slots'].includes(r)) await p.screenshot({ path: `${shots}/${name}-${r}.png` });
      if (r === 'home') console.log(name, 'home height', m.h);
      const hrefs = await p.$$eval('a[href^="#"]', (a) => a.map((x) => x.getAttribute('href').slice(1)));
      for (const h of hrefs) check(['home', 'markets', 'convert', 'about', 'airdrops', 'slots', 'tasks', 'wallet', 'games', 'studio', 'market', 'missions', 'profile', 'roadmap', 'community', 'faq', 'support', 'coin', 'points', 'install', 'slot', 'verify', 'nftpass', 'item', 'admin', 'account', 'discover', 'notifications', 'challenge', 'campaigns', 'campaign', 'myrewards', 'privacy', 'terms', 'risk'].includes(h.split('?')[0]), 'dead link ' + h);
    }
    await to('wallet'); await act('connect'); await to('slots');
    check(await p.locator('#view [data-act="join"]').count() === 10 && await p.locator('#view [data-act="view"]').count() === 10, 'ten open slots with View and Join');
    check(!/upcoming/i.test(await p.innerText('#view')), 'no upcoming status');
    await act('join', 3); await p.waitForTimeout(300); check(await p.locator('#view [data-act="pay"]').count() === 0, 'unverified cannot join'); await to('verify'); await act('testVerify'); await p.waitForTimeout(300); await to('slots'); await act('join', 3); await p.waitForTimeout(300); await act('pay', 3); await p.waitForTimeout(400);
    check(/NO PAYMENT MADE/.test(await p.innerText('#view')) && /REAL-AIRDROP-INTELLIGENCE-/.test(await p.innerText('#view')), 'test ticket');
    await p.screenshot({ path: `${shots}/${name}-ticket.png` });
    await act('fill', 'full:3'); await p.waitForTimeout(200); await to('slots');
    let v = await p.innerText('#view'); check(/SLOT-011/.test(v) && !/SLOT-003/.test(v) && await p.locator('#view [data-act="view"]').count() === 10, 'full slot replaced by slot 11');
    await act('join', 1); await p.waitForTimeout(300); await act('pay', 1); await p.waitForTimeout(400); await to('profile'); v = await p.innerText('#view'); check(/SLOT-001 · entry 000001/.test(v) && /SLOT-003 · entry 000001/.test(v), 'profile lists both seats');
    check(!/booking code/i.test(v), 'booking code check removed');
    await act('tab', 'profile:1'); check(/R-[A-Z0-9]{8}/.test(await p.innerText('#view')), 'referral code shown');
    await act('testRef', 10); await p.waitForTimeout(400); check(await p.locator('.unlock').count() === 1, 'unlock animation'); await p.click('.unlock button');
    await act('tab', 'profile:2'); check(await p.locator('#view .bd.on').count() === 2 && await p.locator('#view .bd').count() === 7, 'two of seven badges');
    await act('tab', 'profile:4'); await p.fill('#p-name', 'tester_1'); await act('saveProfile', ''); await p.waitForTimeout(300); check(/@tester_1/.test(await p.innerText('#view')), 'profile saved');
    await act('tab', 'profile:0');
    await to('missions'); await act('claim', 'm-slot'); await p.waitForTimeout(400); check(/Claimed/.test(await p.innerText('#view')), 'mission reward claimed');
    check(new Set(await p.$$eval('#view .mimg', (n) => n.map((x) => x.style.backgroundImage))).size === await p.locator('#view .mimg').count(), 'every mission has its own image');
    await to('tasks'); await act('submit', 'checkin'); await p.waitForTimeout(200); check(/\b517\s+Points/i.test(await p.innerText('#view')), 'check-in');
    await act('tab', 'tasks:1'); await act('proof', 'x'); await p.fill('#proof', '@tester'); await act('submit', 'x'); await p.waitForTimeout(200); check(/In review/.test(await p.innerText('#view')), 'pending review');
    await to('profile'); check(/\b517\s+Points/i.test(await p.innerText('#view')), 'no points before review');
    await to('admin'); await act('approve'); await p.waitForTimeout(200); await p.fill('#t-title', 'Test mission'); await act('saveTask', ''); await p.waitForTimeout(200);
    await to('profile'); check(/\b520\s+Points/i.test(await p.innerText('#view')), 'points after review'); await to('tasks'); await act('tab', 'tasks:0'); check(/Test mission/.test(await p.innerText('#view')), 'admin task appears');
    await to('games'); check(await p.locator('#view [data-act="playGame"]').count() === 5, 'five game cards');
    await to('studio'); await p.fill('#title', 'My piece'); await act('draft', 'Submitted for review'); await to('market'); check(/My piece/.test(await p.innerText('#view')), 'listing saved');
    await p.reload(); await p.waitForSelector('#view h1'); await to('profile'); check(/\b520\s+Points/i.test(await p.innerText('#view')), 'progress persists');
    check(!errs.length, name + ' errors ' + errs.slice(0, 3)); await p.close();
  }
  // the installable-app parts, over localhost (a secure context)
  const p = await b.newPage(); await p.route(/fonts.googleapis/, (r) => r.abort()); await p.goto('http://localhost:8790/'); await p.waitForSelector('#view h1');
  check(await p.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active)), 'service worker active');
  const cdp = await p.context().newCDPSession(p); const man = await cdp.send('Page.getAppManifest'); check(man.errors.length === 0 && /standalone/.test(man.data), 'manifest ' + JSON.stringify(man.errors));
  const inst = await cdp.send('Page.getInstallabilityErrors'); console.log('installability errors', JSON.stringify(inst.installabilityErrors));
  await p.waitForTimeout(1000); await p.context().setOffline(true); await p.reload(); await p.waitForSelector('#view h1', { timeout: 8000 }); check(true, 'opens offline'); await p.context().setOffline(false);
  // the public preview offers no made-up activity
  const q = await b.newPage(); await q.route(/fonts.googleapis|coingecko/, (r) => r.abort());
  await q.goto('http://localhost:8790/#slot'); await q.waitForSelector('#view h1');
  check(!/Simulate|Preview test control/.test(await q.innerText('#view')), 'no test controls in the public preview');
  for (const r of ['community', 'account', 'notifications']) { await q.goto('http://localhost:8790/#' + r); await q.waitForTimeout(250); check(/server/i.test(await q.innerText('#view')), r + ' says it needs the live server'); }
  await q.goto('http://localhost:8790/#discover'); await q.waitForTimeout(400); await q.waitForTimeout(600); check(await q.locator('.reel').count() === 100 && await q.locator('.reel video').count() === 4, 'video feed has 96 cartoons and the four clips');
  // a finger must be able to move the feed
  const t = await b.newContext({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 850 }, serviceWorkers: 'block' }), tp = await t.newPage(); await tp.route(/^https:/, (r) => r.abort());
  await tp.goto('http://localhost:8790/#discover'); await tp.waitForSelector('.reel canvas'); await tp.waitForSelector('#splash.done, body:not(:has(#splash))', { state: 'attached' }); await tp.waitForTimeout(1500); const touch = await t.newCDPSession(tp);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 170, y: 600 }] });
  for (let y = 575; y >= 250; y -= 25) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 170, y }] }); await tp.waitForTimeout(16); }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await tp.waitForTimeout(1200);
  check(await tp.evaluate(() => document.querySelector('.feed').scrollTop) > 200, 'a swipe moves to the next video'); await t.close();
  for (const r of ['studio', 'market', 'coin']) { await q.goto('http://localhost:8790/#' + r); await q.waitForTimeout(250); check(/Coming soon/.test(await q.innerText('#view')), r + ' says coming soon'); }
  await q.goto('http://localhost:8790/#challenge?game=number'); await q.waitForTimeout(300); await q.click('#view [data-act="chStart"]'); await q.waitForSelector('#stage .tile.num'); check(true, 'challenge runs on the device');
  statics.close(); await b.close(); console.log(bad ? bad + ' checks failed' : 'all browser checks passed');
})();
