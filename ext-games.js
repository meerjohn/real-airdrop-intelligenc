// Neon Velocity (3D racing) and Chain Defense (tower defence): drawing and controls. Rules are in arcade.js.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, card, head, kv, esc, num, when } = X;
  const G = window.AirdropArcade;
  const INFO = {
    racing: { title: 'Neon Velocity', tag: '3D racing', goal: 'Reach the finish before the clock runs out. Dodge traffic, collect energy to power your boost.', level: 'Track', help: 'Keyboard: ← → to steer, Space or ↑ to boost. Touch: hold the buttons, or the left and right side of the screen.' },
    defense: { title: 'Chain Defense', tag: 'Tower defence', goal: 'Hold the line for 10 waves. Build, upgrade and sell towers to protect the core.', level: 'Map', help: 'Touch: pick a tower, then tap a tile. Tap a tower to upgrade or sell. Keyboard: arrows move, 1 2 3 pick, Enter builds or upgrades, S sells, N starts the wave.' },
  };
  const pick = { racing: { mode: 'level', level: 1 }, defense: { mode: 'level', level: 1 } };
  const runs = (g) => X.S.arcade.runs.filter((r) => r.game === g);
  const unlocked = (g, l) => l === 1 || runs(g).some((r) => r.won && r.level === l - 1);
  const AWARDS = [['racing', 'First finish', (r) => r.won], ['racing', 'Clean drive', (r) => r.won && r.stats.crashes === 0], ['racing', 'Final track', (r) => r.won && r.level === 5], ['defense', 'Core saved', (r) => r.won], ['defense', 'Flawless', (r) => r.won && r.stats.lives === 15], ['defense', 'Final map', (r) => r.won && r.level === 3]];
  const boardFor = (g) => { const o = G.setup(g, pick[g].mode, pick[g].level, Date.now()); return X.S.arcade.boards[g]?.[o.key] || []; };
  function side(g) {
    const b = boardFor(g), h = runs(g).slice(0, 8), preview = X.store.mode === 'preview';
    const title = pick[g].mode === 'level' ? INFO[g].level + ' ' + pick[g].level : pick[g].mode === 'daily' ? "Today's challenge" : "This week's tournament";
    return card(`<h3>Leaderboard · ${title}</h3>${b.length ? kv(b.map((r, i) => [(i + 1) + '. ' + esc(r.name), num(r.score)])) : '<p class="small mut">No scores yet.</p>'}${preview ? '<p class="small mut">Preview: only scores from this device.</p>' : ''}`)
      + card(`<h3>Achievements</h3><div class="awards">${AWARDS.filter((a) => a[0] === g).map(([, n, f]) => `<span class="pill ${runs(g).some(f) ? 'ok' : 'off'}">${runs(g).some(f) ? '★ ' : '☆ '}${n}</span>`).join('')}</div>`)
      + card(`<h3>Your games</h3>${h.length ? kv(h.map((r) => [(r.mode === 'level' ? INFO[g].level + ' ' + r.level : r.mode) + ' · ' + (r.won ? 'won' : 'lost') + '<br><span class="small">' + when(r.at) + '</span>', num(r.score)])) : '<p class="small mut">None yet.</p>'}`);
  }
  const shell = (g) => head(INFO[g].title, '<a class="btn" href="#games">← All games</a>') + `<div class="cols game3d" style="margin-top:0"><div class="stack">${card(`<div class="stage"><canvas id="cv3" tabindex="0" aria-label="${INFO[g].title}"></canvas><div class="over" id="over"></div></div><div id="ctl"></div><p class="small mut">${INFO[g].help}</p>`, 'play')}</div><div class="stack" id="gside">${side(g)}</div></div>`;
  function menu(g, start, result) {
    const p = pick[g], o = G.setup(g, p.mode, p.level, Date.now());
    const chip = (attr, v, label, on, off) => `<button type="button" class="btn ${on ? 'pri' : ''}" data-${attr}="${v}" ${off ? 'disabled' : ''}>${label}</button>`;
    const over = document.getElementById('over');
    over.hidden = false;
    over.innerHTML = `<div>${result || `<span class="pill">${INFO[g].tag}</span><h2>${INFO[g].title}</h2><p class="small">${INFO[g].goal}</p>`}
      <div class="row">${[['level', INFO[g].level + 's'], ['daily', 'Daily'], ['weekly', 'Weekly']].map(([m, n]) => chip('mode', m, n, p.mode === m)).join('')}</div>
      ${p.mode === 'level' ? `<div class="row">${Array.from({ length: G.LEVELS[g] }, (_, i) => chip('lvl', i + 1, unlocked(g, i + 1) ? i + 1 : '🔒', p.level === i + 1, !unlocked(g, i + 1))).join('')}</div>` : `<p class="small mut">${p.mode === 'daily' ? 'Same layout for everyone today. A verified win earns ' + G.DAILY_POINTS + ' points once a day.' : 'Same layout for everyone this week. Ranked by score; no prize is attached.'} (${INFO[g].level} ${o.level})</p>`}
      <button type="button" class="btn pri cta" id="go">${result ? 'Play again' : 'Start'}</button></div>`;
    over.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mode) p.mode = b.dataset.mode; else if (b.dataset.lvl) p.level = +b.dataset.lvl; else if (b.id === 'go') { over.hidden = true; start(G.setup(g, p.mode, p.level, Date.now()), p.mode); document.getElementById('cv3').focus({ preventScroll: true }); return; }
      document.getElementById('gside').innerHTML = side(g); menu(g, start, result);
    };
  }
  async function finish(g, mode, o, log, won, start) {
    let note = '', score = 0;
    try {
      if (X.store.mode === 'server' && !X.S.user?.wallet) note = 'Connect your wallet to record scores.';
      else { const r = await X.store.submitRun({ game: g, mode, level: o.level, key: o.key, log }); score = r.score; note = 'Score checked by replay' + (r.points ? ' · +' + r.points + ' points' : ''); Object.assign(X.S, await X.store.state()); }
    } catch (e) { note = e.message; }
    if (!document.getElementById('over')) return;
    document.getElementById('gside').innerHTML = side(g);
    menu(g, start, `<h2>${won ? 'Mission complete' : 'Game over'}</h2><div class="total">${num(score)}</div><p class="small mut">${esc(note)}</p>`);
  }
  // Fixed-step loop that ends by itself when the player leaves the page.
  function loop(cv, step, draw) {
    let last = performance.now(), acc = 0;
    const frame = (now) => {
      if (!cv.isConnected) return;
      acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
      while (acc >= G.DT) { step(); acc -= G.DT; }
      draw(now); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  let keys = null; // handler of the game on screen
  const onKey = (e) => { const cv = document.getElementById('cv3'); if (!cv || !keys || /INPUT|TEXTAREA/.test(e.target.tagName) || !document.getElementById('over').hidden) return; if (keys(e.code, e.type === 'keydown')) e.preventDefault(); };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  const box = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  // ---------------- racing ----------------
  function racing() {
    const cv = document.getElementById('cv3'), g = cv.getContext('2d'), narrow = cv.clientWidth < 560;
    const W = (cv.width = narrow ? 480 : 800), H = (cv.height = narrow ? 600 : 500);
    const held = { l: false, r: false, b: false };
    let s = G.raceNew(G.setup('racing', 'level', pick.racing.level, Date.now())), o, mode, log = [], prev = '', playing = false, elev = [], sky = 0, parts = [], seen = { c: 0, k: 0 };
    const elevate = () => { let y = 0; elev = s.hill.map((h) => (y += h)); };
    elevate();
    const start = (opts, m) => { o = opts; mode = m; s = G.raceNew(o); elevate(); log = []; prev = ''; seen = { c: 0, k: 0 }; playing = true; };
    const input = () => ({ steer: (held.r ? 1 : 0) - (held.l ? 1 : 0), boost: held.b });
    function step() {
      if (!playing) return;
      const i = input(), k = i.steer + ',' + i.boost;
      if (k !== prev) { log.push([s.t, i.steer, i.boost ? 1 : 0]); prev = k; }
      G.raceStep(s, i);
      const burst = (n, col) => { for (let j = 0; j < n; j++) parts.push({ x: W / 2, y: H - 80, vx: (Math.random() - .5) * 12, vy: -Math.random() * 9, a: 1, col }); };
      if (s.coins > seen.c) { burst(8, '#ffc857'); seen.c = s.coins; }
      if (s.crashes > seen.k) { burst(26, '#ff5a6e'); seen.k = s.crashes; }
      if (s.done) { playing = false; finish('racing', mode, o, log, s.won, start); }
    }
    // PZ: distance from the camera to the player's car, so what touches on screen is what collides. B: segments behind it.
    const D = 0.84, CAM = 1100, ROAD = 1150, PZ = 1080, B = 6;
    function car(x, y, w, hue, tilt) {
      const col = ['#ff4d7d', '#ffc857', '#43f5a8', '#b18cff', '#38e1ff'][hue], h = w * .62;
      g.save(); g.translate(x, y); g.rotate(tilt);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(0, 0, w * .6, h * .14, 0, 0, 7); g.fill();
      box(g, -w * .5, -h * .28, w * .16, h * .28, 3, '#0a0d1c'); box(g, w * .34, -h * .28, w * .16, h * .28, 3, '#0a0d1c');
      g.shadowColor = col; g.shadowBlur = w * .18;
      poly(g, [-w * .5, -h * .16, w * .5, -h * .16, w * .44, -h * .55, -w * .44, -h * .55], col); g.shadowBlur = 0;
      poly(g, [-w * .34, -h * .55, w * .34, -h * .55, w * .2, -h * .93, -w * .2, -h * .93], '#141a3c');
      poly(g, [-w * .27, -h * .6, w * .27, -h * .6, w * .17, -h * .86, -w * .17, -h * .86], 'rgba(120,220,255,.55)');
      poly(g, [-w * .46, -h * .56, w * .46, -h * .56, w * .46, -h * .64, -w * .46, -h * .64], 'rgba(255,255,255,.28)');
      g.shadowColor = '#ff2d55'; g.shadowBlur = w * .2; box(g, -w * .4, -h * .42, w * .2, h * .1, 2, '#ff5470'); box(g, w * .2, -h * .42, w * .2, h * .1, 2, '#ff5470'); g.shadowBlur = 0;
      g.restore();
    }
    function draw(now) {
      const base = Math.floor(s.z / G.SEG), frac = (s.z % G.SEG) / G.SEG, camY = (elev[base] || 0) + ((elev[base + 1] || 0) - (elev[base] || 0)) * frac + CAM, camX = s.x * ROAD * .82;
      const hz = H * .5;
      if (playing) sky += (s.curve[base] || 0) * s.v / G.TOP * 1.4;
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#070a24'); bg.addColorStop(.42, '#2a1668'); bg.addColorStop(.52, '#ff5c9a'); bg.addColorStop(.53, '#0a0c26'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(200,230,255,${.25 + .5 * Math.abs(Math.sin(now / 900 + i))})`; g.fillRect((((i * 137 - sky * .2) % W) + W) % W, (i * 61) % (hz * .7), 2, 2); }
      const sx = W * .7 - (sky * .3 % W) * .2;
      const sun = g.createRadialGradient(sx, hz - 80, 6, sx, hz - 80, 90); sun.addColorStop(0, '#fff2c9'); sun.addColorStop(.35, '#ff9d6b'); sun.addColorStop(1, 'rgba(255,92,154,0)'); g.fillStyle = sun; g.fillRect(sx - 100, hz - 180, 200, 200);
      for (let layer = 0; layer < 2; layer++) for (let i = -1; i < 18; i++) {
        const w = 58, x = (((i * w - sky * (layer ? 1 : .5)) % (w * 18)) + w * 18) % (w * 18) - w, h = 26 + ((i * 53 + layer * 31) % 9 + 9) % 9 * (layer ? 8 : 12);
        g.fillStyle = layer ? '#10123a' : '#1b1a52'; g.fillRect(x, hz - h * (layer ? .7 : 1), w - 8, h + 4);
        g.fillStyle = layer ? 'rgba(56,225,255,.55)' : 'rgba(255,200,87,.35)'; for (let k = 0; k < 4; k++) g.fillRect(x + 8 + (k % 2) * 18, hz - h * (layer ? .6 : .9) + Math.floor(k / 2) * 11, 6, 3);
      }
      g.fillStyle = '#0a0c26'; g.fillRect(0, hz + 2, W, H - hz);
      const N = 130, pts = [];
      let x = 0, dx = -(s.curve[base] || 0) * frac * 2.4;
      for (let i = -B; i <= N; i++) {
        const k = base + i, z = (i - frac) * G.SEG + PZ, sc = D / z;
        pts.push({ k, z, x: W / 2 + sc * (x - camX) * W / 2, y: hz - sc * ((elev[k] || 0) - camY) * H / 2, w: sc * ROAD * W / 2, sc });
        if (i >= 0) { x += dx * 12; dx += (s.curve[k] || 0) * 2.4; }
      }
      const bySeg = new Map(), put = (z, item) => { const i = Math.floor(z / G.SEG) - base; if (i >= -B && i < N) (bySeg.get(i) || bySeg.set(i, []).get(i)).push({ ...item, f: (z % G.SEG) / G.SEG }); };
      for (const c of s.cars) put(c.z, { car: c });
      for (const m of s.gems) if (!m.got) put(m.z, { gem: m });
      for (let i = N - 1; i >= -B; i--) {
        const a = pts[i + B], b = pts[i + B + 1], k = a.k, alt = Math.floor(k / 3) % 2;
        poly(g, [0, b.y, W, b.y, W, a.y + 1, 0, a.y + 1], alt ? '#0d1033' : '#0a0c29');
        if (alt) { g.strokeStyle = 'rgba(123,92,255,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, a.y); g.lineTo(W, a.y); g.stroke(); }
        const quad = (l1, r1, col) => poly(g, [a.x + a.w * l1, a.y + 1, a.x + a.w * r1, a.y + 1, b.x + b.w * r1, b.y, b.x + b.w * l1, b.y], col);
        quad(-1.14, 1.14, alt ? '#38e1ff' : '#ff4dc4'); quad(-1.04, 1.04, alt ? '#1a1e40' : '#161a38');
        if (alt) { quad(-.345, -.315, '#c9d4ff'); quad(.315, .345, '#c9d4ff'); }
        const finishSeg = Math.floor(s.length / G.SEG);
        if (k === finishSeg || k === finishSeg + 1) for (let q = 0; q < 10; q++) quad(-1 + q * .2, -.8 + q * .2, (q + k) % 2 ? '#fff' : '#111');
        if (k % 9 === 0) for (const side of [-1, 1]) {
          const px = a.x + a.w * side * 1.5, h = a.w * .75;
          g.fillStyle = '#26306e'; g.fillRect(px - a.w * .025, a.y - h, a.w * .05, h);
          g.fillStyle = k % 18 ? '#38e1ff' : '#ff4dc4'; g.fillRect(px - a.w * .09, a.y - h - a.w * .06, a.w * .18, a.w * .09);
        }
        if (k % 13 === 0) { const side = k % 26 ? 1 : -1, bw = a.w * (.9 + (k % 5) * .2), bh = a.w * (1 + (k % 7) * .35), bx = a.x + a.w * side * 3 - bw / 2;
          g.fillStyle = '#151747'; g.fillRect(bx, a.y - bh, bw, bh); g.fillStyle = k % 2 ? 'rgba(56,225,255,.75)' : 'rgba(255,200,87,.7)';
          for (let q = 0; q < 9; q++) g.fillRect(bx + bw * (.15 + (q % 3) * .27), a.y - bh * (.85 - Math.floor(q / 3) * .25), bw * .14, bh * .07); }
        if (k % 90 === 45) { const h = a.w * 1.35; g.strokeStyle = '#7b5cff'; g.lineWidth = Math.max(1, a.w * .05); g.strokeRect(a.x - a.w * 1.3, a.y - h, a.w * 2.6, h); if (a.w > 40) { g.fillStyle = '#bfeaff'; g.font = `700 ${a.w * .13}px Sora,sans-serif`; g.textAlign = 'center'; g.fillText('BLOCK ' + (Math.floor(k / 90) + 1), a.x, a.y - h + a.w * .17); } }
        for (const it of bySeg.get(i) || []) {
          const px = a.x + (b.x - a.x) * it.f, py = a.y + (b.y - a.y) * it.f, pw = a.w + (b.w - a.w) * it.f;
          if (it.car) car(px + pw * G.LANES[it.car.lane], py, pw * .42, it.car.hue, 0);
          else { const r = pw * .07, cx = px + pw * it.gem.x, cy = py - r * 2, sp = Math.abs(Math.cos(now / 200 + it.gem.z)) * .7 + .3; g.shadowColor = '#ffc857'; g.shadowBlur = r; poly(g, [cx, cy - r * 1.3, cx + r * sp, cy, cx, cy + r * 1.3, cx - r * sp, cy], '#ffd778'); g.shadowBlur = 0; }
        }
      }
      if (s.boosting && playing) { g.strokeStyle = 'rgba(160,230,255,.5)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const an = (i * 97 % 360) * .01745, r0 = W * .28 + ((now / 2 + i * 53) % (W * .35)); g.beginPath(); g.moveTo(W / 2 + Math.cos(an) * r0, hz + Math.sin(an) * r0); g.lineTo(W / 2 + Math.cos(an) * (r0 + 46), hz + Math.sin(an) * (r0 + 46)); g.stroke(); } }
      const st = input().steer, py = H - 34 + (playing ? Math.sin(now / 45) * (s.v / G.TOP) * 1.6 : 0), pw = narrow ? 138 : 176;
      if (s.boosting) for (const d of [-.22, .22]) poly(g, [W / 2 + pw * d - 9, py - 18, W / 2 + pw * d + 9, py - 18, W / 2 + pw * d, py + 20 + Math.random() * 16], 'rgba(80,220,255,.9)');
      if (!(s.safe % 8 > 3)) car(W / 2, py, pw, 4, st * .06);
      parts = parts.filter((p) => (p.a -= .03) > 0);
      for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += .35; g.globalAlpha = p.a; g.fillStyle = p.col; g.fillRect(p.x, p.y, 5, 5); } g.globalAlpha = 1;
      // instruments
      const tag = (x, y, label, v, col = '#fff') => { box(g, x, y, 104, 44, 10, 'rgba(6,9,30,.72)'); g.textAlign = 'left'; g.fillStyle = '#a9b3d6'; g.font = '600 10px Sora,sans-serif'; g.fillText(label, x + 10, y + 16); g.fillStyle = col; g.font = '700 17px Sora,sans-serif'; g.fillText(v, x + 10, y + 35); };
      tag(10, 10, 'TIME', s.time.toFixed(1), s.time < 8 ? '#ff5a6e' : '#fff'); tag(W - 114, 10, 'SCORE', G.raceScore(s)); tag(10, 60, 'SPEED', Math.round(s.v / G.TOP * 240)); tag(W - 114, 60, 'ENERGY ×', s.coins, '#ffc857');
      box(g, W / 2 - 100, 16, 200, 8, 4, 'rgba(255,255,255,.18)'); box(g, W / 2 - 100, 16, 200 * Math.min(1, s.z / s.length), 8, 4, '#38e1ff');
      box(g, W / 2 - 70, 30, 140, 6, 3, 'rgba(255,255,255,.18)'); box(g, W / 2 - 70, 30, 140 * s.boost, 6, 3, '#ffc857');
    }
    const ctl = document.getElementById('ctl');
    ctl.innerHTML = `<div class="drive">${[['l', '◀'], ['b', 'BOOST'], ['r', '▶']].map(([k, l]) => `<button type="button" class="btn ${k === 'b' ? 'gold' : ''}" data-hold="${k}" aria-label="${k === 'l' ? 'Steer left' : k === 'r' ? 'Steer right' : 'Boost'}">${l}</button>`).join('')}</div>`;
    const hold = (el, key) => { const set = (v) => (e) => { e.preventDefault(); held[key(e)] = v; if (v) el.setPointerCapture?.(e.pointerId); }; el.addEventListener('pointerdown', set(true)); el.addEventListener('pointerup', set(false)); el.addEventListener('pointercancel', set(false)); el.addEventListener('contextmenu', (e) => e.preventDefault()); };
    ctl.querySelectorAll('[data-hold]').forEach((b) => hold(b, () => b.dataset.hold));
    cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(), side = e.clientX - r.left < r.width / 2 ? 'l' : 'r'; held[side] = true; cv.setPointerCapture(e.pointerId); const up = () => { held[side] = false; }; cv.addEventListener('pointerup', up, { once: true }); cv.addEventListener('pointercancel', up, { once: true }); });
    keys = (code, down) => { const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'b', Space: 'b', KeyW: 'b' }[code]; if (!k) return false; held[k] = down; return true; };
    menu('racing', start);
    loop(cv, step, draw);
  }
  // ---------------- tower defence ----------------
  function defense() {
    const cv = document.getElementById('cv3'), g = cv.getContext('2d'), C = 60;
    const W = (cv.width = G.W * C), H = (cv.height = G.H * C);
    let s = G.tdNew(G.setup('defense', 'level', pick.defense.level, Date.now())), o, mode, log = [], playing = false, speed = 1, paused = false, chosen = 'pulse', sel = null, cur = [0, 0], shown = '';
    const COL = { pulse: '#38e1ff', cannon: '#ffc857', frost: '#b9f3ff' };
    const start = (opts, m) => { o = opts; mode = m; s = G.tdNew(o); log = []; playing = true; paused = false; speed = 1; sel = null; shown = ''; panel(); };
    const move = (...a) => { if (!playing) return false; const t = s.t; if (!G.tdAct(s, a)) return false; log.push([t, ...a]); panel(); return true; };
    function step() {
      if (!playing || paused) return;
      for (let i = 0; i < speed && s.active; i++) G.tdStep(s);
      if (s.done) { playing = false; panel(); finish('defense', mode, o, log, s.won, start); }
      else if (shown !== s.active + ':' + s.energy) panel();
    }
    function panel() {
      shown = s.active + ':' + s.energy;
      const w = sel && s.towers.find((t) => t.x === sel[0] && t.y === sel[1]);
      const b = (a, label, cls = '', off = false) => `<button type="button" class="btn ${cls}" data-td="${a}" ${off || !playing ? 'disabled' : ''}>${label}</button>`;
      document.getElementById('ctl').innerHTML = `<div class="shop">${Object.entries(G.TOWERS).map(([k, t]) => b('pick:' + k, `${t.name}<small>${t.cost} energy</small>`, chosen === k ? 'pri' : '', false)).join('')}</div>
        <div class="row">${b('wave', s.active ? 'Wave ' + s.wave + ' in progress' : 'Start wave ' + Math.min(G.WAVES, s.wave + 1), 'gold' + (!s.active && playing ? ' cta' : ''), s.active || s.wave >= G.WAVES)}${b('speed', speed + '× speed')}${b('pause', paused ? 'Resume' : 'Pause')}</div>
        ${w ? `<div class="row"><span class="small">${G.TOWERS[w.type].name} · level ${w.lv}</span>${b('up', w.lv < 3 ? 'Upgrade (' + G.upCost(w) + ')' : 'Max level', 'pri', w.lv >= 3 || s.energy < G.upCost(w))}${b('sell', 'Sell (+' + Math.floor(w.spent * .6) + ')')}</div>` : ''}`;
    }
    document.getElementById('ctl').addEventListener('click', (e) => {
      const a = e.target.closest('[data-td]')?.dataset.td; if (!a) return;
      if (a.startsWith('pick:')) { chosen = a.slice(5); sel = null; } else if (a === 'wave') move('w'); else if (a === 'speed') speed = speed % 3 + 1; else if (a === 'pause') paused = !paused; else if (a === 'up') move('u', ...sel); else if (a === 'sell') { move('s', ...sel); sel = null; }
      panel();
    });
    const tap = (x, y) => { cur = [x, y]; if (s.towers.some((t) => t.x === x && t.y === y)) sel = [x, y]; else { sel = null; if (!move('b', x, y, chosen) && playing && !s.blocked.has(x + ',' + y)) X.toast('Not enough energy for that tower.'); } panel(); };
    cv.addEventListener('pointerdown', (e) => { if (!playing) return; const r = cv.getBoundingClientRect(); tap(Math.floor((e.clientX - r.left) / r.width * G.W), Math.floor((e.clientY - r.top) / r.height * G.H)); });
    let keyed = false;
    keys = (code, down) => {
      if (!down) return false;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
      if (d) { keyed = true; cur = [Math.max(0, Math.min(G.W - 1, cur[0] + d[0])), Math.max(0, Math.min(G.H - 1, cur[1] + d[1]))]; return true; }
      const n = { Digit1: 'pulse', Digit2: 'cannon', Digit3: 'frost' }[code];
      if (n) { chosen = n; panel(); return true; }
      if (code === 'Enter' || code === 'Space') { if (s.towers.some((t) => t.x === cur[0] && t.y === cur[1])) { sel = [...cur]; move('u', ...cur); panel(); } else tap(...cur); return true; }
      if (code === 'KeyS') { move('s', ...cur); sel = null; panel(); return true; }
      if (code === 'KeyN') { move('w'); return true; }
      return false;
    };
    const mid = (v) => v * C + C / 2;
    function hex(x, y, r, fill) { const p = []; for (let i = 0; i < 6; i++) p.push(x + r * Math.cos(i * Math.PI / 3), y + r * Math.sin(i * Math.PI / 3) * .82); poly(g, p, fill); }
    function draw(now) {
      g.fillStyle = '#060a20'; g.fillRect(0, 0, W, H);
      for (let x = 0; x < G.W; x++) for (let y = 0; y < G.H; y++) {
        if (s.blocked.has(x + ',' + y)) continue;
        box(g, x * C + 3, y * C + 8, C - 6, C - 8, 9, '#0a0f2e');
        box(g, x * C + 3, y * C + 3, C - 6, C - 10, 9, (x + y) % 2 ? '#182257' : '#1b2660');
        g.fillStyle = 'rgba(140,190,255,.16)'; g.fillRect(x * C + 10, y * C + 6, C - 20, 2);
        if ((x * 7 + y * 13) % 11 === 0) { g.fillStyle = `rgba(56,225,255,${.2 + .25 * Math.abs(Math.sin(now / 700 + x + y))})`; g.fillRect(x * C + 40, y * C + 38, 6, 6); }
      }
      g.lineJoin = g.lineCap = 'round';
      const line = () => { g.beginPath(); s.path.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](mid(x), mid(y))); g.stroke(); };
      g.strokeStyle = 'rgba(123,92,255,.4)'; g.lineWidth = C * .72; line(); g.strokeStyle = '#0b0d28'; g.lineWidth = C * .58; line();
      g.strokeStyle = '#38e1ff'; g.lineWidth = 3; g.setLineDash([6, 18]); g.lineDashOffset = -now / 30; line(); g.setLineDash([]);
      const [ex, ey] = s.path[s.path.length - 2], cx = mid(ex), cy = mid(ey), glow = 16 + 6 * Math.sin(now / 300);
      g.shadowColor = '#43f5a8'; g.shadowBlur = glow; poly(g, [cx, cy - 24, cx + 17, cy, cx, cy + 20, cx - 17, cy], '#43f5a8'); g.shadowBlur = 0; poly(g, [cx, cy - 24, cx + 17, cy, cx, cy], '#b8ffe0');
      for (const t of s.towers) {
        const x = mid(t.x), y = mid(t.y), col = COL[t.type], an = t.aim ? Math.atan2(t.aim[1] - t.y, t.aim[0] - t.x) : now / 900;
        hex(x, y + 9, 25, '#070a1e'); hex(x, y + 3, 24, '#3a4690'); hex(x, y, 19, '#232d68');
        g.save(); g.translate(x, y - 6); g.shadowColor = col; g.shadowBlur = 12;
        if (t.type === 'frost') { g.rotate(now / 700); for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); box(g, -3, -19, 6, 38, 3, col); } }
        else { g.rotate(an); const recoil = t.wait > G.TOWERS[t.type].cd - 4 ? 4 : 0; box(g, -recoil, t.type === 'cannon' ? -7 : -4, t.type === 'cannon' ? 24 : 25, t.type === 'cannon' ? 14 : 8, 3, col); g.fillStyle = '#e9f6ff'; g.beginPath(); g.arc(0, 0, t.type === 'cannon' ? 12 : 10, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); }
        g.restore(); g.shadowBlur = 0;
        for (let i = 0; i < t.lv; i++) box(g, x - 15 + i * 11, y + 17, 8, 5, 2, '#ffc857');
      }
      for (const f of s.foes) {
        const [px, py] = G.pos(s, f), x = mid(px), y = mid(py) + Math.sin(now / 140 + f.max + f.d * 3) * 2, col = { drone: '#ff5a8c', runner: '#ffb648', tank: '#a878ff', boss: '#ff3b4f' }[f.type], r = { drone: 13, runner: 11, tank: 17, boss: 24 }[f.type];
        g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x, y + r, r, r * .35, 0, 0, 7); g.fill();
        g.shadowColor = f.slow ? '#b9f3ff' : col; g.shadowBlur = 10;
        if (f.type === 'tank') { box(g, x - r, y - r * .8, r * 2, r * 1.6, 5, col); box(g, x - r, y - r, r * 2, 6, 2, '#41307a'); box(g, x - r, y + r - 6, r * 2, 6, 2, '#41307a'); }
        else if (f.type === 'runner') poly(g, [x, y - r - 3, x + r, y + r, x, y + r * .45, x - r, y + r], col);
        else if (f.type === 'boss') { hex(x, y, r, col); poly(g, [x - 14, y - 16, x - 7, y - 30, x, y - 20, x + 7, y - 30, x + 14, y - 16], '#ffc857'); }
        else { poly(g, [x, y - r, x + r, y, x, y + r, x - r, y], col); const flap = Math.sin(now / 60) * 4; poly(g, [x - r, y, x - r - 9, y - 6 + flap, x - r - 2, y + 4], '#ffd0dd'); poly(g, [x + r, y, x + r + 9, y - 6 + flap, x + r + 2, y + 4], '#ffd0dd'); }
        g.shadowBlur = 0; g.fillStyle = '#fff'; g.fillRect(x - 5, y - 3, 3, 4); g.fillRect(x + 2, y - 3, 3, 4);
        box(g, x - 17, y - r - 11, 34, 5, 2, '#2b0f1c'); box(g, x - 17, y - r - 11, 34 * Math.max(0, f.hp / f.max), 5, 2, '#43f5a8');
      }
      for (const q of s.shots) { const k = q.age / 6, x1 = mid(q.x), y1 = mid(q.y) - 6, x2 = mid(q.tx), y2 = mid(q.ty), col = COL[q.type]; g.shadowColor = col; g.shadowBlur = 12; if (q.type === 'cannon') { g.fillStyle = col; g.beginPath(); g.arc(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k - Math.sin(k * Math.PI) * 30, 6, 0, 7); g.fill(); } else { g.strokeStyle = col; g.lineWidth = q.type === 'frost' ? 5 : 3; g.globalAlpha = 1 - k; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1; } g.shadowBlur = 0; }
      for (const b of s.booms) { const x = mid(b.x), y = mid(b.y), k = b.age / 12; g.globalAlpha = 1 - k; g.strokeStyle = '#ffc857'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 8 + k * 30, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff2c9' : '#ff7a59'; g.fillRect(x + Math.cos(i * .785) * k * 34 - 2, y + Math.sin(i * .785) * k * 34 - 2, 5, 5); } g.globalAlpha = 1; }
      const w = sel && s.towers.find((t) => t.x === sel[0] && t.y === sel[1]);
      if (w) { g.strokeStyle = COL[w.type]; g.fillStyle = 'rgba(56,225,255,.08)'; g.lineWidth = 2; g.beginPath(); g.arc(mid(w.x), mid(w.y), (G.TOWERS[w.type].range + (w.lv - 1) * .25) * C, 0, 7); g.fill(); g.stroke(); }
      if (keyed) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(cur[0] * C + 2, cur[1] * C + 2, C - 4, C - 4); }
      box(g, 6, 6, W - 12, 34, 10, 'rgba(6,9,30,.82)'); g.font = '700 15px Sora,sans-serif'; g.textAlign = 'center';
      [['♥ ' + s.lives, '#ff6d8a'], ['⚡ ' + s.energy, '#ffc857'], ['Wave ' + s.wave + '/' + G.WAVES, '#fff'], [num(G.tdScore(s)), '#38e1ff']].forEach(([t, col], i) => { g.fillStyle = col; g.fillText(t, W * (i + .5) / 4, 29); });
    }
    panel(); menu('defense', (opts, m) => start(opts, m));
    loop(cv, step, draw);
  }
  VIEWS.racing = () => { setTimeout(() => document.getElementById('cv3') && racing(), 0); return shell('racing'); };
  VIEWS.defense = () => { setTimeout(() => document.getElementById('cv3') && defense(), 0); return shell('defense'); };
  const classic = VIEWS.games;
  VIEWS.games = () => {
    const out = classic(); if (out.includes('id="cv"')) return out;
    const feature = (g, img) => `<a class="card feature" href="#${g}" style="background-image:linear-gradient(180deg,rgba(5,8,24,.1),rgba(5,8,24,.94) 78%),url(img/${img}.jpg)"><span class="pill ok">${INFO[g].tag}</span><h2>${INFO[g].title}</h2><p class="small">${INFO[g].goal}</p><span class="btn pri">Play now</span></a>`;
    return head('Games') + `<div class="grid two">${feature('racing', 'city')}${feature('defense', 'circuit')}</div><h2 style="margin:20px 0 8px">Quick classics</h2>` + out.replace(/<div class="head">.*?<\/div>/, '');
  };
});
