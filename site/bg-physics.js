// Snooker and carrom (a small disc physics table), and the board-game lobby on the Games screen.
(() => {
  const Core = window.BoardCore, G = window.BoardGames, R = window.BoardRoom, { rr, disc, wood, shade, sfx, buzz, TAU } = R;
  // ---------- physics, in table units (the table is 100 wide) ----------
  function step(T, dt, ev) {
    const live = T.balls.filter((b) => !b.out);
    for (const b of live) {
      const v = Math.hypot(b.vx, b.vy); if (!v) continue;
      const nv = Math.max(0, v - (T.friction + v * T.drag) * dt); b.vx *= nv / v; b.vy *= nv / v; b.x += b.vx * dt; b.y += b.vy * dt;
      for (const [px, py] of T.pockets) if (Math.hypot(b.x - px, b.y - py) < T.pocket) { b.out = true; b.vx = b.vy = 0; b.sink = [px, py]; ev.potted.push(b); sfx.pot(); buzz(30); }
      if (b.out) continue;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * T.bounce; } if (b.x > T.w - b.r) { b.x = T.w - b.r; b.vx = -Math.abs(b.vx) * T.bounce; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * T.bounce; } if (b.y > T.h - b.r) { b.y = T.h - b.r; b.vy = -Math.abs(b.vy) * T.bounce; }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j]; if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r; if (d >= min || !d) continue;
      const nx = dx / d, ny = dy / d, push = (min - d) / (a.m + b.m); a.x -= nx * push * b.m; a.y -= ny * push * b.m; b.x += nx * push * a.m; b.y += ny * push * a.m;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue;
      const imp = (1.95 * rel) / (a.m + b.m); a.vx -= imp * b.m * nx; a.vy -= imp * b.m * ny; b.vx += imp * a.m * nx; b.vy += imp * a.m * ny;
      if (!ev.first && (a.cue || b.cue)) ev.first = a.cue ? b : a;
      if (rel > 12) sfx.hit(rel / 900);
    }
    return live.some((b) => !b.out && (b.vx || b.vy));
  }
  const ball = (x, y, r, o) => ({ x, y, r, m: r * r, vx: 0, vy: 0, out: false, ...o });
  const free = (T, x, y, r, skip) => T.balls.every((b) => b === skip || b.out || Math.hypot(b.x - x, b.y - y) >= b.r + r + 0.05);
  const clear = (T, ax, ay, bx, by, r, skip) => T.balls.every((b) => { if (b.out || skip.includes(b)) return true; const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * k - b.x, ay + dy * k - b.y) >= b.r + r; });
  // Computer player: find the easiest target and pocket, then miss by a little.
  function plan(T, cue, targets, miss = 0.035) {
    let best = null;
    for (const b of targets) for (const [px, py] of T.pockets) {
      const tp = Math.hypot(px - b.x, py - b.y), ux = (px - b.x) / tp, uy = (py - b.y) / tp, gx = b.x - ux * (b.r + cue.r), gy = b.y - uy * (b.r + cue.r), cg = Math.hypot(gx - cue.x, gy - cue.y);
      const cut = ((gx - cue.x) * ux + (gy - cue.y) * uy) / (cg || 1); if (cut < 0.2) continue;
      const open = clear(T, cue.x, cue.y, gx, gy, cue.r * 0.95, [cue, b]) && clear(T, b.x, b.y, px, py, b.r * 0.95, [cue, b]);
      const score = (cut * cut * (open ? 1 : 0.12)) / (1 + (tp + cg) / 60);
      if (!best || score > best.score) best = { score, angle: Math.atan2(gy - cue.y, gx - cue.x), speed: Math.min(T.max, 60 + (tp / Math.max(cut, 0.35) + cg) * 1.35) };
    }
    if (!best && targets[0]) best = { angle: Math.atan2(targets[0].y - cue.y, targets[0].x - cue.x), speed: T.max * 0.55 };
    return best && { angle: best.angle + (Math.random() - 0.5) * miss, speed: best.speed * (0.93 + Math.random() * 0.14) };
  }
  // Drag back from anywhere and let go, like a catapult.
  function aimer(ctx, T, cue, ready, shoot) {
    const aim = { from: null, angle: 0, power: 0 };
    ctx.on('pointerdown', (e) => { if (!ready()) return; aim.from = ctx.at(e); aim.power = 0; try { ctx.canvas.setPointerCapture(e.pointerId); } catch { /* not supported */ } });
    ctx.on('pointermove', (e) => { if (!aim.from) return; const [x, y] = ctx.at(e), dx = aim.from[0] - x, dy = aim.from[1] - y; aim.angle = Math.atan2(dy, dx); aim.power = Math.min(1, Math.hypot(dx, dy) / 140); });
    const end = () => { if (!aim.from) return; const p = aim.power; aim.from = null; aim.power = 0; if (p > 0.07 && ready()) shoot(aim.angle, 25 + p * (T.max - 25)); };
    ctx.on('pointerup', end); ctx.on('pointercancel', () => { aim.from = null; aim.power = 0; });
    return aim;
  }
  function guide(x, T, cue, aim, k) {
    if (!aim.power) return;
    const ux = Math.cos(aim.angle), uy = Math.sin(aim.angle); let t = 0, hit = null;
    while (t < 200) { t += 0.6; const px = cue.x + ux * t, py = cue.y + uy * t; if (px < cue.r || px > T.w - cue.r || py < cue.r || py > T.h - cue.r) break; hit = T.balls.find((b) => b !== cue && !b.out && Math.hypot(b.x - px, b.y - py) < b.r + cue.r); if (hit) break; }
    const gx = cue.x + ux * t, gy = cue.y + uy * t;
    x.save(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1.5; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(cue.x * k, cue.y * k); x.lineTo(gx * k, gy * k); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(gx * k, gy * k, cue.r * k, 0, TAU); x.stroke();
    if (hit) { const a = Math.atan2(hit.y - gy, hit.x - gx); x.strokeStyle = '#ffd36b'; x.beginPath(); x.moveTo(hit.x * k, hit.y * k); x.lineTo((hit.x + Math.cos(a) * 16) * k, (hit.y + Math.sin(a) * 16) * k); x.stroke(); }
    x.restore();
  }
  const power = (x, w, h, p) => { if (!p) return; const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#43f5a8'); g.addColorStop(0.6, '#ffc857'); g.addColorStop(1, '#ff4d6d'); x.fillStyle = 'rgba(0,0,0,.55)'; rr(x, w * 0.15, h - 13, w * 0.7, 8, 4); x.fill(); x.fillStyle = g; rr(x, w * 0.15, h - 13, w * 0.7 * p, 8, 4); x.fill(); };
  const TWO = [['🤖 Play the computer', 'ai'], ['👥 Two players, one phone', 'duo']];

  // ---------- snooker ----------
  const HUE = { cue: '#f8f5e8', red: '#d11f34', yellow: '#ffd21f', green: '#12995a', brown: '#8a4b1d', blue: '#1e63e9', pink: '#ff86b0', black: '#17171f' };
  const SPOT = { yellow: [66, 143], green: [34, 143], brown: [50, 143], blue: [50, 90], pink: [50, 52], black: [50, 17] };
  function snookerTable() {
    const balls = [ball(58, 150, 2.4, { kind: 'cue', cue: true })];
    for (let row = 0; row < 5; row++) for (let i = 0; i <= row; i++) balls.push(ball(50 + (i - row / 2) * 4.9, 47 - row * 4.3, 2.4, { kind: 'red' }));
    for (const [kind, [x, y]] of Object.entries(SPOT)) balls.push(ball(x, y, 2.4, { kind }));
    return { w: 100, h: 180, balls, pockets: [[1, 1], [99, 1], [-1, 90], [101, 90], [1, 179], [99, 179]], pocket: 4.6, friction: 17, drag: 0.32, bounce: 0.82, max: 330 };
  }
  const snookerBed = (x, w, h, m, k) => {
    wood(x, 0, 0, w + 2 * m, h + 2 * m, '#6b3314', 40);
    x.save(); x.translate(m, m);
    const g = x.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, h * 0.75); g.addColorStop(0, '#1fae6c'); g.addColorStop(1, '#075232'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#0a6a40'; x.lineWidth = 5; x.strokeRect(-2, -2, w + 4, h + 4);
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, 143 * k); x.lineTo(w, 143 * k); x.stroke(); x.beginPath(); x.arc(50 * k, 143 * k, 16 * k, 0, Math.PI); x.stroke();
    x.restore();
  };
  const holes = (x, T, m, k, r) => T.pockets.forEach(([a, b]) => { const g = x.createRadialGradient(m + a * k, m + b * k, 1, m + a * k, m + b * k, r * k); g.addColorStop(0, '#000'); g.addColorStop(0.75, '#08050a'); g.addColorStop(0.82, '#d9ad52'); g.addColorStop(1, '#6e4a12'); x.fillStyle = g; x.beginPath(); x.arc(m + a * k, m + b * k, r * k, 0, TAU); x.fill(); });
  G.snooker = {
    name: 'Snooker', color: '#1fc47a', tag: 'Reds and colours · real cushions', modes: TWO, help: 'Drag back anywhere and release to shoot. Pot a red, then a colour. Short, simplified rules: fouls give the other player points.',
    cover: (x, w, h) => {
      x.clearRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#1fae6c'); g.addColorStop(1, '#064a2c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.save(); x.translate(w * 0.1, h * 0.95); x.rotate(-0.55); const c = x.createLinearGradient(0, 0, w * 0.55, 0); c.addColorStop(0, '#3a1d0c'); c.addColorStop(0.9, '#e9c383'); c.addColorStop(1, '#5ad'); x.fillStyle = c; x.fillRect(0, -7, w * 0.52, 14); x.restore();
      disc(x, w * 0.56, h * 0.58, h * 0.085, HUE.cue); for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) disc(x, w * 0.68 + row * h * 0.09, h * 0.36 + (i - row / 2) * h * 0.115, h * 0.056, HUE.red);
      [['black', 0.18, 0.2], ['blue', 0.34, 0.34], ['pink', 0.45, 0.18], ['yellow', 0.16, 0.48]].forEach(([n, a, b]) => disc(x, w * a, h * b, h * 0.062, HUE[n]));
    },
    play: (ctx) => {
      const { x } = ctx, m = 12, size = ctx.size(1.74), k = Math.min((size.w - 2 * m) / 100, (size.h - 2 * m) / 180), w = 100 * k, h = 180 * k, mx = (size.w - w) / 2 - m, vs = ctx.mode === 'ai';
      const T = snookerTable(), cue = T.balls[0]; let s = Core.Snooker.start(), moving = false, ev = null, ended = false, last = 0;
      const names = vs ? ['You', 'Computer'] : ['Player 1', 'Player 2'];
      const info = () => ctx.players(names.map((n, i) => [n, i ? '#ff7ac8' : '#38e1ff', `<span style="font-size:18px;color:#ffd98a">${s.score[i]}</span>`]), s.turn);
      const tell = (pre = '') => ctx.say(`${pre}${names[s.turn]}: ${s.phase === 'red' ? 'pot a red' : s.phase === 'colour' ? 'now pot a colour' : 'pot the ' + Core.Snooker.on(s)[0]} · ${s.reds} reds left`);
      const spot = (b) => { let [px, py] = b.kind === 'cue' ? [58, 150] : SPOT[b.kind]; for (let i = 0; i < 60 && !free(T, px, py, b.r, b); i++) py += b.kind === 'cue' ? 0.6 : -1.1; Object.assign(b, { x: px, y: py, out: false, vx: 0, vy: 0 }); };
      const shoot = (angle, speed) => { moving = true; ev = { potted: [], first: null }; cue.vx = Math.cos(angle) * speed; cue.vy = Math.sin(angle) * speed; sfx.hit(0.18); buzz(20); };
      const bot = () => vs && s.turn === 1;
      const think = () => ctx.later(() => { const on = Core.Snooker.on(s), t = plan(T, cue, T.balls.filter((b) => !b.out && on.includes(b.kind))); if (t) shoot(t.angle, t.speed); }, 900);
      const settle = () => {
        moving = false;
        const res = Core.Snooker.judge(s, ev.first?.kind || null, ev.potted.map((b) => b.kind)); s = res.state;
        ev.potted.filter((b) => b.kind !== 'cue' && res.respot.includes(b.kind)).forEach(spot); if (cue.out) spot(cue);
        info();
        if (res.over) { ended = true; const win = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1; return ctx.over(win < 0 ? 'Draw' : `${names[win]} ${names[win] === 'You' ? 'win' : 'wins'}!`, win >= 0 && !(vs && win === 1)); }
        tell(res.foul ? `Foul, +${res.points} to opponent. ` : res.points ? `+${res.points}! ` : '');
        if (bot()) think();
      };
      const aim = aimer(ctx, T, cue, () => !moving && !ended && !bot(), shoot);
      info(); tell();
      ctx.frame((t) => {
        if (moving) { const dt = Math.min(0.03, last ? (t - last) / 1000 : 0.016); let going = true; for (let i = 0; i < 6 && going; i++) going = step(T, dt / 6, ev); if (!going) settle(); }
        last = t;
        x.clearRect(0, 0, size.w, size.h); x.save(); x.translate(mx, 0); snookerBed(x, w, h, m, k); holes(x, T, m, k, 4.6);
        x.save(); x.translate(m, m);
        for (const b of T.balls) if (!b.out) disc(x, b.x * k, b.y * k, b.r * k, HUE[b.kind]);
        if (!moving && !bot()) {
          guide(x, T, cue, aim, k);
          if (aim.power) { x.save(); x.translate(cue.x * k, cue.y * k); x.rotate(aim.angle); const back = (cue.r + 2 + aim.power * 16) * k, c = x.createLinearGradient(-back - 70 * k, 0, -back, 0); c.addColorStop(0, '#2b1207'); c.addColorStop(0.95, '#f0cd91'); c.addColorStop(1, '#4fb6ff'); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 8; x.shadowOffsetY = 5; x.fillStyle = c; x.beginPath(); x.moveTo(-back, -0.6 * k); x.lineTo(-back - 70 * k, -1.5 * k); x.lineTo(-back - 70 * k, 1.5 * k); x.lineTo(-back, 0.6 * k); x.fill(); x.restore(); }
          else { x.strokeStyle = `rgba(255,255,255,${0.4 + 0.3 * Math.sin(t / 220)})`; x.lineWidth = 2; x.beginPath(); x.arc(cue.x * k, cue.y * k, (cue.r + 1.6) * k, 0, TAU); x.stroke(); }
        }
        x.restore(); x.restore(); power(x, size.w, size.h, aim.power);
      });
    },
  };

  // ---------- carrom ----------
  const COIN = ['#f3dcae', '#3a2b2b'];
  function carromTable() {
    const balls = [ball(50, 83.5, 4, { cue: true, kind: 'striker' }), ball(50, 50, 2.9, { kind: 'queen' })];
    const ring = (n, d, off, first) => { for (let i = 0; i < n; i++) { const a = off + (i * TAU) / n; balls.push(ball(50 + Math.cos(a) * d, 50 + Math.sin(a) * d, 2.9, { kind: (i + first) % 2 })); } };
    ring(6, 5.9, 0, 0); ring(12, 11.8, 0, 0);
    balls[0].m *= 1.6;
    return { w: 100, h: 100, balls, pockets: [[3.6, 3.6], [96.4, 3.6], [3.6, 96.4], [96.4, 96.4]], pocket: 4.6, friction: 30, drag: 0.55, bounce: 0.72, max: 310 };
  }
  const carromBed = (x, w, m, k) => {
    wood(x, 0, 0, w + 2 * m, w + 2 * m, '#4a2009', 36); wood(x, m, m, w, w, '#e8c58b', 30);
    x.save(); x.translate(m, m); x.strokeStyle = '#5b2b12'; x.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      x.save(); x.translate(w / 2, w / 2); x.rotate((i * Math.PI) / 2); x.translate(-w / 2, -w / 2);
      x.beginPath(); x.moveTo(20 * k, 81 * k); x.lineTo(80 * k, 81 * k); x.moveTo(20 * k, 86 * k); x.lineTo(80 * k, 86 * k); x.stroke();
      for (const a of [20, 80]) { x.fillStyle = '#c3362b'; x.beginPath(); x.arc(a * k, 83.5 * k, 2.4 * k, 0, TAU); x.fill(); x.stroke(); }
      x.beginPath(); x.moveTo(11 * k, 89 * k); x.lineTo(30 * k, 70 * k); x.stroke();
      x.restore();
    }
    x.beginPath(); x.arc(w / 2, w / 2, 16 * k, 0, TAU); x.stroke(); x.fillStyle = 'rgba(195,54,43,.3)'; x.beginPath(); x.arc(w / 2, w / 2, 3.4 * k, 0, TAU); x.fill(); x.stroke();
    x.restore();
  };
  const coin = (x, b, k) => {
    const color = b.kind === 'queen' ? '#e8294a' : b.kind === 'striker' ? '#e9f4ff' : COIN[b.kind];
    disc(x, b.x * k, b.y * k, b.r * k, color); x.strokeStyle = b.kind === 'striker' ? '#2b7dff' : b.kind === 1 ? 'rgba(255,255,255,.3)' : 'rgba(80,40,10,.45)'; x.lineWidth = 1.2;
    for (const f of b.kind === 'striker' ? [0.75, 0.4] : [0.6]) { x.beginPath(); x.arc(b.x * k, b.y * k, b.r * k * f, 0, TAU); x.stroke(); }
  };
  G.carrom = {
    name: 'Carrom', color: '#ffa63d', tag: 'Striker, coins and the queen', modes: TWO, help: 'Slide to place the striker, then drag back and release. White plays from the bottom, black from the top. Cover the red queen.',
    cover: (x, w, h) => { x.clearRect(0, 0, w, h); x.save(); x.translate((w - h) / 2, 0); wood(x, 0, 0, h, h, '#4a2009'); const m = h * 0.05, k = (h - 2 * m) / 100; carromBed(x, h - 2 * m, m, k); x.translate(m, m); const T = carromTable(); holes(x, T, 0, k, 4.6); T.balls.forEach((b) => coin(x, b, k)); x.restore(); },
    play: (ctx) => {
      const { x } = ctx, m = 13, size = ctx.size(1.04), k = (size.w - 2 * m) / 100, w = 100 * k, vs = ctx.mode === 'ai';
      const T = carromTable(), striker = T.balls[0]; let s = Core.Carrom.start(), moving = false, ev = null, ended = false, last = 0;
      const names = vs ? ['You', 'Computer'] : ['White', 'Black'];
      const bot = () => vs && s.turn === 1;
      const info = () => ctx.players(names.map((n, i) => [n, i ? '#8b6cff' : '#f3dcae', `${9 - s.left[i]}/9 pocketed${s.holder === i ? ' · 👑' : ''}`]), s.turn);
      const tell = (pre = '') => ctx.say(`${pre}${names[s.turn]} (${s.turn ? 'black' : 'white'}) to strike`);
      const place = (px) => { striker.y = s.turn ? 16.5 : 83.5; striker.x = px; striker.out = false; striker.vx = striker.vy = 0; };
      const slider = () => { ctx.buttons(bot() ? '' : '<input type="range" min="24" max="76" value="50" aria-label="Striker position" style="width:min(420px,88%);accent-color:#ffa63d">'); const el = document.querySelector('#bg-room input[type=range]'); el?.addEventListener('input', () => !moving && place(+el.value)); };
      const put = (kind) => { const b = T.balls.find((c) => c.out && c.kind === kind); if (!b) return; let px = 50, py = 50; for (let i = 0; i < 80 && !free(T, px, py, b.r, b); i++) { px = 50 + Math.cos(i * 2.4) * (1 + i * 0.3); py = 50 + Math.sin(i * 2.4) * (1 + i * 0.3); } Object.assign(b, { x: px, y: py, out: false }); };
      const shoot = (angle, speed) => {
        if (!free(T, striker.x, striker.y, striker.r, striker)) return ctx.say('Move the striker: it is touching a coin');
        moving = true; ev = { potted: [], first: null }; striker.vx = Math.cos(angle) * speed; striker.vy = Math.sin(angle) * speed; sfx.hit(0.18); buzz(20);
      };
      const think = () => ctx.later(() => {
        const mine = T.balls.filter((b) => !b.out && b.kind === 1), targets = mine.length > 1 || s.queen !== 'board' ? mine : [...mine, ...T.balls.filter((b) => !b.out && b.kind === 'queen')];
        let best = null;
        for (let px = 24; px <= 76; px += 4) { place(px); if (!free(T, px, striker.y, striker.r, striker)) continue; for (const b of targets) { const t = plan(T, striker, [b], 0.09); if (!t) continue; const [pk] = T.pockets.slice().sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.y) - Math.hypot(q[0] - b.x, q[1] - b.y)); const straight = 1 - Math.abs(Math.atan2(pk[1] - b.y, pk[0] - b.x) - Math.atan2(b.y - striker.y, b.x - px)) / Math.PI; if (!best || straight > best.q) best = { q: straight, px, ...t }; } }
        if (!best) return shoot(Math.PI / 2, 200);
        place(best.px); ctx.later(() => shoot(best.angle, best.speed), 450);
      }, 700);
      const settle = () => {
        moving = false;
        const res = Core.Carrom.judge(s, ev.potted.map((b) => b.kind)); s = res.state; res.back.forEach(put); info();
        if (res.winner !== null) { ended = true; return ctx.over(`${names[res.winner]} ${names[res.winner] === 'You' ? 'win' : 'wins'}!`, !(vs && res.winner === 1)); }
        place(50); slider(); tell(res.foul ? 'Foul: striker pocketed. ' : res.again ? 'Nice! Go again. ' : ''); if (bot()) think();
      };
      const aim = aimer(ctx, T, striker, () => !moving && !ended && !bot(), shoot);
      info(); slider(); tell();
      ctx.frame((t) => {
        if (moving) { const dt = Math.min(0.03, last ? (t - last) / 1000 : 0.016); let going = true; for (let i = 0; i < 6 && going; i++) going = step(T, dt / 6, ev); if (!going) settle(); }
        last = t;
        x.clearRect(0, 0, size.w, size.h); carromBed(x, w, m, k); holes(x, T, m, k, 4.6);
        x.save(); x.translate(m, m);
        for (const b of T.balls) if (!b.out) coin(x, b, k);
        if (!moving && !bot()) { guide(x, T, striker, aim, k); if (!aim.power) { x.strokeStyle = `rgba(43,125,255,${0.5 + 0.4 * Math.sin(t / 220)})`; x.lineWidth = 2; x.beginPath(); x.arc(striker.x * k, striker.y * k, (striker.r + 1.5) * k, 0, TAU); x.stroke(); } }
        x.restore(); power(x, size.w, size.h, aim.power);
      });
    },
  };
  R.sim = { step, snookerTable, carromTable, plan };

  // ---------- lobby on the Games screen ----------
  const ORDER = ['ludo', 'chess', 'snooker', 'carrom', 'draughts', 'snakes'];
  const view = document.getElementById('view');
  new MutationObserver(() => {
    const head = view.querySelector('.head');
    if (document.body.dataset.route !== 'games' || !head || view.querySelector('.bg-lobby')) return;
    head.insertAdjacentHTML('afterend', `<div class="sh"><div><span class="eb">PLAY TOGETHER</span><h2>Board and table games</h2></div></div><div class="bg-lobby">${ORDER.map((id) => `<button type="button" class="bg-card" data-board="${id}" style="--c:${G[id].color}"><canvas width="400" height="300" aria-hidden="true"></canvas><div><b>${G[id].name}</b><span>${G[id].tag}</span><em>PLAY</em></div></button>`).join('')}</div><div class="sh"><div><span class="eb">ARCADE</span><h2>Solo games</h2></div></div>`);
    view.querySelectorAll('[data-board]').forEach((b) => G[b.dataset.board].cover(b.querySelector('canvas').getContext('2d'), 400, 300));
  }).observe(view, { childList: true });
  view.addEventListener('click', (e) => { const b = e.target.closest('[data-board]'); if (b) R.open(b.dataset.board); });
  addEventListener('hashchange', R.close);
})();
