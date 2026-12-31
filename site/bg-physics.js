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
  const STEP = 1 / 360;
  // Advance by whole fixed steps, so a shot plays out identically whatever the screen's frame rate.
  const runner = () => { let acc = 0, last = 0; return (T, t, moving, ev) => { const dt = Math.min(0.05, last ? Math.max(0, (t - last) / 1000) : 0.016); last = t; if (!moving) { acc = 0; return true; } acc += dt; while (acc >= STEP) { acc -= STEP; if (!step(T, STEP, ev)) { acc = 0; return false; } } return true; }; };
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
  function aimer(ctx, T, cue, ready, shoot, tap) {
    const aim = { from: null, angle: 0, power: 0 };
    ctx.on('pointerdown', (e) => { if (!ready()) return; aim.from = ctx.at(e); aim.power = 0; try { ctx.canvas.setPointerCapture(e.pointerId); } catch { /* not supported */ } });
    ctx.on('pointermove', (e) => { if (!aim.from) return; const [x, y] = ctx.at(e), dx = aim.from[0] - x, dy = aim.from[1] - y; aim.angle = Math.atan2(dy, dx); aim.power = Math.min(1, Math.hypot(dx, dy) / 140); });
    const end = () => { if (!aim.from) return; const p = aim.power, at = aim.from; aim.from = null; aim.power = 0; if (p > 0.07 && ready()) shoot(aim.angle, 25 + p * (T.max - 25)); else if (p <= 0.07 && ready()) tap?.(at); };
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
  // A lit table: polished rails with sight diamonds, cushions and felt.
  const table = (x, T, w, h, m, k, felt, rail) => {
    wood(x, 0, 0, w + 2 * m, h + 2 * m, rail, 46);
    const edge = x.createLinearGradient(0, 0, w + 2 * m, h + 2 * m); edge.addColorStop(0, 'rgba(255,235,190,.45)'); edge.addColorStop(0.5, 'rgba(0,0,0,.15)'); edge.addColorStop(1, 'rgba(0,0,0,.55)'); x.strokeStyle = edge; x.lineWidth = 3; rr(x, 1.5, 1.5, w + 2 * m - 3, h + 2 * m - 3, 10); x.stroke();
    x.save(); x.translate(m, m);
    x.fillStyle = felt[2]; x.fillRect(-5, -5, w + 10, h + 10);
    const g = x.createRadialGradient(w / 2, h * 0.42, 8, w / 2, h / 2, h * 0.72); g.addColorStop(0, felt[0]); g.addColorStop(1, felt[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < h; i += 4) x.fillRect(0, i, w, 1);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.strokeRect(0, 0, w, h);
    x.restore();
    x.fillStyle = '#ffe3a1';
    const dot = (a, b) => { x.beginPath(); x.moveTo(a, b - 2.6); x.lineTo(a + 2.6, b); x.lineTo(a, b + 2.6); x.lineTo(a - 2.6, b); x.fill(); };
    for (const f of [0.25, 0.5, 0.75]) { dot(m + w * f, m / 2); dot(m + w * f, h + m * 1.5); }
    for (const f of [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) { dot(m / 2, m + h * f); dot(w + m * 1.5, m + h * f); }
  };
  const stick = (x, cue, aim, k) => {
    x.save(); x.translate(cue.x * k, cue.y * k); x.rotate(aim.angle);
    const back = (cue.r + 2 + aim.power * 16) * k, c = x.createLinearGradient(-back - 75 * k, 0, -back, 0); c.addColorStop(0, '#120703'); c.addColorStop(0.3, '#7a1f2e'); c.addColorStop(0.34, '#e8c27a'); c.addColorStop(0.95, '#f6dca6'); c.addColorStop(0.955, '#ffffff'); c.addColorStop(1, '#2f9fe8');
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 9; x.shadowOffsetY = 7; x.fillStyle = c; x.beginPath(); x.moveTo(-back, -0.6 * k); x.lineTo(-back - 75 * k, -1.6 * k); x.lineTo(-back - 75 * k, 1.6 * k); x.lineTo(-back, 0.6 * k); x.fill(); x.restore();
  };
  const snookerBed = (x, w, h, m, k) => {
    table(x, null, w, h, m, k, ['#25bd77', '#07563a', '#0a6a40'], '#6b3314');
    x.save(); x.translate(m, m);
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
      const T = snookerTable(), cue = T.balls[0]; let s = Core.Snooker.start(), moving = false, ev = null, ended = false; const run = runner();
      const names = ctx.names(['Player 1', 'Player 2']), away = () => !ctx.mine(s.turn);
      const info = () => ctx.players(names.map((n, i) => [n, i ? '#ff7ac8' : '#38e1ff', `<span style="font-size:18px;color:#ffd98a">${s.score[i]}</span>`]), s.turn);
      const tell = (pre = '') => ctx.say(`${pre}${names[s.turn]}: ${s.phase === 'red' ? 'pot a red' : s.phase === 'colour' ? 'now pot a colour' : 'pot the ' + Core.Snooker.on(s)[0]} · ${s.reds} reds left`);
      const spot = (b) => { let [px, py] = b.kind === 'cue' ? [58, 150] : SPOT[b.kind]; for (let i = 0; i < 60 && !free(T, px, py, b.r, b); i++) py += b.kind === 'cue' ? 0.6 : -1.1; Object.assign(b, { x: px, y: py, out: false, vx: 0, vy: 0 }); };
      const shoot = (angle, speed) => { if (!away()) ctx.send({ a: angle, s: speed }); moving = true; ev = { potted: [], first: null }; cue.vx = Math.cos(angle) * speed; cue.vy = Math.sin(angle) * speed; sfx.hit(0.18); buzz(20); };
      const bot = () => vs && s.turn === 1;
      const think = () => ctx.later(() => { const on = Core.Snooker.on(s), t = plan(T, cue, T.balls.filter((b) => !b.out && on.includes(b.kind))); if (t) shoot(t.angle, t.speed); }, 900);
      const settle = () => {
        moving = false;
        const res = Core.Snooker.judge(s, ev.first?.kind || null, ev.potted.map((b) => b.kind)); s = res.state;
        ev.potted.filter((b) => b.kind !== 'cue' && res.respot.includes(b.kind)).forEach(spot); if (cue.out) spot(cue);
        info();
        if (res.over) { ended = true; return ctx.finish(s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1, names); }
        tell(res.foul ? `Foul, +${res.points} to opponent. ` : res.points ? `+${res.points}! ` : '');
        if (bot()) think();
      };
      const aim = aimer(ctx, T, cue, () => !moving && !ended && !away(), shoot);
      info(); tell();
      ctx.frame((t) => {
        const got = moving || ended || !ctx.net || !away() ? null : ctx.take(() => true);
        if (got) shoot(got.a, got.s);
        if (!run(T, t, moving, ev)) settle();
        x.clearRect(0, 0, size.w, size.h); x.save(); x.translate(mx, 0); snookerBed(x, w, h, m, k); holes(x, T, m, k, 4.6);
        x.save(); x.translate(m, m);
        for (const b of T.balls) if (!b.out) disc(x, b.x * k, b.y * k, b.r * k, HUE[b.kind]);
        if (!moving && !away()) {
          guide(x, T, cue, aim, k);
          if (aim.power) stick(x, cue, aim, k);
          else { x.strokeStyle = `rgba(255,255,255,${0.4 + 0.3 * Math.sin(t / 220)})`; x.lineWidth = 2; x.beginPath(); x.arc(cue.x * k, cue.y * k, (cue.r + 1.6) * k, 0, TAU); x.stroke(); }
        }
        x.restore(); x.restore(); power(x, size.w, size.h, aim.power);
      });
    },
  };

  // ---------- 8 ball pool ----------
  const POOL = ['#f7f4ea', '#f6c318', '#1f55d6', '#d8262f', '#5b2a9e', '#ee7b1c', '#158f4f', '#8e1f2b', '#141418'];
  const poolBall = (x, a, b, r, n) => {
    const color = POOL[n > 8 ? n - 8 : n];
    disc(x, a, b, r, n > 8 ? '#f4f0e4' : color);
    if (n > 8) { x.save(); x.beginPath(); x.arc(a, b, r, 0, TAU); x.clip(); x.fillStyle = color; x.fillRect(a - r, b - r * 0.55, r * 2, r * 1.1); const g = x.createRadialGradient(a - r * 0.4, b - r * 0.45, r * 0.1, a, b, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); x.restore(); }
    if (n) { x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, r * 0.46, 0, TAU); x.fill(); x.fillStyle = '#111'; x.font = `800 ${r * 0.62}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, a, b + r * 0.03); }
    x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(a - r * 0.38, b - r * 0.52, r * 0.22, r * 0.13, -0.6, 0, TAU); x.fill();
  };
  function poolTable() {
    const balls = [ball(50, 135, 3.1, { n: 0, cue: true })], order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    let i = 0; for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) balls.push(ball(50 + (j - row / 2) * 6.32, 54 - row * 5.5, 3.1, { n: order[i++] }));
    return { w: 100, h: 180, balls, pockets: [[1.5, 1.5], [98.5, 1.5], [-1.2, 90], [101.2, 90], [1.5, 178.5], [98.5, 178.5]], pocket: 5.6, friction: 17, drag: 0.32, bounce: 0.84, max: 340 };
  }
  G.pool = {
    name: '8 Ball Pool', color: '#3d8bff', tag: 'Solids, stripes and the black', modes: TWO, help: 'Drag back anywhere and release to shoot. Pot your group, then the 8. After a foul, tap the table to place the cue ball.',
    cover: (x, w, h) => {
      x.clearRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#2b7fe8'); g.addColorStop(1, '#0a2766'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.save(); x.translate(w * 0.06, h * 0.96); x.rotate(-0.5); const c = x.createLinearGradient(0, 0, w * 0.5, 0); c.addColorStop(0, '#3a0d14'); c.addColorStop(0.9, '#f2d39a'); c.addColorStop(1, '#2f9fe8'); x.fillStyle = c; x.fillRect(0, -7, w * 0.46, 14); x.restore();
      [[0.52, 0.62, 0], [0.7, 0.45, 8], [0.82, 0.3, 1], [0.84, 0.58, 11], [0.68, 0.72, 3], [0.55, 0.26, 14], [0.24, 0.3, 5]].forEach(([a, b, n]) => poolBall(x, w * a, h * b, h * 0.095, n));
    },
    play: (ctx) => {
      const { x } = ctx, m = 15, size = ctx.size(1.74), k = Math.min((size.w - 2 * m) / 100, (size.h - 2 * m) / 180), w = 100 * k, h = 180 * k, mx = (size.w - w) / 2 - m, vs = ctx.mode === 'ai';
      const T = poolTable(), cue = T.balls[0]; let s = Core.Pool.start(), moving = false, ev = null, ended = false; const run = runner();
      const names = ctx.names(['Player 1', 'Player 2']), away = () => !ctx.mine(s.turn);
      const tray = (t) => { const g = s.group[t]; if (!g) return 'open table'; const mine = s.on.filter((n) => Core.Pool.kind(n) === g); return (mine.length ? mine : [8]).map((n) => `<i class="pb" style="--b:${POOL[n > 8 ? n - 8 : n]}${n > 8 ? ';--s:#fff' : ''}">${n}</i>`).join(''); };
      const info = () => ctx.players(names.map((n, i) => [n, i ? '#ff7ac8' : '#38e1ff', `<span class="tray">${tray(i)}</span>`]), s.turn);
      const tell = (pre = '') => ctx.say(`${pre}${names[s.turn]}: ${s.breaking ? 'break the rack' : s.group[s.turn] ? (Core.Pool.target(s)[0] === 8 ? 'pot the 8' : `pot ${s.group[s.turn]}s`) : 'pot any ball except the 8'}${s.hand && !away() ? ' · tap to move the cue ball' : ''}`);
      const spot = (b, px, py) => { for (let i = 0; i < 80 && !free(T, px, py, b.r, b); i++) py += py > 90 ? -1.3 : 1.3; Object.assign(b, { x: px, y: py, out: false, vx: 0, vy: 0 }); };
      const shoot = (angle, speed) => { if (!away()) ctx.send({ a: angle, s: speed, x: cue.x, y: cue.y }); moving = true; ev = { potted: [], first: null }; cue.vx = Math.cos(angle) * speed; cue.vy = Math.sin(angle) * speed; sfx.hit(0.18); buzz(20); };
      const bot = () => vs && s.turn === 1;
      const think = () => ctx.later(() => { const on = Core.Pool.target(s), t = plan(T, cue, T.balls.filter((b) => !b.out && on.includes(b.n)), 0.045); if (s.breaking) return shoot(-Math.PI / 2 + (Math.random() - 0.5) * 0.06, 320); if (t) shoot(t.angle, t.speed); }, 900);
      const settle = () => {
        moving = false;
        const res = Core.Pool.judge(s, ev.first ? ev.first.n : null, ev.potted.map((b) => b.n)); s = res.state;
        if (res.winner !== null) { ended = true; info(); ctx.say('Game over'); return ctx.finish(res.winner, names); }
        if (res.respot) spot(T.balls.find((b) => b.n === 8), 50, 43);
        if (cue.out) spot(cue, 50, 135);
        info(); tell(res.foul ? 'Foul! ' : res.again ? 'Nice shot! ' : '');
        if (bot()) think();
      };
      const place = (at) => { if (!s.hand) return; const r = ctx.canvas.getBoundingClientRect(), px = (at[0] - mx - m) / k, py = (at[1] - m) / k; if (r && px > cue.r && px < T.w - cue.r && py > cue.r && py < T.h - cue.r && free(T, px, py, cue.r, cue)) { cue.x = px; cue.y = py; sfx.move(); } };
      const aim = aimer(ctx, T, cue, () => !moving && !ended && !away(), shoot, place);
      info(); tell();
      ctx.frame((t) => {
        const got = moving || ended || !ctx.net || !away() ? null : ctx.take(() => true);
        if (got) { cue.x = got.x; cue.y = got.y; shoot(got.a, got.s); }
        if (!run(T, t, moving, ev)) settle();
        x.clearRect(0, 0, size.w, size.h); x.save(); x.translate(mx, 0); table(x, T, w, h, m, k, ['#2f8ff0', '#0c3584', '#1450ad'], '#4c2010'); holes(x, T, m, k, 5.4);
        x.save(); x.translate(m, m);
        x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 135 * k); x.lineTo(w, 135 * k); x.stroke();
        for (const b of T.balls) if (!b.out) poolBall(x, b.x * k, b.y * k, b.r * k, b.n);
        if (!moving && !away() && !ended) {
          guide(x, T, cue, aim, k);
          if (aim.power) stick(x, cue, aim, k);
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
      const T = carromTable(), striker = T.balls[0]; let s = Core.Carrom.start(), moving = false, ev = null, ended = false; const run = runner();
      const names = ctx.names(['White', 'Black']), away = () => !ctx.mine(s.turn);
      const bot = () => vs && s.turn === 1;
      const info = () => ctx.players(names.map((n, i) => [n, i ? '#8b6cff' : '#f3dcae', `${9 - s.left[i]}/9 pocketed${s.holder === i ? ' · 👑' : ''}`]), s.turn);
      const tell = (pre = '') => ctx.say(`${pre}${names[s.turn]} (${s.turn ? 'black' : 'white'}) to strike`);
      const place = (px) => { striker.y = s.turn ? 16.5 : 83.5; striker.x = px; striker.out = false; striker.vx = striker.vy = 0; };
      const slider = () => { ctx.buttons(away() ? '' : '<input type="range" min="24" max="76" value="50" aria-label="Striker position" style="width:min(420px,88%);accent-color:#ffa63d">'); const el = document.querySelector('#bg-room input[type=range]'); el?.addEventListener('input', () => !moving && place(+el.value)); };
      const put = (kind) => { const b = T.balls.find((c) => c.out && c.kind === kind); if (!b) return; let px = 50, py = 50; for (let i = 0; i < 80 && !free(T, px, py, b.r, b); i++) { px = 50 + Math.cos(i * 2.4) * (1 + i * 0.3); py = 50 + Math.sin(i * 2.4) * (1 + i * 0.3); } Object.assign(b, { x: px, y: py, out: false }); };
      const shoot = (angle, speed) => {
        if (!free(T, striker.x, striker.y, striker.r, striker)) return ctx.say('Move the striker: it is touching a coin');
        if (!away()) ctx.send({ a: angle, s: speed, x: striker.x });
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
        if (res.winner !== null) { ended = true; return ctx.finish(res.winner, names); }
        place(50); slider(); tell(res.foul ? 'Foul: striker pocketed. ' : res.again ? 'Nice! Go again. ' : ''); if (bot()) think();
      };
      const aim = aimer(ctx, T, striker, () => !moving && !ended && !away(), shoot);
      info(); slider(); tell();
      ctx.frame((t) => {
        const got = moving || ended || !ctx.net || !away() ? null : ctx.take(() => true);
        if (got) { place(got.x); shoot(got.a, got.s); }
        if (!run(T, t, moving, ev)) settle();
        x.clearRect(0, 0, size.w, size.h); carromBed(x, w, m, k); holes(x, T, m, k, 4.6);
        x.save(); x.translate(m, m);
        for (const b of T.balls) if (!b.out) coin(x, b, k);
        if (!moving && !away()) { guide(x, T, striker, aim, k); if (!aim.power) { x.strokeStyle = `rgba(43,125,255,${0.5 + 0.4 * Math.sin(t / 220)})`; x.lineWidth = 2; x.beginPath(); x.arc(striker.x * k, striker.y * k, (striker.r + 1.5) * k, 0, TAU); x.stroke(); } }
        x.restore(); power(x, size.w, size.h, aim.power);
      });
    },
  };
  R.sim = { step, snookerTable, carromTable, poolTable, plan };

  // ---------- lobby on the Games screen ----------
  const ORDER = ['pool', 'ludo', 'snooker', 'chess', 'carrom', 'draughts', 'snakes'];
  const view = document.getElementById('view');
  new MutationObserver(() => {
    const head = view.querySelector('.head');
    if (document.body.dataset.route !== 'games' || !head || view.querySelector('.bg-lobby')) return;
    head.insertAdjacentHTML('afterend', `<div class="sh"><div><span class="eb">PLAY TOGETHER</span><h2>Board and table games</h2></div></div><div class="bg-lobby">${ORDER.map((id) => `<button type="button" class="bg-card" data-board="${id}" style="--c:${G[id].color}"><canvas width="400" height="300" aria-hidden="true"></canvas><div><b>${G[id].name}</b><span>${G[id].tag}</span><em>PLAY · ONLINE</em></div></button>`).join('')}</div><div class="sh"><div><span class="eb">ARCADE</span><h2>Solo games</h2></div></div>`);
    view.querySelectorAll('[data-board]').forEach((b) => G[b.dataset.board].cover(b.querySelector('canvas').getContext('2d'), 400, 300));
  }).observe(view, { childList: true });
  view.addEventListener('click', (e) => { const b = e.target.closest('[data-board]'); if (b) R.open(b.dataset.board); });
  addEventListener('hashchange', R.close);
})();
