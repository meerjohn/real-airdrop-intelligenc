// Original artwork, effects and controls for the five games. Everything is drawn in code on a 360 x 600 board.
(() => {
  const A = window.AirdropArcade, TAU = Math.PI * 2;
  const GEMS = ['#8fa0c8', '#38e1ff', '#ff4dc4', '#ffc857', '#43f5a8', '#a878ff', '#ff6b57', '#6f7bb5'];
  const rr = (g, x, y, w, h, r, fill, stroke, lw = 1.5) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
  const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = fill; g.fill(); };
  const poly = (g, p, fill) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); };
  const text = (g, s, x, y, size, col = '#fff', align = 'center', w = 700) => { g.font = `${w} ${size}px Sora,system-ui,sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };
  const glows = new Map();
  function glow(g, x, y, r, col, a = 1) {
    let c = glows.get(col);
    if (!c) { c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), grad = q.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, col); grad.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = grad; q.fillRect(0, 0, 64, 64); glows.set(col, c); }
    g.globalAlpha = a; g.drawImage(c, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
  }
  function sky(g, t, top, mid, accent) {
    const b = g.createLinearGradient(0, 0, 0, 600); b.addColorStop(0, top); b.addColorStop(1, mid); g.fillStyle = b; g.fillRect(0, 0, 360, 600);
    glow(g, 60 + 30 * Math.sin(t / 5000), 120, 200, accent, .22); glow(g, 320, 480 + 30 * Math.cos(t / 6000), 220, '#3a46ff', .2);
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(190,220,255,${.15 + .35 * Math.abs(Math.sin(t / 900 + i))})`; g.fillRect((i * 97) % 360, (i * 173 + t * .006 * (1 + i % 3)) % 600, 1.6, 1.6); }
  }
  const pill = (g, x, y, w, label, value, col = '#fff') => { rr(g, x, y, w, 40, 11, 'rgba(8,12,40,.82)', 'rgba(130,160,255,.3)', 1); text(g, label, x + w / 2, y + 12, 9, '#9fabd8', 'center', 600); text(g, value, x + w / 2, y + 28, 15, col); };
  const bar = (g, x, y, w, k, col) => { rr(g, x, y, w, 8, 4, 'rgba(255,255,255,.12)'); if (k > 0) rr(g, x, y, Math.max(8, w * Math.min(1, k)), 8, 4, col); };
  const keyDir = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------- Block Forge ----------------
  const FX = 16, FY = 82, FC = 41;
  function crystal(g, x, y, s, col, a = 1) {
    g.globalAlpha = a; rr(g, x + 1, y + 1, s - 2, s - 2, s * .2, col);
    poly(g, [x + 3, y + 3, x + s - 3, y + 3, x + s * .72, y + s * .28, x + s * .28, y + s * .28], 'rgba(255,255,255,.5)');
    poly(g, [x + 3, y + s - 3, x + s - 3, y + s - 3, x + s * .72, y + s * .72, x + s * .28, y + s * .72], 'rgba(0,0,0,.28)');
    rr(g, x + s * .28, y + s * .28, s * .44, s * .44, 3, 'rgba(255,255,255,.14)'); g.globalAlpha = 1;
  }
  const trayPos = (i, sh) => { const c = sh.w > 4 || sh.h > 4 ? 17 : 21; return { c, x: 66 + i * 114 - sh.w * c / 2, y: 488 - sh.h * c / 2 }; };
  const forge = {
    name: 'Block Forge', tag: 'Block puzzle', color: '#38e1ff', music: { bpm: 92, root: 57, scale: [0, 3, 5, 7, 10] },
    goal: 'Drag crystal shapes onto the reactor grid. Fill a whole row or column to melt it.', how: 'Touch: drag a shape up onto the grid. Keyboard: 1 2 3 pick a shape, arrows move it, Enter places it.',
    cover(g, t) { sky(g, t, '#0a1040', '#14206a', '#38e1ff'); const p = [[1, 3, 1], [2, 3, 1], [3, 3, 2], [3, 2, 2], [4, 3, 3], [5, 3, 3], [5, 2, 3], [2, 2, 4], [0, 3, 5], [6, 3, 4]]; for (const [x, y, c] of p) crystal(g, 40 + x * 40, 170 + y * 40 + Math.sin(t / 600 + x) * 3, 40, GEMS[c]); [[0, 0], [1, 0], [1, 1]].forEach(([x, y]) => crystal(g, 180 + x * 40, 150 + y * 40 + Math.sin(t / 400) * 14, 40, GEMS[6])); },
    init: () => ({ sel: -1, drag: null, cur: [3, 3] }),
    draw(g, s, v, t) {
      sky(g, t, '#070b30', '#101a5c', '#38e1ff');
      pill(g, 14, 12, 104, 'SCORE', s.score); pill(g, 128, 12, 104, 'LINES', s.lines + ' / ' + s.goal, '#38e1ff'); pill(g, 242, 12, 104, 'COMBO', '×' + s.combo, '#ffc857');
      bar(g, 16, 60, 328, s.lines / s.goal, '#38e1ff');
      rr(g, FX - 6, FY - 6, FC * 8 + 12, FC * 8 + 12, 14, 'rgba(5,8,30,.85)', 'rgba(56,225,255,.55)', 2);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = s.grid[y * 8 + x]; rr(g, FX + x * FC + 2, FY + y * FC + 2, FC - 4, FC - 4, 7, (x + y) % 2 ? 'rgba(80,110,220,.12)' : 'rgba(80,110,220,.07)'); if (c) crystal(g, FX + x * FC, FY + y * FC, FC, GEMS[c % 8]); }
      // where the held shape would land
      const held = v.drag || (v.sel >= 0 && s.tray[v.sel] ? { i: v.sel, gx: v.cur[0], gy: v.cur[1], keys: true } : null);
      if (held) { const p = s.tray[held.i], sh = p && A.SHAPES[p.shape]; if (sh && A.fits(s, sh, held.gx, held.gy)) for (const [a, b] of sh.cells) crystal(g, FX + (held.gx + a) * FC, FY + (held.gy + b) * FC, FC, GEMS[p.color], .42); else if (sh && held.keys) for (const [a, b] of sh.cells) rr(g, FX + (held.gx + a) * FC + 3, FY + (held.gy + b) * FC + 3, FC - 6, FC - 6, 6, null, '#ff5a6e', 2); }
      s.tray.forEach((p, i) => {
        rr(g, 14 + i * 114, 430, 104, 116, 16, 'rgba(8,12,44,.8)', v.sel === i ? '#ffc857' : 'rgba(130,160,255,.25)');
        if (!p || (v.drag && v.drag.i === i)) return;
        const sh = A.SHAPES[p.shape], q = trayPos(i, sh), dead = !A.anywhere(s, sh);
        for (const [a, b] of sh.cells) crystal(g, q.x + a * q.c, q.y + b * q.c, q.c, GEMS[p.color], dead ? .3 : 1);
      });
      if (v.drag) { const p = s.tray[v.drag.i], sh = p && A.SHAPES[p.shape]; if (sh) for (const [a, b] of sh.cells) crystal(g, v.drag.x - sh.w * FC / 2 + a * FC, v.drag.y - sh.h * FC - 34 + b * FC, FC, GEMS[p.color], .95); }
      text(g, 'Clear ' + s.goal + ' lines to win', 180, 572, 12, '#9fabd8', 'center', 600);
    },
    events(s, e, api) { if (e.k === 'place') api.sfx('place'); if (e.k === 'clear') api.burst(FX + e.x * FC + FC / 2, FY + e.y * FC + FC / 2, GEMS[e.c % 8], 5); if (e.k === 'combo') { api.sfx('clear'); api.shake(4 + e.n * 2); api.float(e.combo > 1 ? 'COMBO ×' + e.combo : e.n > 1 ? 'DOUBLE MELT' : 'MELTED', 180, 250, '#ffc857'); } },
    down(x, y, s, v) { if (y < 420) return; const i = clamp(Math.floor((x - 9) / 114), 0, 2); if (!s.tray[i]) return; v.sel = -1; v.drag = { i, x, y, gx: -9, gy: -9 }; },
    move(x, y, s, v) { if (!v.drag) return; const sh = A.SHAPES[s.tray[v.drag.i].shape]; Object.assign(v.drag, { x, y, gx: Math.round((x - sh.w * FC / 2 - FX) / FC), gy: Math.round((y - sh.h * FC - 34 - FY) / FC) }); },
    up(x, y, s, v, api) { if (!v.drag) return; this.move(x, y, s, v); const d = v.drag; v.drag = null; if (!api.act(['p', d.i, d.gx, d.gy]) && y < 420) api.sfx('no'); },
    key(code, s, v, api) {
      const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
      if (n !== undefined) { if (s.tray[n]) v.sel = n; return true; }
      if (keyDir[code]) { if (v.sel < 0 || !s.tray[v.sel]) v.sel = s.tray.findIndex(Boolean); const sh = A.SHAPES[s.tray[v.sel].shape]; v.cur = [clamp(v.cur[0] + keyDir[code][0], 0, 8 - sh.w), clamp(v.cur[1] + keyDir[code][1], 0, 8 - sh.h)]; return true; }
      if (code === 'Enter' || code === 'Space') { if (v.sel >= 0 && s.tray[v.sel]) { if (api.act(['p', v.sel, ...v.cur])) v.sel = -1; else api.sfx('no'); } return true; }
      return false;
    },
  };

  // ---------------- Core Merge ----------------
  const MX = 12, MY = 156, MC = 56;
  const CHAIN = ['#38e1ff', '#ff4dc4', '#ffc857'];
  // Five tiers per chain, each a more elaborate piece: spark, cell, chip, reactor, core.
  function item(g, x, y, r, c, n, t = 0) {
    const col = CHAIN[c];
    glow(g, x, y, r * 1.5, col, .25 + n * .06);
    if (n === 1) { if (c === 0) disc(g, x, y, r * .42, col); else if (c === 1) poly(g, [x, y - r * .5, x + r * .45, y + r * .35, x - r * .45, y + r * .35], col); else poly(g, [x, y - r * .5, x + r * .5, y, x, y + r * .5, x - r * .5, y], col); }
    else if (n === 2) { rr(g, x - r * .42, y - r * .62, r * .84, r * 1.24, r * .3, col); rr(g, x - r * .2, y - r * .8, r * .4, r * .2, 2, '#dff6ff'); if (c === 1) rr(g, x - r * .42, y - r * .1, r * .84, r * .2, 0, '#2a0d3a'); if (c === 2) disc(g, x, y, r * .2, '#3a2600'); }
    else if (n === 3) { for (let i = -1; i <= 1; i++) { rr(g, x + i * r * .36 - 2, y - r * .8, 4, r * 1.6, 2, col); rr(g, x - r * .8, y + i * r * .36 - 2, r * 1.6, 4, 2, col); } rr(g, x - r * .55, y - r * .55, r * 1.1, r * 1.1, 5, '#141c52', col, 3); c === 0 ? disc(g, x, y, r * .25, col) : c === 1 ? poly(g, [x, y - r * .32, x + r * .3, y + r * .22, x - r * .3, y + r * .22], col) : rr(g, x - r * .22, y - r * .22, r * .44, r * .44, 2, col); }
    else if (n === 4) { const sides = c === 0 ? 6 : c === 1 ? 5 : 8, p = []; for (let i = 0; i < sides; i++) p.push(x + Math.cos(i / sides * TAU - 1.57) * r * .85, y + Math.sin(i / sides * TAU - 1.57) * r * .85); poly(g, p, col); disc(g, x, y, r * .52, '#10163f'); g.strokeStyle = '#fff'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y, r * .34, t / 500 + i * 2.1, t / 500 + i * 2.1 + 1.1); g.stroke(); } disc(g, x, y, r * .15, col); }
    else { g.strokeStyle = col; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x, y, r * .95, r * .34, t / 900 + i * 1.047, 0, TAU); g.stroke(); } disc(g, x, y, r * .45, col); disc(g, x - r * .12, y - r * .14, r * .17, '#fff'); }
    for (let i = 0; i < n; i++) disc(g, x - (n - 1) * 3.5 + i * 7, y + r + 1, 2, '#fff');
  }
  const cellAt = (x, y) => { const cx = Math.floor((x - MX) / MC), cy = Math.floor((y - MY) / MC); return cx >= 0 && cx < 6 && cy >= 0 && cy < 7 ? cy * 6 + cx : -1; };
  const cellXY = (i) => [MX + (i % 6) * MC + MC / 2, MY + Math.floor(i / 6) * MC + MC / 2];
  const binXY = [318, 576];
  const merge = {
    name: 'Core Merge', tag: 'Merge puzzle', color: '#ff4dc4', music: { bpm: 80, root: 60, scale: [0, 2, 4, 7, 9] },
    goal: 'Power the generator, merge matching parts into stronger ones and deliver every order before energy runs out.', how: 'Touch: tap the generator, drag one part onto its twin, tap a glowing part to deliver it. Keyboard: arrows move, Enter picks, drops or delivers, G generates, X recycles.',
    cover(g, t) { sky(g, t, '#1a0a42', '#2a1670', '#ff4dc4'); item(g, 90, 230 + Math.sin(t / 500) * 6, 34, 0, 3, t); item(g, 270, 230 + Math.cos(t / 500) * 6, 34, 2, 4, t); item(g, 180, 330, 66, 1, 5, t); item(g, 90, 420, 26, 1, 2, t); item(g, 270, 420, 26, 0, 1, t); },
    init: () => ({ drag: null, pick: -1, cur: 0, keys: false, pop: {} }),
    draw(g, s, v, t) {
      sky(g, t, '#12082f', '#1c1058', '#ff4dc4');
      pill(g, 14, 12, 104, 'SCORE', s.score); pill(g, 128, 12, 104, 'ENERGY', s.energy, s.energy < 6 ? '#ff5a6e' : '#43f5a8'); pill(g, 242, 12, 104, 'ORDERS', s.filled + ' / ' + s.total, '#ffc857');
      text(g, 'ORDERS', 18, 68, 10, '#9fabd8', 'left');
      const open = s.orders.slice(0, 3);
      open.forEach((o, i) => { const x = 14 + i * 112, ready = s.board.some((it) => it && it.c === o.c && it.n === o.n); rr(g, x, 78, 104, 66, 14, ready ? 'rgba(40,120,90,.55)' : 'rgba(8,12,44,.85)', ready ? '#43f5a8' : 'rgba(130,160,255,.3)'); item(g, x + 52, 106, 22, o.c, o.n, t); text(g, ready ? 'READY' : 'level ' + o.n, x + 52, 137, 9, ready ? '#43f5a8' : '#9fabd8'); });
      rr(g, MX - 4, MY - 4, MC * 6 + 8, MC * 7 + 8, 16, 'rgba(5,8,30,.8)', 'rgba(255,77,196,.45)', 2);
      for (let i = 0; i < 42; i++) {
        const [x, y] = cellXY(i), it = s.board[i], wanted = it && open.some((o) => o.c === it.c && o.n === it.n);
        rr(g, x - MC / 2 + 2, y - MC / 2 + 2, MC - 4, MC - 4, 11, ((i % 6) + Math.floor(i / 6)) % 2 ? 'rgba(120,110,255,.13)' : 'rgba(120,110,255,.08)', wanted ? '#43f5a8' : null, 2);
        if (i === A.GEN) { glow(g, x, y, 40, '#43f5a8', .5 + .2 * Math.sin(t / 300)); rr(g, x - 22, y - 22, 44, 44, 12, '#123c4e', '#43f5a8', 2); poly(g, [x + 3, y - 16, x - 9, y + 3, x - 1, y + 3, x - 3, y + 16, x + 9, y - 3, x + 1, y - 3], '#b8ffe0'); continue; }
        if (it && !(v.drag && v.drag.i === i)) { const k = v.pop[i] ? Math.max(0, 1 - (t - v.pop[i]) / 260) : 0; item(g, x, y - 2, 20 * (1 + k * .45), it.c, it.n, t); }
      }
      if (v.pick >= 0 || v.keys) { for (const [i, col] of [[v.pick, '#ffc857'], [v.keys ? v.cur : -1, '#fff']]) if (i >= 0) { const [x, y] = cellXY(i); rr(g, x - 27, y - 27, 54, 54, 12, null, col, 3); } }
      rr(g, 270, 556, 76, 40, 12, 'rgba(70,20,40,.85)', '#ff5a6e'); text(g, 'RECYCLE', binXY[0] - 10, binXY[1], 10, '#ffb3bd');
      text(g, 'Tap ⚡ to generate', 24, 576, 12, '#9fabd8', 'left', 600);
      if (v.drag && s.board[v.drag.i]) item(g, v.drag.x, v.drag.y - 20, 26, s.board[v.drag.i].c, s.board[v.drag.i].n, t);
    },
    events(s, e, api, v) {
      const p = e.i !== undefined ? cellXY(e.i) : null;
      if (e.k === 'spawn') { v.pop[e.i] = performance.now(); api.sfx('tap'); api.burst(p[0], p[1], '#43f5a8', 5); }
      if (e.k === 'merge') { v.pop[e.i] = performance.now(); api.sfx('clear'); api.burst(p[0], p[1], '#fff', 12); api.float('+LEVEL ' + e.n, p[0], p[1] - 20, '#ffc857'); }
      if (e.k === 'order') { api.sfx('coin'); api.shake(4); api.burst(p[0], p[1], '#43f5a8', 22); api.float('DELIVERED', 180, 150, '#43f5a8'); }
      if (e.k === 'bin') { api.sfx('no'); api.burst(p[0], p[1], '#ff5a6e', 8); }
    },
    down(x, y, s, v) { v.keys = false; const i = cellAt(x, y); if (i >= 0 && s.board[i]) v.drag = { i, x, y, sx: x, sy: y }; },
    move(x, y, s, v) { if (v.drag) Object.assign(v.drag, { x, y }); },
    up(x, y, s, v, api) {
      const d = v.drag; v.drag = null;
      const i = cellAt(x, y);
      if (d && Math.hypot(x - d.sx, y - d.sy) > 12) { if (x > 264 && y > 548) api.act(['x', d.i]); else if (i >= 0) api.act(['m', d.i, i === A.GEN ? d.i : i]); v.pick = -1; return; }
      this.choose(i, s, v, api, x, y);
    },
    // A tap (or Enter): generate, deliver, or pick one part and then its destination.
    choose(i, s, v, api, x, y) {
      if (x > 264 && y > 548) { if (v.pick >= 0) api.act(['x', v.pick]); v.pick = -1; return; }
      if (i < 0) return;
      if (i === A.GEN) { if (!api.act(['g'])) api.sfx('no'); return; }
      if (v.pick >= 0 && v.pick !== i && s.board[v.pick]) { api.act(['m', v.pick, i]); v.pick = -1; return; }
      if (s.board[i] && api.act(['d', i])) { v.pick = -1; return; }
      v.pick = v.pick === i || !s.board[i] ? -1 : i;
    },
    key(code, s, v, api) {
      if (keyDir[code]) { v.keys = true; const x = clamp((v.cur % 6) + keyDir[code][0], 0, 5), y = clamp(Math.floor(v.cur / 6) + keyDir[code][1], 0, 6); v.cur = y * 6 + x; return true; }
      if (code === 'KeyG') { api.act(['g']); return true; }
      if (code === 'KeyX') { api.act(['x', v.cur]); v.pick = -1; return true; }
      if (code === 'Enter' || code === 'Space') { v.keys = true; this.choose(v.cur, s, v, api, 0, 0); return true; }
      return false;
    },
  };

  // ---------------- Energy Sort ----------------
  const ORB = ['#38e1ff', '#ff4dc4', '#ffc857', '#43f5a8', '#a878ff', '#ff6b57', '#f4f6ff', '#5a78ff'];
  function orb(g, x, y, r, c) {
    disc(g, x, y, r, ORB[c]); disc(g, x, y + r * .15, r * .62, 'rgba(0,0,0,.22)'); disc(g, x - r * .3, y - r * .35, r * .25, 'rgba(255,255,255,.85)');
    g.strokeStyle = '#0a0f30'; g.lineWidth = 2; g.beginPath(); // a symbol per colour, so colour is not the only clue
    const k = r * .34;
    if (c % 4 === 0) { g.moveTo(x - k, y); g.lineTo(x + k, y); } else if (c % 4 === 1) { g.moveTo(x, y - k); g.lineTo(x, y + k); g.moveTo(x - k, y); g.lineTo(x + k, y); } else if (c % 4 === 2) g.arc(x, y, k * .8, 0, TAU); else { g.moveTo(x - k, y + k * .6); g.lineTo(x, y - k * .8); g.lineTo(x + k, y + k * .6); g.closePath(); }
    if (c > 3) g.rect(x - k * 1.4, y - k * 1.4, k * 2.8, k * 2.8);
    g.stroke();
  }
  function layout(n) { const per = n > 5 ? Math.ceil(n / 2) : n, w = Math.min(66, 340 / per); return Array.from({ length: n }, (_, i) => { const row = Math.floor(i / per), count = row ? n - per : per; return { x: 180 - count * w / 2 + (i - row * per) * w + w / 2, y: (n > 5 ? 116 : 190) + row * 190, r: Math.min(19, w * .36) }; }); }
  const sort = {
    name: 'Energy Sort', tag: 'Sorting puzzle', color: '#43f5a8', music: { bpm: 72, root: 55, scale: [0, 2, 3, 7, 10] },
    goal: 'Pour energy orbs between tubes until every tube holds one colour, within the move limit.', how: 'Touch: tap a tube, then the tube to pour into. Undo and one spare tube are available. Keyboard: number keys pick tubes, U undo, T spare tube.',
    cover(g, t) { sky(g, t, '#04222c', '#0d2a55', '#43f5a8'); [[0, 0, 0, 0], [1, 2, 1, 2], [3, 3, 3], [4, 4]].forEach((tube, i) => { const x = 60 + i * 80; rr(g, x - 28, 190, 56, 226, [8, 8, 28, 28], 'rgba(150,220,255,.08)', 'rgba(170,230,255,.6)', 2); tube.forEach((c, j) => orb(g, x, 386 - j * 48 + (i === 3 && j === 1 ? -110 + Math.sin(t / 400) * 14 : 0), 21, c)); }); },
    init: () => ({ pick: -1, fly: null }),
    draw(g, s, v, t) {
      sky(g, t, '#041a24', '#0e1c52', '#43f5a8');
      pill(g, 14, 12, 104, 'SCORE', s.score); pill(g, 128, 12, 104, 'MOVES LEFT', s.limit - s.moves, s.limit - s.moves < 6 ? '#ff5a6e' : '#43f5a8'); pill(g, 242, 12, 104, 'LEVEL', s.level, '#ffc857');
      const L = layout(s.tubes.length);
      s.tubes.forEach((tube, i) => {
        const p = L[i], h = p.r * 8 + 26, done = tube.length === 4 && tube.every((c) => c === tube[0]), lift = v.pick === i ? -12 : 0;
        if (done) glow(g, p.x, p.y + h / 2, h * .6, ORB[tube[0]], .35);
        rr(g, p.x - p.r - 6, p.y + lift, p.r * 2 + 12, h, [8, 8, p.r + 6, p.r + 6], 'rgba(150,200,255,.08)', v.pick === i ? '#ffc857' : done ? ORB[tube[0]] : 'rgba(170,210,255,.45)', 2);
        rr(g, p.x - p.r - 10, p.y + lift - 4, p.r * 2 + 20, 7, 3, 'rgba(170,210,255,.55)');
        const hide = v.fly && v.fly.b === i && t < v.fly.at + 260 ? v.fly.n : 0;
        tube.slice(0, tube.length - hide).forEach((c, j) => orb(g, p.x, p.y + lift + h - p.r - 8 - j * (p.r * 2 + 1), p.r, c));
        text(g, String((i + 1) % 10), p.x, p.y + h + 12, 9, '#7f8dc0');
      });
      if (v.fly && t < v.fly.at + 260 && L[v.fly.a] && L[v.fly.b]) { const k = (t - v.fly.at) / 260, a = L[v.fly.a], b = L[v.fly.b]; for (let i = 0; i < v.fly.n; i++) orb(g, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 70 - i * 14, a.r, v.fly.c); }
      for (const [x, label, on] of [[30, 'UNDO (' + s.undos + ')', s.undos && s.history.length], [190, s.extra ? 'SPARE TUBE' : 'TUBE USED', s.extra]]) { rr(g, x, 530, 140, 48, 14, on ? 'rgba(45,70,170,.9)' : 'rgba(30,36,70,.7)', on ? '#8fb0ff' : null); text(g, label, x + 70, 554, 13, on ? '#fff' : '#7f8dc0'); }
    },
    events(s, e, api, v) {
      const L = layout(s.tubes.length);
      if (e.k === 'pour') { const tube = s.tubes[e.b]; v.fly = { a: e.a, b: e.b, n: e.n, c: tube[tube.length - 1], at: performance.now() }; api.sfx('place'); }
      if (e.k === 'full') { api.sfx('coin'); api.burst(L[e.b].x, L[e.b].y + 30, ORB[e.c], 26); api.float('CHARGED', L[e.b].x, L[e.b].y, ORB[e.c]); }
      if (e.k === 'undo' || e.k === 'tube') api.sfx('tap');
    },
    down() {}, move() {},
    up(x, y, s, v, api) {
      if (y > 522) { if (!api.act([x < 180 ? 'z' : 'a'])) api.sfx('no'); v.pick = -1; return; }
      const L = layout(s.tubes.length), i = L.findIndex((p) => Math.abs(x - p.x) < p.r + 14 && y > p.y - 20 && y < p.y + p.r * 8 + 44);
      this.choose(i, s, v, api);
    },
    choose(i, s, v, api) {
      if (i < 0 || i >= s.tubes.length) { v.pick = -1; return; }
      if (v.pick < 0) { if (s.tubes[i].length) { v.pick = i; api.sfx('tap'); } return; }
      if (v.pick !== i && !api.act(['s', v.pick, i])) api.sfx('no');
      v.pick = -1;
    },
    key(code, s, v, api) {
      const m = /^Digit(\d)$/.exec(code);
      if (m) { this.choose((+m[1] + 9) % 10, s, v, api); return true; }
      if (code === 'KeyU') { api.act(['z']); v.pick = -1; return true; }
      if (code === 'KeyT') { api.act(['a']); return true; }
      return false;
    },
  };

  // ---------------- Neon Rush ----------------
  const HZ = 170, PY = 470;
  // Simple perspective: z is the distance ahead of the car in road units.
  const proj = (lane, z) => { const k = 7 / (7 + Math.max(-4, z)); return { k, x: 180 + (lane - 1) * 104 * k, y: HZ + (PY - HZ) * k }; };
  function ship(g, x, y, w, t, air, shield) {
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x, y + 8, w * .55 * (1 - air / 300), 9 * (1 - air / 200), 0, 0, TAU); g.fill();
    y -= air;
    for (const d of [-.2, .2]) { glow(g, x + w * d, y + 6, 16, '#38e1ff', .8); poly(g, [x + w * d - 5, y, x + w * d + 5, y, x + w * d, y + 18 + Math.sin(t / 40 + d * 9) * 6], '#8ff0ff'); }
    poly(g, [x, y - w * .72, x + w * .22, y - w * .3, x + w * .5, y, x + w * .18, y - w * .06, x - w * .18, y - w * .06, x - w * .5, y, x - w * .22, y - w * .3], '#5a78ff');
    poly(g, [x, y - w * .72, x + w * .16, y - w * .2, x, y - w * .08, x - w * .16, y - w * .2], '#e9f0ff');
    poly(g, [x, y - w * .55, x + w * .08, y - w * .32, x, y - w * .24, x - w * .08, y - w * .32], '#ff4dc4');
    if (shield) { g.strokeStyle = 'rgba(67,245,168,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y - w * .3, w * .62, 0, TAU); g.stroke(); }
  }
  const rush = {
    name: 'Neon Rush', tag: 'Arcade racer', color: '#ffc857', music: { bpm: 138, root: 52, scale: [0, 3, 5, 7, 10] },
    goal: 'Race the data highway. Steer past firewalls, jump the low barriers and reach the gate with a life left.', how: 'Touch: swipe left or right to change lane, swipe up or tap the middle to jump. Keyboard: arrows or A D, Space jumps.',
    cover(g, t) { sky(g, t, '#1b0840', '#3a1468', '#ff4dc4'); disc(g, 180, 190, 62, '#ff9d6b'); for (let i = 0; i < 5; i++) { g.fillStyle = '#2a0f55'; g.fillRect(110, 200 + i * 12, 140, 3 + i); } poly(g, [150, 250, 210, 250, 350, 560, 10, 560], '#0c0f30'); g.strokeStyle = '#38e1ff'; g.lineWidth = 3; for (const x of [-1, 0, 1]) { g.beginPath(); g.moveTo(180 + x * 10, 250); g.lineTo(180 + x * 110, 560); g.stroke(); } ship(g, 180, 500, 120, t, 20 + Math.sin(t / 400) * 14, false); },
    init: () => ({ x: null, start: null }),
    draw(g, s, v, t) {
      sky(g, t, '#0c0630', '#241058', '#ff4dc4');
      glow(g, 180, HZ, 120, '#ff7aa8', .7); disc(g, 180, HZ - 6, 34, '#ffb36b');
      for (let i = 0; i < 16; i++) { const h = 20 + (i * 37) % 55; g.fillStyle = '#140d3f'; g.fillRect(i * 24, HZ - h, 20, h); g.fillStyle = 'rgba(56,225,255,.6)'; g.fillRect(i * 24 + 5, HZ - h + 8, 3, 3); g.fillRect(i * 24 + 12, HZ - h + 18, 3, 3); }
      g.fillStyle = '#090b28'; g.fillRect(0, HZ, 360, 430);
      const edge = (side, z) => { const p = proj(1 + side * 1.55, z); return [p.x, p.y]; };
      poly(g, [...edge(-1, 90), ...edge(1, 90), ...edge(1, -3), ...edge(-1, -3)], '#111542');
      const off = s.d % 6;
      for (let i = 20; i >= 0; i--) {
        const z = i * 6 - off; if (z < -3) continue;
        const l = proj(-.55, z), r = proj(2.55, z), n = proj(1, z + 3);
        g.strokeStyle = 'rgba(123,92,255,.35)'; g.lineWidth = 2 * l.k; g.beginPath(); g.moveTo(0, l.y); g.lineTo(360, l.y); g.stroke();
        for (const side of [l, r]) { glow(g, side.x, side.y, 18 * side.k, '#38e1ff'); g.fillStyle = '#38e1ff'; g.fillRect(side.x - 2 * side.k, side.y - 30 * side.k, 4 * side.k, 30 * side.k); }
        for (const lane of [.5, 1.5]) { const a = proj(lane, z), b = proj(lane, z + 3); g.strokeStyle = 'rgba(220,230,255,.75)'; g.lineWidth = 4 * a.k; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, n.y); g.stroke(); }
      }
      const gate = s.length - s.d;
      if (gate < 100) { const a = proj(-.6, gate), b = proj(2.6, gate); g.strokeStyle = '#43f5a8'; g.lineWidth = 8 * a.k; g.strokeRect(a.x, a.y - 130 * a.k, b.x - a.x, 130 * a.k); text(g, 'GATE', 180, a.y - 110 * a.k, 30 * a.k, '#43f5a8'); }
      const seen = [];
      for (let i = Math.max(0, s.next - 8); i < s.things.length && s.things[i].d - s.d < 90; i++) { const o = s.things[i]; if (!o.got && o.d - s.d > -3) seen.push(o); }
      for (let i = seen.length - 1; i >= 0; i--) {
        const o = seen[i], p = proj(o.lane, o.d - s.d), k = p.k;
        if (o.k === 'wall') { glow(g, p.x, p.y - 30 * k, 60 * k, '#ff3b6b', .7); rr(g, p.x - 42 * k, p.y - 76 * k, 84 * k, 76 * k, 8 * k, '#5a1030', '#ff5a8c', 3 * k); for (let j = 0; j < 3; j++) rr(g, p.x - 34 * k, p.y - (66 - j * 22) * k, 68 * k, 9 * k, 3 * k, j % 2 ? '#ffc857' : '#ff5a8c'); }
        else if (o.k === 'bar') { glow(g, p.x, p.y - 12 * k, 44 * k, '#ffc857', .6); g.fillStyle = '#8a6418'; g.fillRect(p.x - 42 * k, p.y - 26 * k, 6 * k, 26 * k); g.fillRect(p.x + 36 * k, p.y - 26 * k, 6 * k, 26 * k); rr(g, p.x - 45 * k, p.y - 30 * k, 90 * k, 13 * k, 4 * k, '#ffc857'); }
        else { const y = p.y - 26 * k; glow(g, p.x, y, 24 * k, o.k === 'coin' ? '#ffc857' : '#43f5a8'); if (o.k === 'coin') { const w = Math.abs(Math.cos(t / 180 + o.d)) * .75 + .25; poly(g, [p.x, y - 15 * k, p.x + 11 * k * w, y, p.x, y + 15 * k, p.x - 11 * k * w, y], '#ffe08a'); } else { disc(g, p.x, y, 18 * k, '#0f4a3a'); text(g, o.k === 'shield' ? '🛡' : '🧲', p.x, y, 22 * k); } }
      }
      const target = proj(s.lane, 0).x; v.x = v.x === null ? target : v.x + (target - v.x) * .3;
      const air = s.air ? 80 * (1 - ((s.air - 9) / 9) ** 2) : 0;
      if (!(s.safe % 8 > 3)) ship(g, v.x, PY + 6, 78, t, air, s.shield);
      pill(g, 14, 12, 90, 'SCORE', s.score); pill(g, 114, 12, 90, 'CRYSTALS', s.coins, '#ffc857'); pill(g, 214, 12, 90, 'LIVES', '♥'.repeat(s.lives), '#ff5a8c');
      bar(g, 14, 60, 290, s.d / s.length, '#43f5a8'); if (s.magnet) text(g, 'MAGNET ' + Math.ceil(s.magnet / A.TICK), 180, 84, 12, '#43f5a8');
    },
    events(s, e, api) {
      const x = proj(s.lane, 0).x;
      if (e.k === 'coin') { api.sfx('coin'); api.burst(x, PY - 30, '#ffc857', 5); }
      if (e.k === 'hit') { api.sfx('hit'); api.shake(14); api.burst(x, PY - 20, '#ff5a6e', 30); }
      if (e.k === 'block') { api.sfx('hit'); api.shake(6); api.float('SHIELD', x, PY - 80, '#43f5a8'); }
      if (e.k === 'power') { api.sfx('clear'); api.float('POWER UP', x, PY - 80, '#43f5a8'); }
      if (e.k === 'jump' || e.k === 'turn') api.sfx('tap');
    },
    down(x, y, s, v) { v.start = { x, y, used: false }; },
    move(x, y, s, v, api) { const a = v.start; if (!a || a.used) return; const dx = x - a.x, dy = y - a.y; if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) { api.act([dx < 0 ? 'l' : 'r']); a.used = true; } else if (dy < -28) { api.act(['j']); a.used = true; } },
    up(x, y, s, v, api) { const a = v.start; v.start = null; if (a && !a.used) api.act([x < 120 ? 'l' : x > 240 ? 'r' : 'j']); },
    key(code, s, v, api, down) { const a = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'j' }[code]; if (!a) return false; if (down) api.act([a]); return true; },
  };

  // ---------------- Nova Survivor ----------------
  const OY = 40;
  function hero(g, x, y, t, hurt) {
    glow(g, x, y, 34, '#38e1ff', .7);
    g.strokeStyle = '#8ff0ff'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y, 17, t / 300 + i * 2.1, t / 300 + i * 2.1 + 1.2); g.stroke(); }
    disc(g, x, y, 12, hurt ? '#ff5a6e' : '#e9f0ff'); rr(g, x - 8, y - 4, 16, 7, 3, '#141c52'); disc(g, x - 4, y - 1, 2, '#38e1ff'); disc(g, x + 4, y - 1, 2, '#38e1ff');
  }
  function foe(g, f, x, y, t) {
    const r = A.FOES[f.type].r, col = f.flash ? '#fff' : { bug: '#ff4d8d', dart: '#ffb648', brute: '#a878ff', boss: '#ff3b4f' }[f.type];
    glow(g, x, y, r * 2.1, col, .45);
    if (f.type === 'bug') { for (let i = -1; i <= 1; i++) { const w = Math.sin(t / 70 + f.id + i) * 3; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r * 1.5, y + i * 6 + w); g.lineTo(x + r * 1.5, y + i * 6 - w); g.stroke(); } disc(g, x, y, r * .85, col); }
    else if (f.type === 'dart') poly(g, [x, y - r - 3, x + r + 2, y + r, x, y + r * .4, x - r - 2, y + r], col);
    else if (f.type === 'brute') { rr(g, x - r, y - r, r * 2, r * 2, 6, col); rr(g, x - r * .6, y - r * .6, r * 1.2, r * 1.2, 4, '#2a1660'); }
    else { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t / 900, q = i % 2 ? r : r * 1.35; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } poly(g, p, col); disc(g, x, y, r * .7, '#3a0712'); bar(g, x - 30, y - r - 20, 60, f.hp / (90 + 30), '#ff3b4f'); }
    disc(g, x - r * .28, y - r * .1, 2.4, '#fff'); disc(g, x + r * .28, y - r * .1, 2.4, '#fff');
  }
  const cardAt = (x, y) => (x > 30 && x < 330 ? [0, 1, 2].find((i) => y > 190 + i * 96 && y < 274 + i * 96) ?? -1 : -1);
  const dirFrom = (dx, dy) => (Math.hypot(dx, dy) < 8 ? -1 : (Math.round(Math.atan2(dy, dx) / (TAU / 16)) + 16) % 16);
  const survivor = {
    name: 'Nova Survivor', tag: 'Survival action', color: '#a878ff', music: { bpm: 120, root: 50, scale: [0, 1, 5, 7, 8] },
    goal: 'Hold the node against swarms of rogue bots. Your cannon fires by itself; collect energy and choose upgrades.', how: 'Touch: drag anywhere to move. Tap an upgrade card when you level up. Keyboard: arrows or WASD to move, 1 2 3 picks an upgrade.',
    cover(g, t) { sky(g, t, '#130a38', '#240f55', '#a878ff'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t / 3000, x = 180 + Math.cos(a) * 130, y = 300 + Math.sin(a) * 150; foe(g, { type: i % 3 === 0 ? 'brute' : i % 2 ? 'dart' : 'bug', id: i, flash: 0, hp: 1 }, x, y, t); g.strokeStyle = 'rgba(56,225,255,.6)'; g.lineWidth = 3; const k = (t / 500 + i * .3) % 1; g.beginPath(); g.moveTo(180 + Math.cos(a) * 130 * k, 300 + Math.sin(a) * 150 * k); g.lineTo(180 + Math.cos(a) * 130 * (k + .08), 300 + Math.sin(a) * 150 * (k + .08)); g.stroke(); } g.save(); g.translate(180, 300); g.scale(2.6, 2.6); hero(g, 0, 0, t); g.restore(); },
    init: () => ({ joy: null, held: {}, novas: [] }),
    draw(g, s, v, t) {
      g.fillStyle = '#080a26'; g.fillRect(0, 0, 360, 600);
      g.strokeStyle = 'rgba(110,100,255,.16)'; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= 360; x += 36) { g.moveTo(x, OY); g.lineTo(x, 600); } for (let y = OY; y <= 600; y += 35) { g.moveTo(0, y); g.lineTo(360, y); } g.stroke();
      glow(g, 180, 320, 220, '#4a2aa8', .25);
      for (const m of s.gems) { const y = m.y + OY; glow(g, m.x, y, 10, '#43f5a8'); poly(g, [m.x, y - 6, m.x + 4, y, m.x, y + 6, m.x - 4, y], m.v > 1 ? '#ffc857' : '#8fffd0'); }
      v.novas = v.novas.filter((n) => t - n.at < 420);
      for (const n of v.novas) { const k = (t - n.at) / 420; g.strokeStyle = `rgba(143,240,255,${1 - k})`; g.lineWidth = 6; g.beginPath(); g.arc(n.x, n.y, n.r * k, 0, TAU); g.stroke(); }
      for (const f of s.foes) foe(g, f, f.x, f.y + OY, t);
      for (const b of s.bolts) { glow(g, b.x, b.y + OY, 11, '#38e1ff'); g.strokeStyle = '#e9fbff'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y + OY); g.lineTo(b.x - b.vx * .8, b.y - b.vy * .8 + OY); g.stroke(); }
      if (!(s.safe % 8 > 3)) hero(g, s.x, s.y + OY, t, s.safe > 0);
      if (v.joy) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(v.joy.x, v.joy.y, 38, 0, TAU); g.stroke(); disc(g, v.joy.x + clamp(v.joy.dx, -30, 30), v.joy.y + clamp(v.joy.dy, -30, 30), 15, 'rgba(255,255,255,.35)'); }
      rr(g, 0, 0, 360, 40, 0, 'rgba(6,8,28,.92)');
      text(g, '♥'.repeat(Math.max(0, s.hp)), 12, 16, 14, '#ff5a8c', 'left'); text(g, Math.max(0, Math.ceil((s.duration - s.t) / A.TICK)) + 's', 180, 16, 16); text(g, 'LV ' + s.lv + ' · ' + s.score, 348, 16, 13, '#ffc857', 'right'); bar(g, 12, 29, 336, s.xp / s.need, '#43f5a8');
      if (s.choice) {
        g.fillStyle = 'rgba(4,6,24,.8)'; g.fillRect(0, 40, 360, 560); text(g, 'LEVEL UP', 180, 138, 26, '#ffc857'); text(g, 'Choose one upgrade', 180, 164, 12, '#9fabd8', 'center', 600);
        s.choice.forEach((u, i) => { const y = 190 + i * 96, [n, d] = A.UPGRADES[u]; rr(g, 30, y, 300, 84, 18, 'rgba(36,44,124,.96)', '#a878ff', 2); disc(g, 76, y + 42, 24, '#141c52'); text(g, { rate: '⚡', power: '✦', multi: '⋔', speed: '➤', magnet: '◎', heal: '♥', nova: '✺', pierce: '➹' }[u], 76, y + 43, 22, '#8ff0ff'); text(g, n, 114, y + 32, 16, '#fff', 'left'); text(g, d, 114, y + 56, 12, '#aab4e0', 'left', 400); text(g, String(i + 1), 312, y + 20, 11, '#7f8dc0'); });
      }
    },
    events(s, e, api, v) {
      if (e.k === 'shot') api.sfx('shot'); if (e.k === 'gem') api.sfx('tap'); if (e.k === 'upgrade') api.sfx('clear');
      if (e.k === 'kill') { api.burst(e.x, e.y + OY, e.type === 'brute' ? '#a878ff' : '#ff4d8d', e.type === 'boss' ? 40 : 8); if (e.type === 'boss') { api.shake(16); api.float('BOSS DOWN', 180, 200, '#ffc857'); } api.sfx('pop'); }
      if (e.k === 'hit') { api.sfx('hit'); api.shake(9); }
      if (e.k === 'boss') { api.sfx('lose'); api.float('BOSS INCOMING', 180, 170, '#ff5a6e'); }
      if (e.k === 'levelup') { api.sfx('coin'); v.joy = null; v.held = {}; }
      if (e.k === 'nova') { v.novas.push({ x: s.x, y: s.y + OY, r: e.r, at: performance.now() }); api.sfx('clear'); }
    },
    down(x, y, s, v, api) { if (s.choice) { const i = cardAt(x, y); if (i >= 0) api.act(['u', i]); return; } v.joy = { x, y, dx: 0, dy: 0 }; },
    move(x, y, s, v) { if (v.joy) { v.joy.dx = x - v.joy.x; v.joy.dy = y - v.joy.y; } },
    up(x, y, s, v) { v.joy = null; },
    // Called every tick: turn the thumb or the held keys into one of sixteen headings.
    steer(s, v, api) { const h = v.held, kx = (h.r ? 1 : 0) - (h.l ? 1 : 0), ky = (h.d ? 1 : 0) - (h.u ? 1 : 0), d = v.joy ? dirFrom(v.joy.dx, v.joy.dy) : dirFrom(kx * 20, ky * 20); if (d !== s.dir) api.act(['d', d]); },
    key(code, s, v, api, down) { const k = keyDir[code]; if (k) { v.held[k[0] < 0 ? 'l' : k[0] > 0 ? 'r' : k[1] < 0 ? 'u' : 'd'] = down; return true; } const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[code]; if (n !== undefined) { if (down && s.choice) api.act(['u', n]); return true; } return false; },
  };

  window.AirdropViews = { forge, merge, sort, rush, survivor, glow, disc, rr };
})();
