// Two real browsers (phone and desktop) against the real server and database: register, sign in,
// challenges, community, video upload and playback, studio, admin panel. Run with: npm run test:browser
const { chromium } = require('playwright');
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { server, PNG } = require('./helpers');
const shots = process.env.SHOTS || '/tmp/shots';
fs.mkdirSync(shots, { recursive: true });
(async () => {
  const video = path.join(shots, 'clip.webm'), photo = path.join(shots, 'photo.png');
  fs.writeFileSync(photo, PNG);
  const b = await chromium.launch();
  // A real clip recorded in the browser, so playback is genuinely exercised.
  const maker = await b.newPage();
  const bytes = await maker.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d'); document.body.appendChild(c);
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data); rec.start();
    for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${i * 9} 80% 40%)`; g.fillRect(0, 0, 360, 640); await new Promise((r) => setTimeout(r, 40)); }
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
  });
  fs.writeFileSync(video, Buffer.from(bytes)); await maker.close();
  const port = 8791, origin = 'http://localhost:' + port;
  const s = await server({ aiFetch: async () => ({ ok: true, status: 200, json: async () => ({ data: [{ b64_json: fs.readFileSync(path.join(__dirname, '../site/img/icon-192.png')).toString('base64') }] }) }) },
    { PORT: String(port), APP_URL: origin, OPENAI_API_KEY: 'stand-in', ADMIN_EMAILS: 'boss@example.test' });
  let failures = 0;
  const step = async (name, fn) => { try { await fn(); console.log('ok   ', name); } catch (e) { failures++; console.log('FAIL ', name, '—', e.message.slice(0, 300)); } };
  const open = async (viewport, touch) => {
    const context = await b.newContext({ viewport, hasTouch: touch, isMobile: touch });
    const p = await context.newPage(); p.errors = [];
    await p.addInitScript(() => { window.SOON = []; });
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Uncaught/.test(m.text())) p.errors.push(m.text()); });
    p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'A test caption' : undefined));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    p.setDefaultTimeout(12000);
    await p.goto(origin + '/'); await p.waitForSelector('#view h1');
    p.to = async (r) => { await p.goto(origin + '/#' + r); await p.waitForTimeout(350); };
    p.act = (a, arg) => p.locator(`#view [data-act="${a}"]` + (arg === undefined ? '' : `[data-arg="${arg}"]`)).first().click();
    p.text = () => p.innerText('#view');
    p.sees = (re) => p.waitForFunction((src) => new RegExp(src, 'i').test(document.querySelector('#view').innerText), re.source);
    return p;
  };
  const join = async (p, name) => {
    const email = name + '@example.test', password = 'a long test passphrase';
    await p.to('account'); await p.act('tab', 'account:1'); await p.waitForTimeout(200);
    await p.fill('#a-email', email); await p.fill('#a-pass', password); await p.act('register');
    await p.sees(/confirmation link is on its way/);
    await p.to('confirm?token=' + s.linkToken(email)); await p.act('confirmEmail'); await p.sees(/Email confirmed/);
    await p.to('account'); await p.act('tab', 'account:0'); await p.waitForTimeout(200); await p.fill('#a-email', email); await p.fill('#a-pass', password); await p.act('login');
    await p.sees(/Signed in/);
  };
  const phone = await open({ width: 390, height: 844 }, true), desk = await open({ width: 1366, height: 860 }, false);
  await step('register, confirm by email and sign in (phone)', () => join(phone, 'maker'));
  await step('register and sign in (desktop, administrator)', () => join(desk, 'boss'));
  await step('every page opens without errors or sideways scrolling', async () => {
    for (const p of [phone, desk]) for (const r of ['home', 'discover', 'about', 'airdrops', 'slots', 'slot', 'tasks', 'wallet', 'verify', 'points', 'games', 'challenge?game=memory', 'studio', 'market', 'missions', 'profile', 'community', 'member', 'notifications', 'account', 'roadmap', 'faq', 'support', 'coin', 'install', 'nftpass', 'admin', 'campaigns', 'campaign?id=999', 'myrewards', 'privacy', 'terms', 'risk']) {
      await p.to(r);
      const m = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth, broken: [...document.images].filter((i) => i.complete && i.getAttribute('src') && !i.naturalWidth).map((i) => i.src) }));
      assert.ok(m.w <= m.v, `${r} is ${m.w} wide on ${m.v}`); assert.deepEqual(m.broken, [], r);
    }
    assert.deepEqual([...phone.errors, ...desk.errors], []);
  });
  await step('task points use the new small amounts', async () => {
    await phone.to('tasks'); await phone.act('submit', 'checkin'); await phone.waitForTimeout(800); assert.match(await phone.text(), /\b502\s+points/i);
    await phone.act('tab', 'tasks:1'); await phone.waitForTimeout(300); await phone.act('proof', 'x'); await phone.waitForTimeout(300); await phone.fill('#proof', '@maker'); await phone.act('submit', 'x'); await phone.waitForTimeout(900); assert.match(await phone.text() + await phone.innerText('#toast'), /In review/i);
  });
  await step('challenge games: number puzzle played and scored on the server', async () => {
    const { solve } = require('./solvers');
    await phone.to('challenge?game=number'); await phone.act('chStart');
    await phone.waitForSelector('#stage .tile.num');
    const board = await phone.$$eval('#stage .tile', (t) => t.map((x) => Number(x.textContent || 0)));
    await phone.screenshot({ path: shots + '/phone-puzzle.png' });
    for (const tile of solve('number', { size: 3, board })) { await phone.waitForTimeout(150); await phone.locator('#stage .tile', { hasText: new RegExp('^' + tile + '$') }).click(); }
    await phone.waitForSelector('#stage h2'); assert.match(await phone.innerText('#stage'), /Solved[\s\S]*points/);
  });
  await step('challenge games: strategy and memory screens respond', async () => {
    await phone.to('challenge?game=strategy'); await phone.act('chStart'); await phone.waitForSelector('#stage .stone'); await phone.locator('#stage .stone').first().click(); await phone.waitForTimeout(900);
    await phone.to('challenge?game=memory'); await phone.act('chStart'); await phone.waitForSelector('#stage .tile.lit'); await phone.waitForSelector('#stage .tile:not([disabled])', { timeout: 15000 });
    for (const game of ['logic', 'brain']) { await phone.to('challenge?game=' + game); await phone.act('chStart'); await phone.waitForSelector('#stage .quiz button'); await phone.locator('#stage .quiz button').first().click(); }
    await phone.to('challenge?game=reaction'); await phone.act('chStart'); await phone.waitForSelector('#stage .pad');
  });
  await step('upload a video, approve it in the admin panel, watch, like and comment', async () => {
    await phone.to('discover'); await phone.setInputFiles('#vfile', video); await phone.sees(/Waiting for review/);
    await desk.goto(origin + '/admin.html'); await desk.waitForSelector('nav.sections'); await desk.click('[data-a="go"][data-v="videos"]'); await desk.locator('[data-a="video"]', { hasText: 'Approve' }).click(); await desk.waitForTimeout(400);
    await desk.to('discover'); await desk.waitForSelector('.vid video');
    await desk.waitForFunction(() => { const v = document.querySelector('.vid video'); return v.currentTime > 0.1 && !v.paused; });
    await desk.locator('[data-act="follow"]').first().click(); await desk.waitForTimeout(300);
    await desk.locator('.vid-side [data-act="like"]').click(); await desk.waitForTimeout(300);
    await desk.locator('.vid-side [data-act="comments"]').click(); await desk.fill('#sheet input', 'Great clip'); await desk.click('#sheet form button');
    await desk.waitForFunction(() => /Great clip/.test(document.querySelector('#sheet').innerText));
    await desk.screenshot({ path: shots + '/desk-comments.png' }); await desk.click('#sheet [data-close]'); await desk.screenshot({ path: shots + '/desk-discover.png' });
    await phone.to('notifications'); await phone.sees(/commented on your video/);
    await phone.to('discover'); await phone.waitForSelector('.vid video'); await phone.screenshot({ path: shots + '/phone-discover.png' });
  });
  await step('community: post with a picture, seen by another member', async () => {
    await phone.to('community'); await phone.fill('#post-body', 'Hello from the phone'); await phone.setInputFiles('#post-file', photo); await phone.sees(/Picture attached/); await phone.act('publish'); await phone.sees(/Hello from the phone/);
    await desk.to('community'); await desk.waitForSelector('.post .post-img'); await phone.screenshot({ path: shots + '/phone-community.png' });
  });
  await step('AI studio creates a picture (stand-in AI service)', async () => {
    await phone.to('studio'); await phone.fill('#ai-prompt', 'a friendly robot'); await phone.waitForFunction(() => !document.querySelector('#gen').disabled); await phone.click('#gen');
    await phone.waitForSelector('.art-card img'); await phone.screenshot({ path: shots + '/phone-studio.png' });
  });
  await step('admin panel: every section, task review and points', async () => {
    await desk.goto(origin + '/admin.html'); await desk.waitForSelector('nav.sections');
    for (const k of ['users', 'points', 'tasks', 'games', 'referrals', 'videos', 'community', 'nfts', 'rewards', 'site', 'campaigns', 'support', 'alerts', 'overview']) { await desk.click(`[data-a="go"][data-v="${k}"]`); await desk.waitForFunction((k) => document.querySelector(`[data-v="${k}"].pri`), k); }
    await desk.click('[data-a="go"][data-v="tasks"]'); await desk.locator('[data-a="ok"]').first().click(); await desk.waitForTimeout(400);
    await desk.screenshot({ path: shots + '/desk-admin.png', fullPage: true });
    await phone.to('points'); await phone.sees(/Follow us on X/);
  });
  await step('campaign: created, reviewed and published by the administrator; joined and tracked on the phone', async () => {
    await desk.goto(origin + '/admin.html'); await desk.waitForSelector('nav.sections'); await desk.click('[data-a="go"][data-v="campaigns"]'); await desk.waitForSelector('#c-name');
    for (const [k, v] of Object.entries({ name: 'Browser Test Quest', project: 'Sample Project', website: 'https://project.example', source: 'https://project.example/news' })) await desk.fill('#c-' + k, v);
    await desk.fill('#c-summary', 'Used only by the automated browser test.'); await desk.click('[data-a="campSave"]');
    await desk.click('[data-a="campMove"][data-v="under_verification"]'); await desk.waitForSelector('[data-v="verified"]');
    for (const c of await desk.$$('.chk')) await c.check();
    await desk.click('[data-a="campMove"][data-v="verified"]'); await desk.click('[data-a="campMove"][data-v="active"]'); await desk.waitForSelector('[data-v="completed"]');
    await phone.to('campaigns'); await phone.sees(/Browser Test Quest/); await phone.screenshot({ path: shots + '/phone-campaigns.png' });
    await phone.fill('#f-q', 'no such thing'); await phone.click('#camp-search button'); await phone.sees(/No campaign matches/);
    await phone.fill('#f-q', 'quest'); await phone.click('#camp-search button'); await phone.sees(/Browser Test Quest/);
    await phone.click('#camp-list a'); await phone.sees(/Join campaign/); await phone.act('campJoin'); await phone.sees(/Your progress/);
    await phone.fill('#camp-proof', 'done it as maker'); await phone.act('campSubmit'); await phone.sees(/Update submission/);
    await desk.click('[data-a="campPeople"]'); await desk.locator('[data-a="part"]', { hasText: 'Approve' }).click(); await desk.locator('[data-a="part"]', { hasText: 'Set reward' }).click(); await desk.waitForSelector('text=Record as sent');
    await desk.screenshot({ path: shots + '/desk-campaigns.png', fullPage: true });
    await phone.to('myrewards'); await phone.sees(/A test caption/); assert.match(await phone.text(), /Not sent/); await phone.screenshot({ path: shots + '/phone-myrewards.png' });
  });
  await step('support request and answer', async () => {
    await phone.to('support'); await phone.fill('#t-subject', 'Question'); await phone.fill('#t-body', 'Where is my reward?'); await phone.act('ticketOpen'); await phone.sees(/Where is my reward/);
    await desk.click('[data-a="go"][data-v="support"]'); await desk.waitForSelector('[data-a="answer"]'); await desk.locator('textarea').first().fill('We are checking.'); await desk.click('[data-a="answer"]'); await desk.waitForTimeout(400);
    await desk.click('[data-a="go"][data-v="alerts"]'); await desk.waitForSelector('text=Signals to look into');
    await phone.to('home'); await phone.to('support'); await phone.sees(/We are checking/);
  });
  await step('NFT screen is honest before a wallet is linked; wallet screen offers Tonkeeper', async () => {
    await phone.to('market'); await phone.sees(/TESTNET/); await phone.act('tab', 'market:2'); await phone.sees(/Connect your wallet first/);
    await phone.to('wallet'); await phone.sees(/Connect Tonkeeper/);
  });
  await step('sign out', async () => { await phone.to('account'); await phone.act('logout'); await phone.sees(/Sign in/); });
  await step('no script errors', async () => assert.deepEqual([...phone.errors, ...desk.errors], []));
  for (const [p, n] of [[phone, 'phone'], [desk, 'desk']]) { await p.to('home'); await p.waitForTimeout(600); await p.screenshot({ path: `${shots}/${n}-home.png` }); }
  await b.close(); await s.close();
  console.log(failures ? failures + ' FAILED' : 'all browser checks passed'); process.exit(failures ? 1 : 0);
})();
