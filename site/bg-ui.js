// The game room shared by all board games, plus chess, draughts, ludo and snakes and ladders.
(() => {
  const Core = window.BoardCore, G = (window.BoardGames = window.BoardGames || {});
  const TAU = Math.PI * 2;
  // ---------- drawing helpers ----------
  const rr = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const disc = (x, cx, cy, r, color, lift = 0) => {
    x.save(); x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(cx + r * 0.12, cy + r * 0.32 + lift, r, r * 0.82, 0, 0, TAU); x.fill();
    const g = x.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.08, cx, cy, r * 1.05); g.addColorStop(0, shade(color, 0.72)); g.addColorStop(0.35, color); g.addColorStop(1, shade(color, -0.55));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.restore();
  };
  const wood = (x, a, b, w, h, base, lines = 26) => {
    x.save(); rr(x, a, b, w, h, 6); x.clip(); x.fillStyle = base; x.fillRect(a, b, w, h);
    for (let i = 0; i < lines; i++) { x.strokeStyle = i % 2 ? 'rgba(255,225,170,.09)' : 'rgba(60,25,0,.13)'; x.lineWidth = 1 + (i % 3); const y = b + (i + 0.5) * (h / lines); x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + w * 0.3, y + Math.sin(i) * 7, a + w * 0.7, y - Math.cos(i * 2) * 7, a + w, y + Math.sin(i * 3) * 4); x.stroke(); }
    x.restore();
  };
  // ---------- sound and effects ----------
  let audio = null, muted = false;
  try { muted = localStorage.getItem('airdrop-mute') === '1'; } catch { /* private mode */ }
  const tone = (f, d = 0.08, type = 'sine', v = 0.12, to = 0) => {
    if (muted) return;
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d); } catch { /* no audio */ }
  };
  const sfx = { move: () => tone(420, 0.09, 'triangle', 0.14, 260), take: () => { tone(220, 0.16, 'sawtooth', 0.09, 70); }, dice: () => [0, 70, 140, 210].forEach((t, i) => setTimeout(() => tone(300 + i * 90, 0.05, 'square', 0.05), t)), hit: (v) => tone(900, 0.04, 'triangle', Math.min(0.18, v)), pot: () => tone(180, 0.22, 'sine', 0.2, 60), win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.14), i * 130)) };
  const buzz = (n) => navigator.vibrate?.(n);
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'bg-fx'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c); const x = c.getContext('2d');
    const bits = Array.from({ length: 140 }, (_, i) => ({ x: innerWidth / 2, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 2, c: ['#38e1ff', '#7b5cff', '#ffc857', '#43f5a8', '#ff7ac8'][i % 5], a: Math.random() * 6 }));
    let n = 0; const run = () => { x.clearRect(0, 0, c.width, c.height); bits.forEach((b) => { b.x += b.vx; b.y += b.vy; b.vy += 0.3; b.a += 0.2; x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.c; x.fillRect(-4, -2, 9, 5); x.restore(); }); if (++n < 150) requestAnimationFrame(run); else c.remove(); }; run();
  }
  // ---------- the room ----------
  let room = null, session = 0, cleanup = [], match = null, paid = false, searching = null;
  const Coins = () => window.Arena.coins;
  const ENTRY = 10, PRIZE = 18, DAILY_WIN = 180;
  const reward = (stake) => Math.floor(stake * 1.8);
  const stop = () => { session++; cleanup.forEach((f) => f()); cleanup = []; document.querySelectorAll('.bg-fx').forEach((n) => n.remove()); };
  // Leaving a live match forfeits the stake to the opponent.
  const leave = () => { searching?.(); searching = null; if (match) { match.end(!match.finished); match = null; } };
  function close() { leave(); stop(); room?.remove(); room = null; document.body.style.overflow = ''; }
  function open(id) {
    const g = G[id]; if (!g) return; close();
    room = document.createElement('div'); room.id = 'bg-room'; room.style.setProperty('--c', g.color); room.setAttribute('role', 'dialog'); room.setAttribute('aria-label', g.name);
    document.body.appendChild(room); document.body.style.overflow = 'hidden'; menu(id);
  }
  const head = (name, extra = '') => `<div class="bg-bar"><button class="btn" data-bg="close" aria-label="Leave game">✕</button><h2>${name}</h2>${extra}<button class="btn" data-bg="mute" aria-label="Sound">${muted ? '🔇' : '🔊'}</button></div>`;
  function menu(id) {
    leave(); stop(); const g = G[id];
    room.innerHTML = head(g.name) + `<div class="bg-menu"><canvas width="600" height="450"></canvas>${g.modes.map(([label], i) => `<button class="btn ${i ? '' : 'pri'}" data-bg="mode" data-i="${i}">${label}</button>`).join('')}<p>${g.help}</p><button class="btn gold" data-bg="online">🌐 Play online · win points</button><p class="bg-coins">Entry ${ENTRY} points · beat the computer to win ${PRIZE}</p><p class="bg-note" role="status"></p><p class="bg-coins">⭐ ${Coins().get()} points</p>${Coins().canClaim() ? '<button class="btn" data-bg="free">Claim 100 free points</button>' : ''}</div>`;
    g.cover(room.querySelector('canvas').getContext('2d'), 600, 450, api);
    handle(id);
  }
  // ---------- online ----------
  let stake = 100;
  const nick = () => { try { return localStorage.getItem('airdrop-nick') || ''; } catch { return ''; } };
  function online(id, note = '') {
    leave(); stop(); const g = G[id], c = Coins();
    room.innerHTML = head(g.name + ' online') + `<div class="bg-menu"><div class="bg-bank"><b>⭐ ${c.get()}</b><span>points · no cash value</span>${c.canClaim() ? '<button class="btn" data-bg="claim">Claim 100 free points</button>' : ''}</div>
      <p class="bg-note" role="status">${note}</p>
      <input id="nick" maxlength="14" placeholder="Your name" value="${window.Arena.clean(nick() || 'Player' + Math.floor(100 + Math.random() * 900))}" aria-label="Your name">
      <div class="bg-stakes">${[50, 100, 500, 1000].map((v) => `<button class="btn ${v === stake ? 'on' : ''}" data-bg="stake" data-i="${v}" ${v > c.get() ? 'disabled' : ''}>Bet ${v}<small>win ${reward(v)}</small></button>`).join('')}</div>
      <button class="btn pri" data-bg="quick">⚡ Find an opponent</button>
      <button class="btn" data-bg="host">👥 Invite a friend (room code)</button>
      <div class="bg-join"><input id="code" inputmode="numeric" maxlength="6" placeholder="Friend's code" aria-label="Room code"><button class="btn" data-bg="join">Join</button></div>
      <button class="btn" data-bg="menu">← Back</button></div>`;
    handle(id);
  }
  function seek(id, how) {
    const g = G[id], name = window.Arena.clean(room.querySelector('#nick').value);
    try { localStorage.setItem('airdrop-nick', name); } catch { /* private mode */ }
    if (!how.join && stake > Coins().get()) return online(id, 'Not enough points for that bet.');
    room.innerHTML = head(g.name + ' online') + `<div class="bg-menu"><div class="bg-spin"></div><h3>${how.host ? 'Room code' : how.join ? 'Joining…' : 'Finding an opponent…'}</h3>${how.host ? `<div class="bg-code">${how.host}</div><p>Ask your friend to open ${g.name} → Play online and enter this code. Bet: ${stake} points.</p>` : how.quick ? `<p>Bet ${stake} points. Keep this screen open until another player joins.</p>` : ''}<button class="btn" data-bg="online">Cancel</button></div>`;
    handle(id);
    searching = window.Arena.find({ game: id, stake, name, how }, (m) => { searching = null; startMatch(id, m); }, (msg) => { searching = null; online(id, msg); });
  }
  function startMatch(id, m) {
    match = m; Coins().add(-m.stake, 'Online match entry');
    play(id, -1);
    m.watch((why) => {
      if (match !== m || m.finished) return; m.finished = true; stop();
      const back = why === 'left' ? reward(m.stake) : m.stake; Coins().add(back, why === 'left' ? 'Online match win' : 'Bet returned');
      overlay(why === 'left' ? `${m.opp} left the game` : 'Connection lost', why === 'left' ? `You win ${back} points` : 'Your bet was returned', why === 'left');
    });
  }
  function overlay(title, line, win, mode = -1) {
    if (win) { sfx.win(); confetti(); buzz([60, 40, 120]); }
    room.insertAdjacentHTML('beforeend', `<div class="bg-over"><div class="cup">${win ? '🏆' : '🤝'}</div><h2>${title}</h2>${line ? `<p>${line}</p>` : ''}${mode < 0 ? '<button class="btn pri" data-bg="online">New match</button>' : `<button class="btn pri" data-bg="again" data-i="${mode}">Play again</button>`}<button class="btn" data-bg="menu">Change mode</button></div>`);
  }
  function handle(id) {
    room.onclick = (e) => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      if (b.dataset.bg === 'close') close();
      else if (b.dataset.bg === 'mute') { muted = !muted; try { localStorage.setItem('airdrop-mute', muted ? '1' : '0'); } catch { /* private mode */ } b.textContent = muted ? '🔇' : '🔊'; }
      else if (b.dataset.bg === 'mode') play(id, +b.dataset.i);
      else if (b.dataset.bg === 'menu') menu(id);
      else if (b.dataset.bg === 'again') play(id, +b.dataset.i);
      else if (b.dataset.bg === 'online') online(id);
      else if (b.dataset.bg === 'claim') { Coins().claim(); online(id, '100 points added.'); }
      else if (b.dataset.bg === 'free') { Coins().claim(); menu(id); }
      else if (b.dataset.bg === 'stake') { stake = +b.dataset.i; room.querySelectorAll('[data-bg=stake]').forEach((n) => n.classList.toggle('on', n === b)); }
      else if (b.dataset.bg === 'quick') seek(id, { quick: true });
      else if (b.dataset.bg === 'host') seek(id, { host: String(100000 + Math.floor(Math.random() * 900000)) });
      else if (b.dataset.bg === 'join') { const code = room.querySelector('#code').value.replace(/\D/g, ''); if (code.length === 6) seek(id, { join: code }); else room.querySelector('.bg-note').textContent = 'Enter the 6 digit code.'; }
      else api.onButton?.(b.dataset.bg);
    };
  }
  function play(id, mode) {
    if (mode >= 0) {
      leave();
      if (Coins().get() < ENTRY) { menu(id); room.querySelector('.bg-note').textContent = `You need ${ENTRY} points to play. Complete tasks to earn more.`; return; }
      Coins().add(-ENTRY, 'Game entry');
    }
    stop(); const g = G[id], me = session, net = mode < 0 ? match : null;
    room.innerHTML = head(net ? `${g.name} · ⭐ ${reward(net.stake)}` : g.name, net ? '' : '<button class="btn" data-bg="menu" aria-label="Game menu">↺</button>') + '<div class="bg-players"></div><canvas class="bg-board"></canvas><div class="bg-say" role="status"></div><div class="bg-row"></div>';
    const canvas = room.querySelector('canvas.bg-board'), x = canvas.getContext('2d');
    const size = (ratio = 1) => {
      const w = Math.floor(Math.min(innerWidth - 20, 560, (innerHeight - 215) / ratio)), h = Math.floor(w * ratio), d = Math.min(2.5, devicePixelRatio || 1);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; canvas.width = w * d; canvas.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); return { w, h };
    };
    let seed = net?.seed || 0;
    const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
    const kind = net ? 'net' : g.modes[mode][1];
    const ctx = {
      canvas, x, size, mode: kind, net, alive: () => me === session,
      die: () => 1 + Math.floor((net ? random() : crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * 6),
      // seat 0 moves first; is this seat played on this phone?
      mine: (seat) => (net ? seat === net.side : kind === 'ai' ? seat === 0 : true),
      names: (pair) => (net ? (net.side ? [net.opp, 'You'] : ['You', net.opp]) : kind === 'ai' ? ['You', 'Computer'] : pair),
      send: (d) => net?.send(d),
      // the opponent's next move, taken only when this screen is ready for it
      take: (ready) => (net?.inbox.length && ready(net.inbox[0]) ? net.inbox.shift() : null),
      finish: (winner, names) => {
        const draw = winner < 0, iWon = !draw && ctx.mine(winner);
        const title = draw ? 'Draw' : names[winner] === 'You' ? 'You win!' : `${names[winner]} wins!`;
        let line = '';
        if (net) { net.finished = true; if (draw) Coins().add(net.stake, 'Bet returned'); else if (iWon) Coins().add(reward(net.stake), 'Online match win'); line = draw ? 'Your bet was returned' : iWon ? `+${reward(net.stake)} points` : `You lost ${net.stake} points`; net.end(false); }
        else if (kind === 'ai' && draw) { Coins().add(ENTRY, 'Entry returned'); line = 'Your entry was returned'; }
        else if (kind === 'ai' && iWon) { if (Coins().wonToday() + PRIZE <= DAILY_WIN) { Coins().add(PRIZE, 'Win against computer'); line = `+${PRIZE} points`; } else line = 'Daily winning limit against the computer reached'; }
        overlay(title, line, !draw && (kind === 'duo' || typeof kind === 'number' || iWon), mode);
      },
      later: (f, ms) => { const t = setTimeout(() => me === session && f(), ms); cleanup.push(() => clearTimeout(t)); },
      frame: (f) => { const step = (t) => { if (me !== session) return; if (f(t) !== false) requestAnimationFrame(step); }; requestAnimationFrame(step); },
      on: (name, f) => { canvas.addEventListener(name, f); cleanup.push(() => canvas.removeEventListener(name, f)); },
      at: (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; },
      players: (list, turn) => (room.querySelector('.bg-players').innerHTML = list.map(([n, color, sub], i) => `<div class="bg-p ${i === turn ? 'on' : ''}" style="--k:${color}"><b><i></i>${n}</b>${sub || ''}</div>`).join('')),
      say: (t) => (room.querySelector('.bg-say').textContent = t),
      buttons: (html) => (room.querySelector('.bg-row').innerHTML = html),
    };
    api.onButton = null; g.play(ctx, api);
  }
  const api = { rr, disc, wood, shade, sfx, buzz, TAU, open, close, isOpen: () => !!room };
  window.BoardRoom = api;

  // ---------- chess pieces, drawn (phone fonts turn chess symbols into emoji) ----------
  const piece = (x, type, white, cx, cy, s, lift = 0) => {
    x.save(); x.translate(cx, cy - lift); x.scale(s / 100, s / 100);
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(4, 37 + lift * 100 / s, 30, 9, 0, 0, TAU); x.fill();
    const g = x.createLinearGradient(-28, -35, 30, 40);
    if (white) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#d9e6ff'); g.addColorStop(1, '#8ea6d8'); } else { g.addColorStop(0, '#6d5cc4'); g.addColorStop(0.45, '#2b2158'); g.addColorStop(1, '#0d0a22'); }
    x.fillStyle = g; x.strokeStyle = white ? '#38508c' : '#9fe9ff'; x.lineWidth = 2.6; x.lineJoin = 'round';
    const P = (d) => { const p = new Path2D(d); x.fill(p); x.stroke(p); };
    P('M-28 40 Q-28 30 -20 29 L20 29 Q28 30 28 40 Z');
    if (type === 'p') { P('M-18 29 Q-8 12 -8 -2 L8 -2 Q8 12 18 29 Z'); P('M-13 -2 L13 -2 L13 4 L-13 4 Z'); P('M0 -30 a14 14 0 1 0 .1 0 Z'); }
    if (type === 'r') { P('M-18 29 L-14 -10 L14 -10 L18 29 Z'); P('M-22 -10 L-22 -34 L-13 -34 L-13 -25 L-5 -25 L-5 -34 L5 -34 L5 -25 L13 -25 L13 -34 L22 -34 L22 -10 Z'); }
    if (type === 'n') { P('M-18 29 Q-20 8 -4 -6 L-16 0 Q-28 2 -25 -10 L-8 -30 L-6 -42 L3 -32 Q26 -26 22 6 Q20 20 18 29 Z'); x.fillStyle = white ? '#38508c' : '#9fe9ff'; x.beginPath(); x.arc(-4, -21, 2.8, 0, TAU); x.fill(); }
    if (type === 'b') { P('M-17 29 Q-6 16 -8 6 L8 6 Q6 16 17 29 Z'); P('M0 -36 Q22 -14 9 6 L-9 6 Q-22 -14 0 -36 Z'); P('M0 -46 a5 5 0 1 0 .1 0 Z'); x.beginPath(); x.moveTo(-2, -24); x.lineTo(8, -12); x.stroke(); }
    if (type === 'q') { P('M-19 29 L-13 4 L13 4 L19 29 Z'); P('M-18 4 L-28 -30 L-13 -12 L-8 -38 L0 -14 L8 -38 L13 -12 L28 -30 L18 4 Z'); for (const [a, b] of [[-28, -33], [-8, -41], [8, -41], [28, -33]]) P(`M${a} ${b - 4} a4 4 0 1 0 .1 0 Z`); }
    if (type === 'k') { P('M-19 29 L-13 2 L13 2 L19 29 Z'); P('M-20 2 Q-32 -24 -6 -20 L0 -12 L6 -20 Q32 -24 20 2 Z'); P('M-3.5 -46 L3.5 -46 L3.5 -39 L11 -39 L11 -32 L3.5 -32 L3.5 -18 L-3.5 -18 L-3.5 -32 L-11 -32 L-11 -39 L-3.5 -39 Z'); }
    x.restore();
  };
  // Shared board-and-pieces screen for chess and draughts.
  function squares(ctx, rules, opts) {
    const { x } = ctx, { w } = ctx.size(1), m = w * 0.035, q = (w - 2 * m) / 8;
    let s = rules.start(), sel = null, path = [], anim = null, last = null, busy = false, moves = rules.moves(s), ended = false;
    const vs = ctx.mode === 'ai', names = ctx.names([opts.first, opts.second]), flip = ctx.net?.side === 1, seat = () => (s.turn === 'w' ? 0 : 1);
    const view = ([r, c]) => (flip ? [7 - r, 7 - c] : [r, c]);
    const center = (sq) => { const [r, c] = view(sq); return [m + c * q + q / 2, m + r * q + q / 2]; };
    const ends = (mv) => (mv.path ? [mv.path[0], mv.path[mv.path.length - 1]] : [mv.from, mv.to]);
    const info = () => {
      ctx.players([[names[0], opts.colors[0], opts.count(s, 'w')], [names[1], opts.colors[1], opts.count(s, 'b')]], s.turn === 'w' ? 0 : 1);
      if (!ended) ctx.say(busy && vs && s.turn === 'b' ? 'Computer is thinking…' : opts.status(s, moves, names[s.turn === 'w' ? 0 : 1]));
    };
    const targets = () => {
      if (!sel) return [];
      return moves.filter((mv) => { const p = mv.path || [mv.from, mv.to]; return p[0][0] === sel[0] && p[0][1] === sel[1] && path.every(([r, c], i) => p[i + 1]?.[0] === r && p[i + 1]?.[1] === c); }).map((mv) => ({ mv, sq: (mv.path || [mv.from, mv.to])[path.length + 1] }));
    };
    const draw = (t) => {
      ctx.x.clearRect(0, 0, w, w); window.BoardRoom.wood(x, 0, 0, w, w, opts.frame);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const dark = (r + c) % 2, a = m + c * q, b = m + r * q;
        const g = x.createLinearGradient(a, b, a + q, b + q); const pair = dark ? opts.dark : opts.light; g.addColorStop(0, pair[0]); g.addColorStop(1, pair[1]); x.fillStyle = g; x.fillRect(a, b, q + 0.6, q + 0.6);
      }
      const mark = (sq, color) => { const [r, c] = view(sq); x.fillStyle = color; x.fillRect(m + c * q, m + r * q, q, q); };
      if (last) last.forEach((sq) => mark(sq, 'rgba(255,200,87,.3)'));
      if (sel) mark(path.length ? path[path.length - 1] : sel, 'rgba(56,225,255,.55)');
      opts.warn?.(s, mark);
      for (const { sq } of targets()) { const [a, b] = center(sq); x.save(); x.shadowColor = '#43f5a8'; x.shadowBlur = 14; x.strokeStyle = '#7dffc8'; x.lineWidth = 2.5; x.beginPath(); x.arc(a, b, q * (0.2 + 0.05 * Math.sin((t || 0) / 180)), 0, TAU); x.stroke(); x.restore(); }
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        let p = s.b[r][c]; if (!p) continue;
        let [a, b] = center([r, c]), lift = 0;
        if (anim && anim.from[0] === r && anim.from[1] === c) continue;
        if (path.length && sel && sel[0] === r && sel[1] === c) { [a, b] = center(path[path.length - 1]); }
        if (sel && sel[0] === r && sel[1] === c) lift = q * 0.12;
        opts.draw(x, p, a, b, q, lift);
      }
      if (anim) {
        const k = Math.max(0, Math.min(1, ((t || 0) - anim.t0) / 240)), e = 1 - (1 - k) ** 3, i = Math.min(anim.pts.length - 2, Math.floor(e * (anim.pts.length - 1))), f = e * (anim.pts.length - 1) - i;
        const a = anim.pts[i], b = anim.pts[i + 1]; opts.draw(x, anim.p, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, q, Math.sin(f * Math.PI) * q * 0.3);
        if (k === 1) anim.done();
      }
    };
    const commit = (mv, skipFirst = 0) => {
      busy = true; const [from, to] = ends(mv), pts = (mv.path || [mv.from, mv.to]).slice(skipFirst).map(center);
      const captured = mv.path ? mv.taken.length : s.b[mv.to[0]][mv.to[1]] || mv.enpassant;
      sel = null; path = [];
      anim = { from, pts, p: s.b[from[0]][from[1]], t0: performance.now(), done: () => {
        anim = null; s = rules.apply(s, mv); last = [from, to]; busy = false; moves = rules.moves(s);
        captured ? (window.BoardRoom.sfx.take(), window.BoardRoom.buzz(40)) : window.BoardRoom.sfx.move();
        const res = rules.result(s);
        if (res) { ended = true; info(); ctx.say('Game over'); return ctx.finish(res === 'draw' ? -1 : res === 'w' ? 0 : 1, names); }
        info(); if (vs && s.turn === 'b') think();
      } };
    };
    const think = () => { busy = true; info(); ctx.later(() => commit(rules.best(s, opts.depth)), 450); };
    ctx.on('pointerdown', (e) => {
      if (busy || ended || !ctx.mine(seat())) return;
      const [px, py] = ctx.at(e), vr = Math.floor((py - m) / q), vc = Math.floor((px - m) / q); if (vr < 0 || vr > 7 || vc < 0 || vc > 7) return;
      const [r, c] = view([vr, vc]);
      const hit = targets().filter(({ sq }) => sq[0] === r && sq[1] === c);
      if (hit.length) {
        const mv = hit[0].mv;
        if (mv.path && mv.path.length > path.length + 2) { path.push([r, c]); window.BoardRoom.sfx.move(); ctx.say('Keep jumping!'); return; }
        ctx.send(mv); return commit(mv, path.length);
      }
      if (path.length) return;
      const own = moves.some((mv) => { const f = ends(mv)[0]; return f[0] === r && f[1] === c; });
      sel = own ? [r, c] : null; if (own) window.BoardRoom.buzz(8);
    });
    info();
    ctx.frame((t) => {
      const got = ended || busy || ctx.mine(seat()) ? null : ctx.take(() => true);
      if (got) { const want = JSON.stringify(got), mv = moves.find((v) => JSON.stringify(v) === want); if (mv) { sel = null; path = []; commit(mv); } }
      draw(t);
    });
  }
  const miniBoard = (x, w, h, light, dark, put) => {
    x.clearRect(0, 0, w, h); const q = w / 8;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { x.fillStyle = (r + c) % 2 ? dark : light; x.fillRect(c * q, r * q, q, q); }
    put(q);
    const g = x.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, 'transparent'); g.addColorStop(1, 'rgba(5,8,28,.7)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  };
  const TWO = [['🤖 Play the computer', 'ai'], ['👥 Two players, one phone', 'duo']];
  G.chess = {
    name: 'Chess', color: '#38a8ff', tag: 'Full rules · computer or friend', modes: TWO, help: 'Tap a piece, then a glowing circle. Castling, en passant and promotion to a queen are included.',
    cover: (x, w, h) => miniBoard(x, w, h, '#cfe0ff', '#3f5fb4', (q) => [['r', 0, 1.2, 1.3], ['k', 1, 3, 2.4], ['n', 0, 5.6, 3.1], ['q', 1, 6.4, 1.2], ['p', 0, 2, 4.2], ['b', 1, 4.3, 4.3]].forEach(([t, wh, c, r]) => piece(x, t, !wh, c * q, r * q, q * 1.45))),
    play: (ctx) => squares(ctx, {
      start: Core.Chess.start, apply: Core.Chess.apply, result: Core.Chess.result, best: (s) => Core.Chess.best(s, 3),
      // a pawn reaching the far side becomes a queen
      moves: (s) => Core.Chess.moves(s).filter((m) => !m.promo || m.promo.toLowerCase() === 'q'),
    }, {
      first: 'White', second: 'Black', colors: ['#e8f0ff', '#8b6cff'], frame: '#3a2a6e', light: ['#e4eeff', '#bcd0f6'], dark: ['#5578c8', '#34508f'],
      count: (s, side) => `${s.b.flat().filter((p) => p && Core.Chess.side(p) === side).length} pieces`,
      status: (s, moves, name) => `${Core.Chess.inCheck(s, s.turn) ? 'CHECK! ' : ''}${name === 'You' ? 'Your move' : name + ' to move'}`,
      warn: (s, mark) => { if (Core.Chess.inCheck(s, s.turn)) s.b.forEach((row, r) => row.forEach((p, c) => { if (p === (s.turn === 'w' ? 'K' : 'k')) mark([r, c], 'rgba(255,70,110,.7)'); })); },
      draw: (x, p, a, b, q, lift) => piece(x, p.toLowerCase(), p === p.toUpperCase(), a, b, q * 0.96, lift),
    }),
  };
  const checker = (x, p, a, b, q, lift) => {
    const red = p.toLowerCase() === 'w', base = red ? '#ff4d6d' : '#2ad4ff', r = q * 0.39;
    disc(x, a, b - lift + 2, r, shade(base, -0.4).replace(/rgb\((\d+),(\d+),(\d+)\)/, (_, ...n) => '#' + n.slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('')), lift); disc(x, a, b - lift - 2, r, base);
    x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 1.5; for (const k of [0.68, 0.42]) { x.beginPath(); x.arc(a, b - lift - 2, r * k, 0, TAU); x.stroke(); }
    if (p === p.toUpperCase()) { x.save(); x.translate(a, b - lift - 2); x.scale(q / 100, q / 100); x.fillStyle = '#ffd66b'; x.strokeStyle = '#7a4a00'; x.lineWidth = 2.5; const c = new Path2D('M-22 14 L-25 -16 L-11 -4 L0 -22 L11 -4 L25 -16 L22 14 Z'); x.fill(c); x.stroke(c); x.restore(); }
  };
  G.draughts = {
    name: 'Draughts', color: '#ff5c7a', tag: 'Checkers · jump and crown', modes: TWO, help: 'Move diagonally. If you can jump you must. Reach the far side to become a king.',
    cover: (x, w, h) => miniBoard(x, w, h, '#f3d9b1', '#7c3f34', (q) => [['w', 1.5, 3.5], ['b', 2.5, 2.5], ['B', 5.5, 1.5], ['w', 6.5, 4.5], ['W', 3.5, 1.5], ['b', 4.5, 4.5]].forEach(([p, c, r]) => checker(x, p, c * q, r * q, q * 1.25, 0))),
    play: (ctx) => squares(ctx, { start: Core.Draughts.start, apply: Core.Draughts.apply, result: Core.Draughts.result, moves: Core.Draughts.moves, best: (s) => Core.Draughts.best(s, 5) }, {
      first: 'Red', second: 'Blue', colors: ['#ff4d6d', '#2ad4ff'], frame: '#5a2a1c', light: ['#f7e2bd', '#e2bf8c'], dark: ['#8a4a3a', '#5c2a26'],
      count: (s, side) => `${s.b.flat().filter((p) => p && p.toLowerCase() === side).length} left`,
      status: (s, moves, name) => `${name === 'You' ? 'Your move' : name + ' to move'}${moves[0]?.taken.length ? ' · you must jump' : ''}`,
      draw: checker,
    }),
  };

  // ---------- dice games ----------
  const SEAT = ['#ff4d6d', '#2fd67b', '#ffc12e', '#2aa8ff'], SEATNAME = ['Red', 'Green', 'Yellow', 'Blue'];
  const dieFace = (x, a, b, s, n, color) => {
    x.save(); x.shadowColor = color; x.shadowBlur = 18; const g = x.createLinearGradient(a, b, a + s, b + s); g.addColorStop(0, '#fff'); g.addColorStop(1, '#c4cff0'); x.fillStyle = g; rr(x, a, b, s, s, s * 0.22); x.fill(); x.restore();
    const at = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[n];
    for (const [i, j] of at) disc(x, a + s * (0.25 + i * 0.25), b + s * (0.25 + j * 0.25), s * 0.085, '#1b2357');
  };
  const pawn = (x, a, b, r, color) => { disc(x, a, b + r * 0.25, r, color); disc(x, a, b - r * 0.5, r * 0.62, color); };
  const diceModes = [['🤖 Play the computer', 'ai'], ['👥 2 players', 2], ['👥 3 players', 3], ['👥 4 players', 4]];
  // The 52 shared squares, clockwise from red's start, on a 15×15 board.
  const TRACK = [[6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7], [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14], [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7], [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0], [6, 0]];
  const HOMEWAY = [(i) => [7, 1 + i], (i) => [1 + i, 7], (i) => [7, 13 - i], (i) => [13 - i, 7]];
  const YARD = [[0, 0], [0, 9], [9, 9], [9, 0]];
  const ludoBoard = (x, w) => {
    const u = w / 15, cell = (r, c, fill) => { x.fillStyle = fill; x.fillRect(c * u, r * u, u, u); x.strokeStyle = 'rgba(30,40,100,.3)'; x.lineWidth = 1; x.strokeRect(c * u + 0.5, r * u + 0.5, u - 1, u - 1); };
    const bg = x.createLinearGradient(0, 0, w, w); bg.addColorStop(0, '#f7f9ff'); bg.addColorStop(1, '#ccd7f8'); x.fillStyle = bg; x.fillRect(0, 0, w, w);
    TRACK.forEach(([r, c], i) => cell(r, c, i % 13 === 0 ? SEAT[i / 13] : '#fff'));
    HOMEWAY.forEach((f, k) => { for (let i = 0; i < 5; i++) cell(...f(i), SEAT[k]); });
    YARD.forEach(([r, c], k) => {
      const g = x.createLinearGradient(c * u, r * u, (c + 6) * u, (r + 6) * u); g.addColorStop(0, SEAT[k]); g.addColorStop(1, shade(SEAT[k], -0.45)); x.fillStyle = g; x.fillRect(c * u, r * u, 6 * u, 6 * u);
      x.fillStyle = 'rgba(255,255,255,.94)'; rr(x, (c + 0.8) * u, (r + 0.8) * u, 4.4 * u, 4.4 * u, u); x.fill();
      for (const [a, b] of [[1.9, 1.9], [4.1, 1.9], [1.9, 4.1], [4.1, 4.1]]) { x.fillStyle = shade(SEAT[k], 0.55); x.beginPath(); x.arc((c + a) * u, (r + b) * u, u * 0.7, 0, TAU); x.fill(); }
    });
    [[[6, 6], [9, 6]], [[6, 6], [6, 9]], [[6, 9], [9, 9]], [[9, 6], [9, 9]]].forEach(([p, q2], k) => { x.fillStyle = SEAT[k]; x.beginPath(); x.moveTo(p[1] * u, p[0] * u); x.lineTo(q2[1] * u, q2[0] * u); x.lineTo(7.5 * u, 7.5 * u); x.closePath(); x.fill(); x.strokeStyle = '#fff'; x.stroke(); });
    x.fillStyle = 'rgba(30,40,100,.45)'; x.font = `${u * 0.72}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    Core.Ludo.SAFE.forEach((i) => { const [r, c] = TRACK[i]; x.fillStyle = i % 13 === 0 ? '#fff' : 'rgba(30,40,100,.45)'; x.fillText('★', (c + 0.5) * u, (r + 0.55) * u); });
  };
  G.ludo = {
    name: 'Ludo', color: '#ffb020', tag: '2–4 players or computer', modes: diceModes, help: 'Tap the dice. Roll a six to leave home. Stars are safe squares. Land on a rival to send it back.',
    cover: (x, w, h) => { x.clearRect(0, 0, w, h); x.save(); x.translate((w - h) / 2, 0); x.beginPath(); x.rect(0, 0, h, h); x.clip(); ludoBoard(x, h); pawn(x, h * 0.2, h * 0.2, h * 0.045, SEAT[0]); pawn(x, h * 0.77, h * 0.22, h * 0.045, SEAT[1]); pawn(x, h * 0.45, h * 0.83, h * 0.045, SEAT[3]); x.restore(); dieFace(x, w * 0.43, h * 0.4, h * 0.22, 6, '#ffc12e'); },
    play: (ctx) => {
      const { x } = ctx, { w, h } = ctx.size(1.2), u = w / 15, vs = ctx.mode === 'ai', n = vs || ctx.net ? 2 : ctx.mode;
      const seats = n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3], names = ctx.names(seats.map((v) => SEATNAME[v]));
      let s = Core.Ludo.start(seats), die = 6, phase = 'roll', rolling = 0, hop = null, ended = false;
      const name = (t) => names[t], bot = () => vs && s.turn === 1, away = () => !ctx.mine(s.turn);
      const spot = (seat, step, i) => {
        if (step === -1) { const [r, c] = YARD[seat]; const [a, b] = [[1.9, 1.9], [4.1, 1.9], [1.9, 4.1], [4.1, 4.1]][i]; return [(c + a) * u, (r + b) * u]; }
        if (step === 56) { const [a, b] = [[6.6, 7.5], [7.5, 6.6], [8.4, 7.5], [7.5, 8.4]][seat]; return [(a + (i - 1.5) * 0.16) * u, b * u]; }
        const [r, c] = step > 50 ? HOMEWAY[seat](step - 51) : TRACK[Core.Ludo.square(seat, step)]; return [(c + 0.5) * u, (r + 0.5) * u];
      };
      const info = () => ctx.players(seats.map((seat, t) => [name(t), SEAT[seat], `${s.tok[t].filter((v) => v === 56).length}/4 home`]), s.turn);
      const draw = (t) => {
        x.clearRect(0, 0, w, h); ludoBoard(x, w);
        const movable = phase === 'pick' && !away() ? Core.Ludo.moves(s, die) : [], pile = {};
        s.tok.forEach((list, k) => list.forEach((v, i) => {
          if (hop && hop.k === k && hop.i === i) return;
          let [a, b] = spot(seats[k], v, i); const key = a + ':' + b, m2 = (pile[key] = (pile[key] || 0) + 1) - 1; a += m2 * u * 0.17; b -= m2 * u * 0.1;
          if (k === s.turn && movable.includes(i)) { x.save(); x.strokeStyle = '#111a55'; x.lineWidth = 2.5; x.setLineDash([4, 3]); x.lineDashOffset = -t / 40; x.beginPath(); x.arc(a, b, u * 0.55, 0, TAU); x.stroke(); x.restore(); }
          pawn(x, a, b - (k === s.turn && movable.includes(i) ? Math.abs(Math.sin(t / 220)) * u * 0.2 : 0), u * 0.34, SEAT[seats[k]]);
        }));
        if (hop) {
          const f = Math.max(0, (t - hop.t0) / 130), j = Math.floor(f), pts = hop.pts;
          if (j >= pts.length - 1) { const d = hop.done; hop = null; d(); } else { const a = pts[j], b = pts[j + 1], k = f - j; pawn(x, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * u * 0.7, u * 0.4, SEAT[seats[hop.k]]); }
        }
        const size = Math.min(h - w - 12, 74), shake = rolling ? Math.sin(t / 30) * 5 : phase === 'roll' && !away() ? Math.sin(t / 250) * 2 : 0;
        dieFace(x, w / 2 - size / 2 + shake, w + 8, size, rolling ? 1 + (Math.floor(t / 70) % 6) : die, SEAT[seats[s.turn]]);
        x.fillStyle = '#fff'; x.font = "700 12px 'Sora',sans-serif"; x.textAlign = 'left'; x.textBaseline = 'middle'; if (phase === 'roll' && !away() && !rolling) x.fillText('◀ TAP DICE', w / 2 + size / 2 + 12, w + 8 + size / 2);
      };
      const pass = (again) => { if (ended) return; s = Core.Ludo.next(s, again); phase = 'roll'; info(); ctx.say(bot() ? 'Computer’s turn' : `${name(s.turn) === 'You' ? 'Your' : name(s.turn) + '’s'} turn: roll the dice`); if (bot()) ctx.later(throwDie, 600); };
      const moveToken = (i) => {
        phase = 'moving'; const k = s.turn, seat = seats[k], from = s.tok[k][i], next = Core.Ludo.apply(s, i, die), to = next.tok[k][i];
        const pts = from === -1 ? [spot(seat, -1, i), spot(seat, 0, i)] : Array.from({ length: to - from + 1 }, (_, d) => spot(seat, from + d, i));
        hop = { k, i, pts, t0: performance.now(), done: () => {
          s = next; if (next.captured) { window.BoardRoom.sfx.take(); window.BoardRoom.buzz(60); } else window.BoardRoom.sfx.move(); info();
          if (s.done.length) { ended = true; return ctx.finish(s.done[0], names); }
          pass(next.again);
        } };
      };
      const throwDie = () => {
        if (phase !== 'roll' || ended) return; phase = 'rolling'; rolling = 1; window.BoardRoom.sfx.dice();
        ctx.later(() => {
          rolling = 0; die = ctx.die(); s.sixes = die === 6 ? s.sixes + 1 : 0;
          if (s.sixes === 3) { ctx.say('Three sixes: turn lost'); return ctx.later(() => pass(false), 900); }
          const list = Core.Ludo.moves(s, die);
          if (!list.length) { phase = 'wait'; ctx.say(`Rolled ${die}: no move`); return ctx.later(() => pass(false), 900); }
          phase = 'pick'; ctx.say(`Rolled ${die}${away() ? '' : ': choose a token'}`);
          const same = list.every((i) => s.tok[s.turn][i] === s.tok[s.turn][list[0]]);
          if (bot()) ctx.later(() => moveToken(Core.Ludo.pick(s, die)), 500); else if (same && !away()) ctx.later(() => phase === 'pick' && choose(list[0]), 300);
        }, 550);
      };
      const choose = (i) => { ctx.send({ k: 'move', i }); moveToken(i); };
      ctx.on('pointerdown', (e) => {
        if (away() || ended) return; const [px, py] = ctx.at(e);
        if (phase === 'roll') { if (py > w - u) { ctx.send({ k: 'roll' }); throwDie(); } else ctx.say('Tap the dice below the board'); return; }
        if (phase !== 'pick') return;
        let best = null, gap = u * 1.3; for (const i of Core.Ludo.moves(s, die)) { const [a, b] = spot(seats[s.turn], s.tok[s.turn][i], i), d = Math.hypot(px - a, py - b); if (d < gap) { gap = d; best = i; } }
        if (best !== null) choose(best);
      });
      info(); ctx.say(away() ? `${name(0)} starts` : 'Tap the dice to start');
      ctx.frame((t) => {
        const got = ended || !away() ? null : ctx.take((m2) => (m2.k === 'roll' ? phase === 'roll' : phase === 'pick'));
        if (got?.k === 'roll') throwDie(); else if (got && Core.Ludo.moves(s, die).includes(got.i)) moveToken(got.i);
        draw(t);
      });
    },
  };
  const cellAt = (n, q) => { const r = Math.floor((n - 1) / 10), c = r % 2 ? 9 - ((n - 1) % 10) : (n - 1) % 10; return [c * q + q / 2, (9 - r) * q + q / 2]; };
  const snakeBoard = (x, w) => {
    const q = w / 10, tints = ['#24357f', '#3a2a80', '#17566f', '#5b2a6a'];
    for (let n = 1; n <= 100; n++) { const [a, b] = cellAt(n, q); x.fillStyle = tints[(n * 3 + Math.floor((n - 1) / 10)) % 4]; x.fillRect(a - q / 2, b - q / 2, q + 0.5, q + 0.5); x.fillStyle = 'rgba(255,255,255,.55)'; x.font = `700 ${q * 0.24}px sans-serif`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(n, a - q / 2 + 2, b - q / 2 + 2); }
    Object.entries(Core.Snakes.JUMPS).forEach(([from, to], k) => {
      const [a, b] = cellAt(+from, q), [c, d] = cellAt(to, q), len = Math.hypot(c - a, d - b), nx = -(d - b) / len, ny = (c - a) / len;
      x.lineCap = 'round';
      if (to > +from) {
        x.strokeStyle = '#ffd36b'; x.lineWidth = q * 0.1; for (const side of [-1, 1]) { x.beginPath(); x.moveTo(a + nx * side * q * 0.2, b + ny * side * q * 0.2); x.lineTo(c + nx * side * q * 0.2, d + ny * side * q * 0.2); x.stroke(); }
        x.lineWidth = q * 0.07; for (let t = 0.1; t < 0.95; t += q / len / 2) { const px = a + (c - a) * t, py = b + (d - b) * t; x.beginPath(); x.moveTo(px + nx * q * 0.2, py + ny * q * 0.2); x.lineTo(px - nx * q * 0.2, py - ny * q * 0.2); x.stroke(); }
      } else {
        const color = ['#4dff9a', '#ff5c8a', '#2ae0ff', '#ff9d2e'][k % 4], path = () => { x.beginPath(); x.moveTo(a, b); x.bezierCurveTo(a + (c - a) * 0.3 + nx * q * 1.3, b + (d - b) * 0.3 + ny * q * 1.3, a + (c - a) * 0.7 - nx * q * 1.3, b + (d - b) * 0.7 - ny * q * 1.3, c, d); };
        x.strokeStyle = shade(color, -0.55); x.lineWidth = q * 0.32; path(); x.stroke(); x.strokeStyle = color; x.lineWidth = q * 0.2; path(); x.stroke(); x.setLineDash([3, q * 0.22]); x.strokeStyle = '#fff8'; x.lineWidth = q * 0.1; path(); x.stroke(); x.setLineDash([]);
        disc(x, a, b, q * 0.24, color); for (const side of [-1, 1]) { disc(x, a + side * q * 0.1, b - q * 0.06, q * 0.06, '#ffffff'); disc(x, a + side * q * 0.1, b - q * 0.06, q * 0.03, '#000000'); }
      }
    });
  };
  G.snakes = {
    name: 'Snakes & Ladders', color: '#2fd67b', tag: '2–4 players or computer', modes: diceModes, help: 'Tap to roll. Climb ladders, avoid snakes. You need the exact number to reach 100.',
    cover: (x, w, h) => { x.clearRect(0, 0, w, h); x.save(); x.translate(0, h - w); snakeBoard(x, w); x.restore(); dieFace(x, w * 0.42, h * 0.36, h * 0.24, 5, '#2fd67b'); },
    play: (ctx) => {
      const { x } = ctx, { w, h } = ctx.size(1.18), q = w / 10, vs = ctx.mode === 'ai', n = vs || ctx.net ? 2 : ctx.mode, names = ctx.names(SEATNAME.slice(0, n));
      const at = Array(n).fill(1); let turn = 0, die = 1, busy = false, rolling = false, hop = null, ended = false;
      const name = (t) => names[t];
      const info = () => ctx.players(at.map((v, t) => [name(t), SEAT[t], 'square ' + v]), turn);
      const glide = (pts, ms, done) => { hop = { pts, ms, t0: performance.now(), k: turn, done }; };
      const go = () => {
        if (busy || ended) return; busy = true; rolling = true; window.BoardRoom.sfx.dice();
        ctx.later(() => {
          rolling = false; die = ctx.die(); const from = at[turn], mv = Core.Snakes.move(from, die);
          const finish = () => {
            info(); if (at[turn] === 100) { ended = true; return ctx.finish(turn, names); }
            if (die !== 6) turn = (turn + 1) % n; busy = false; info(); ctx.say(vs && turn === 1 ? 'Computer’s turn' : `${name(turn) === 'You' ? 'Your' : name(turn) + '’s'} turn: tap to roll`); if (vs && turn === 1) ctx.later(go, 700);
          };
          if (mv.to === from) { ctx.say(`Rolled ${die}: need the exact number`); return ctx.later(finish, 900); }
          ctx.say(`Rolled ${die}`);
          glide(Array.from({ length: mv.to - from + 1 }, (_, i) => cellAt(from + i, q)), 150, () => {
            at[turn] = mv.to; window.BoardRoom.sfx.move();
            if (!mv.jump) return finish();
            const up = mv.jump > mv.to; ctx.say(up ? 'Ladder! Up you go 🪜' : 'Snake! Down you slide 🐍'); up ? window.BoardRoom.sfx.win() : window.BoardRoom.sfx.take(); window.BoardRoom.buzz(60);
            glide([cellAt(mv.to, q), cellAt(mv.jump, q)], 600, () => { at[turn] = mv.jump; finish(); });
          });
        }, 500);
      };
      ctx.on('pointerdown', () => { if (ctx.mine(turn) && !busy && !ended) { ctx.send({ k: 'roll' }); go(); } });
      info(); ctx.say('Tap anywhere to roll');
      ctx.frame((t) => {
        if (!ended && !busy && !ctx.mine(turn) && ctx.take(() => true)) go();
        x.clearRect(0, 0, w, h); snakeBoard(x, w);
        at.forEach((v, k) => { if (hop && hop.k === k) return; const [a, b] = cellAt(v, q); pawn(x, a + (k - (n - 1) / 2) * q * 0.17, b + q * 0.08, q * 0.24, SEAT[k]); });
        if (hop) { const f = Math.max(0, (t - hop.t0) / hop.ms), j = Math.floor(f); if (j >= hop.pts.length - 1) { const d = hop.done; hop = null; d(); } else { const a = hop.pts[j], b = hop.pts[j + 1], k = Math.max(0, f - j); pawn(x, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - (hop.ms < 300 ? Math.sin(k * Math.PI) * q * 0.6 : 0), q * 0.3, SEAT[hop.k]); } }
        const size = Math.min(h - w - 12, 70); dieFace(x, w / 2 - size / 2 + (rolling ? Math.sin(t / 30) * 6 : 0), w + 8, size, rolling ? 1 + (Math.floor(t / 70) % 6) : die, SEAT[turn]);
      });
    },
  };
})();
