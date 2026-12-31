// Browser test: plays each of the five games with real taps, swipes and keys on a phone and a desktop screen.
const { chromium, devices } = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const site = path.join(__dirname, '../site'), shots = process.env.SHOTS || '/tmp';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const f = path.join(site, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] }); r.end(fs.readFileSync(f)); });
let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
srv.listen(8792, async () => {
  const b = await chromium.launch();
  for (const [name, dev] of [['mobile', devices['Pixel 7']], ['desktop', { viewport: { width: 1366, height: 800 } }]]) {
    const c = await b.newContext(dev), p = await c.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); await p.route(/fonts.googleapis|coingecko/, (r) => r.abort());
    await p.goto('http://localhost:8792/#games'); await p.waitForSelector('[data-act="playGame"]'); await p.waitForTimeout(600);
    await p.screenshot({ path: `${shots}/${name}-hub.png` });
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' hub overflow');
    for (const id of ['forge', 'merge', 'sort', 'rush', 'survivor']) {
      const tag = name + ' ' + id;
      await p.click(`[data-arg="${id}"]`); await p.waitForSelector('[data-cmd="start"]'); await p.screenshot({ path: `${shots}/${name}-${id}-menu.png` });
      check(await p.locator('.lvls button').count() === 10 && await p.locator('.lvls button[disabled]').count() === 9, tag + ' levels locked');
      await p.click('[data-cmd="start"]'); await p.waitForTimeout(300);
      const cv = p.locator('.arc canvas'), box = await cv.boundingBox(), at = (x, y) => [box.x + x / 360 * box.width, box.y + y / 600 * box.height];
      const before = await cv.screenshot();
      const drag = async (a, z) => { await p.mouse.move(...at(...a)); await p.mouse.down(); await p.mouse.move(...at(...z), { steps: 6 }); await p.mouse.up(); };
      const tap = async (x, y) => p.mouse.click(...at(x, y));
      if (id === 'forge') { await drag([66, 488], [100, 260]); await p.waitForTimeout(150); await p.keyboard.press('Digit2'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); }
      if (id === 'merge') { for (let i = 0; i < 6; i++) await tap(12 + 2 * 56 + 28, 156 + 6 * 56 + 28); await p.keyboard.press('KeyG'); }
      if (id === 'sort') { await tap(100, 220); await p.keyboard.press('Digit4'); }
      if (id === 'rush') { await drag([180, 450], [80, 450]); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space'); await p.waitForTimeout(1200); }
      if (id === 'survivor') { await p.mouse.move(...at(180, 400)); await p.mouse.down(); await p.mouse.move(...at(250, 340), { steps: 4 }); await p.waitForTimeout(900); await p.mouse.up(); await p.keyboard.down('KeyA'); await p.waitForTimeout(600); await p.keyboard.up('KeyA'); await p.waitForTimeout(2500); }
      await p.waitForTimeout(400);
      check(!before.equals(await cv.screenshot()), tag + ' responds to play'); await p.screenshot({ path: `${shots}/${name}-${id}-play.png` });
      await p.keyboard.press('KeyP'); await p.waitForTimeout(100); check(/Paused/.test(await p.innerText('.arc-over')), tag + ' pauses');
      await p.click('[data-cmd="sound"]'); await p.click('[data-cmd="sound"]'); await p.click('[data-cmd="music"]'); await p.click('[data-cmd="music"]');
      await p.click('[data-cmd="resume"]'); check(await p.locator('.arc-over').isHidden(), tag + ' resumes');
      await p.keyboard.press('KeyR'); await p.waitForTimeout(200);
      await p.click('[data-cmd="back"]'); await p.click('[data-cmd="quit"]'); await p.waitForTimeout(300);
      check(await p.locator('.arc').count() === 0, tag + ' quits');
    }
    // A finished level: the recorded moves are replayed, stars and points saved, the next level opens.
    await p.click('[data-arg="sort"]'); await p.waitForSelector('[data-cmd="start"]'); await p.click('[data-cmd="start"]'); await p.waitForTimeout(200);
    const moves = await p.evaluate(() => { const A = window.AirdropArcade, s = A.GAMES.sort.new(A.setup('sort', 'level', 1, Date.now())); return A.solve(s.tubes, 60000); });
    for (const [x, y] of moves) { await p.keyboard.press('Digit' + (x + 1) % 10); await p.keyboard.press('Digit' + (y + 1) % 10); }
    await p.waitForTimeout(1200); const end = await p.innerText('.arc-over');
    check(/Victory/.test(end) && /\+2 game points/.test(end), tag0(name) + ' victory pays 2: ' + end.replace(/\n/g, ' '));
    await p.screenshot({ path: `${shots}/${name}-victory.png` });
    await p.click('[data-cmd="menu"]'); check(await p.locator('.lvls button[disabled]').count() === 8, name + ' level 2 unlocked');
    await p.goBack(); await p.waitForTimeout(400); check(await p.locator('.arc').count() === 0, name + ' back button closes game'); check(/2 game points/.test(await p.innerText('#view')), name + ' hub shows points');
    // A lost game: the Rush car left alone crashes out.
    await p.click('[data-arg="rush"]'); await p.waitForSelector('[data-cmd="start"]'); await p.click('[data-cmd="start"]'); await p.waitForSelector('.stars', { timeout: 60000 });
    check(/Game over|Victory/.test(await p.innerText('.arc-over')), name + ' rush ends'); await p.screenshot({ path: `${shots}/${name}-over.png` });
    check(!errs.length, name + ' errors ' + errs.slice(0, 3)); await c.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' game checks failed' : 'game checks passed'); process.exit(bad ? 1 : 0);
});
const tag0 = (n) => n;
