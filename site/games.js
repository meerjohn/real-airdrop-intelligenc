// The Games section: hub, loading screen, menus, levels, sound, pause and results around the five games.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A: actions, card, head, kv, esc, num, act } = X;
  const G = window.AirdropArcade, V = window.AirdropViews, IDS = Object.keys(G.LEVELS);
  const prefs = Object.assign({ sound: true, music: true }, X.ls.get('airdrop-audio'));
  const arcade = () => X.S.arcade || { progress: {}, runs: [], boards: {}, points: 0, today: 0 };
  const prog = (id, l) => arcade().progress[id]?.['L' + l];
  const stars = (id) => Array.from({ length: G.LEVELS[id] }, (_, i) => prog(id, i + 1)?.stars || 0).reduce((a, b) => a + b, 0);
  const unlocked = (id, l) => l === 1 || !!prog(id, l - 1)?.stars;
  const awards = (id) => { const won = (l) => !!prog(id, l)?.stars; return [['First victory', won(1)], ['Perfect run', Array.from({ length: 10 }, (_, i) => prog(id, i + 1)?.stars).includes(3)], ['Halfway hero', won(5)], ['Grand master', won(10)]]; };
  const chips = (id) => `<div class="awards">${awards(id).map(([n, ok]) => `<span class="pill ${ok ? 'ok' : 'off'}">${ok ? '★ ' : '☆ '}${n}</span>`).join('')}</div>`;
  const points = () => `${num(X.points())} points`;

  VIEWS.games = () => {
    queueMicrotask(() => document.querySelectorAll('canvas[data-cover]').forEach((c) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, -120); V[c.dataset.cover].cover(g, 4000); }));
    return head('Games', `<span class="pill wait">${points()}</span>`)
      + `<p class="small mut">Each game costs 5 points to start and wins add points. Points have no cash value. Won today ${arcade().today} of ${G.DAILY_CAP}.</p>
      <div class="ghub">${IDS.map((id) => `<button type="button" class="gcard" data-act="playGame" data-arg="${id}" style="--c:${V[id].color}"><canvas data-cover="${id}" width="360" height="360" aria-hidden="true"></canvas><span class="gtag">${V[id].tag}</span><b>${V[id].name}</b><small>★ ${stars(id)} / ${G.LEVELS[id] * 3}</small><i>PLAY</i></button>`).join('')}</div>`;
  };

  // ---------- sound: synthesised here, so there are no audio files to load ----------
  let ac = null, tune = null;
  const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } return ac; };
  function tone(freq, dur, type, vol, slide = 0, at = 0) {
    const c = audio(); if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur);
  }
  const SFX = { tap: () => tone(520, .06, 'triangle', .07), place: () => tone(240, .11, 'square', .05, -90), clear: () => [523, 659, 784].forEach((f, i) => tone(f, .16, 'triangle', .09, 0, i * .05)), coin: () => { tone(988, .07, 'square', .04); tone(1318, .12, 'square', .04, 0, .06); }, hit: () => tone(150, .28, 'sawtooth', .13, -100), no: () => tone(150, .09, 'square', .05), shot: () => tone(760, .05, 'sine', .025, -460), pop: () => tone(330, .08, 'triangle', .06, -200), win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .34, 'triangle', .11, 0, i * .11)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, .34, 'sawtooth', .08, 0, i * .16)) };
  let lastShot = 0;
  const sfx = (n) => { if (!prefs.sound) return; if (n === 'shot' || n === 'pop' || n === 'tap') { const now = performance.now(); if (now - lastShot < 60) return; lastShot = now; } SFX[n]?.(); };
  const stopMusic = () => { clearInterval(tune); tune = null; };
  function startMusic(m) {
    stopMusic(); if (!prefs.music || !audio()) return;
    let step = 0; const hz = (n) => 440 * 2 ** ((n - 69) / 12), line = [0, 2, 4, 2, 1, 3, 4, 3];
    tune = setInterval(() => {
      if (document.hidden) return;
      const bar = Math.floor(step / 8) % 4, root = m.root + [0, 0, 5, 3][bar];
      if (step % 4 === 0) tone(hz(root - 12), .34, 'triangle', .06);
      if (step % 2 === 0) tone(hz(root + 12 + m.scale[line[(step / 2 + bar) % 8] % m.scale.length]), .22, 'sine', .03);
      if (step % 8 === 4) tone(90, .09, 'sine', .08, -55);
      step++;
    }, 30000 / m.bpm);
  }

  // ---------- full-screen player ----------
  let run = null; // the open game
  const $ = (s) => run.el.querySelector(s);
  const btn = (cmd, label, cls = '', off = false) => `<button type="button" class="btn ${cls}" data-cmd="${cmd}" ${off ? 'disabled' : ''}>${label}</button>`;
  const toggles = () => `<div class="row">${btn('sound', '🔊 Sound ' + (prefs.sound ? 'on' : 'off'))}${btn('music', '🎵 Music ' + (prefs.music ? 'on' : 'off'))}</div>`;
  const panel = (html) => { const o = $('.arc-over'); o.innerHTML = html ? `<div>${html}</div>` : ''; o.hidden = !html; if (html) o.scrollTop = 0; };

  function open(id) {
    close(true);
    const el = document.createElement('div'); el.className = 'arc'; el.style.setProperty('--c', V[id].color);
    el.innerHTML = `<div class="arc-top">${btn('back', '←')}<b>${V[id].name}</b>${btn('pause', '❚❚')}</div><div class="arc-stage"><canvas tabindex="0" aria-label="${V[id].name} game board"></canvas></div><div class="arc-over"></div>`;
    document.body.appendChild(el); document.body.classList.add('playing');
    history.pushState({ arc: id }, '');
    run = { id, el, view: V[id], mode: 'level', level: nextLevel(id), state: 'loading', s: null, vs: null, log: [], parts: [], floats: [], shake: 0, acc: 0, last: performance.now() };
    el.addEventListener('click', onClick);
    const cv = $('canvas'); run.cv = cv; run.g = cv.getContext('2d');
    cv.addEventListener('pointerdown', (e) => { if (run.state !== 'play') return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* not needed */ } const [x, y] = local(e); run.view.down(x, y, run.s, run.vs, api); });
    cv.addEventListener('pointermove', (e) => { if (run?.state !== 'play') return; const [x, y] = local(e); run.view.move(x, y, run.s, run.vs, api); });
    cv.addEventListener('pointerup', (e) => { if (run?.state !== 'play') return; const [x, y] = local(e); run.view.up(x, y, run.s, run.vs, api); });
    cv.addEventListener('pointercancel', () => { if (run) Object.assign(run.vs || {}, { drag: null, joy: null, start: null }); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    resize(); newState();
    loading(); requestAnimationFrame(frame);
  }
  function loading() {
    panel(`<span class="pill">${run.view.tag}</span><h2>${run.view.name}</h2><div class="load"><i></i></div><p class="small mut">Loading…</p>`);
    const me = run;
    Promise.all([document.fonts?.ready, new Promise((r) => setTimeout(r, 700))]).then(() => { if (run === me) menu(); });
  }
  const nextLevel = (id) => { let l = 1; while (l < G.LEVELS[id] && prog(id, l)?.stars) l++; return l; };
  function close(silent) {
    if (!run) return;
    stopMusic(); run.el.remove(); run = null; document.body.classList.remove('playing');
    if (!silent) X.refresh();
  }
  function menu() {
    const { id, view } = run; run.state = 'menu'; stopMusic();
    const b = arcade().boards[id]?.[G.setup(id, 'level', run.level, Date.now()).key] || [];
    panel(`<span class="pill">${view.tag}</span><h2>${view.name}</h2><p class="small">${view.goal}</p>
      <div class="lvls">${Array.from({ length: G.LEVELS[id] }, (_, i) => { const l = i + 1, p = prog(id, l), ok = unlocked(id, l); return `<button type="button" class="btn ${run.mode === 'level' && run.level === l ? 'pri' : ''}" data-cmd="level" data-v="${l}" ${ok ? '' : 'disabled'}>${ok ? l : '🔒'}<small>${p?.stars ? '★'.repeat(p.stars) : ok ? '·' : ''}</small></button>`; }).join('')}</div>
      <p class="small mut">Level ${run.level}: first win pays ${G.REWARD[run.level - 1]} game points. Best score ${num(prog(id, run.level)?.best || 0)}</p>
      ${btn('start', 'Play level ' + run.level, 'pri cta')}
      ${btn('daily', 'Daily challenge · ' + G.DAILY_POINTS + ' points')}
      ${toggles()}
      <details><summary>How to play</summary><p class="small">${view.how} P or Esc pauses, R restarts.</p></details>
      <details><summary>Achievements and high scores</summary>${chips(id)}${b.length ? kv(b.slice(0, 5).map((r, i) => [(i + 1) + '. ' + esc(r.name), num(r.score)])) : '<p class="small mut">No score on level ' + run.level + ' yet.</p>'}</details>`);
  }
  function newState() {
    const o = G.setup(run.id, run.mode, run.level, Date.now());
    Object.assign(run, { opts: o, s: G.GAMES[run.id].new(o), vs: run.view.init(), log: [], parts: [], floats: [], shake: 0, acc: 0, saved: false });
  }
  function start() {
    if (X.store.book) { if (X.points() < 5) return X.toast('You need 5 points to play. Complete a task first.'); X.store.book(-5, 'Arcade entry'); }
    audio(); newState(); run.state = 'play'; panel(''); startMusic(run.view.music); run.cv.focus({ preventScroll: true }); }
  function pause() {
    if (run.state !== 'play') return;
    run.state = 'pause'; stopMusic();
    Object.assign(run.vs, { drag: null, joy: null, start: null, held: {} });
    panel(`<h2>Paused</h2>${btn('resume', 'Resume', 'pri cta')}${btn('start', 'Restart level')}${btn('menu', 'Choose level')}${btn('quit', 'Quit to Games')}${toggles()}`);
  }
  const resume = () => { run.state = 'play'; panel(''); run.last = performance.now(); run.acc = 0; startMusic(run.view.music); };
  function onClick(e) {
    e.stopPropagation();
    const b = e.target.closest('[data-cmd]'); if (!b || !run) return;
    const c = b.dataset.cmd; audio(); if (c !== 'sound') sfx('tap');
    if (c === 'back') { if (run.state === 'play') pause(); else history.back(); }
    else if (c === 'pause') { if (run.state === 'play') pause(); else if (run.state === 'pause') resume(); }
    else if (c === 'quit') history.back();
    else if (c === 'menu') { newState(); menu(); }
    else if (c === 'level') { run.level = +b.dataset.v; run.mode = 'level'; newState(); menu(); }
    else if (c === 'start') start();
    else if (c === 'daily') { run.mode = 'daily'; start(); }
    else if (c === 'next') { run.mode = 'level'; run.level = Math.min(G.LEVELS[run.id], run.level + 1); start(); }
    else if (c === 'resume') resume();
    else if (c === 'sound' || c === 'music') {
      prefs[c] = !prefs[c]; X.ls.set('airdrop-audio', prefs);
      b.textContent = (c === 'sound' ? '🔊 Sound ' : '🎵 Music ') + (prefs[c] ? 'on' : 'off');
      if (c === 'music' && !prefs.music) stopMusic();
    }
  }
  async function finish() {
    const me = run, { s, id, mode, opts, log } = run;
    run.state = 'over'; stopMusic(); sfx(s.won ? 'win' : 'lose');
    let note = 'Saving…', earned = 0;
    const show = () => {
      if (run !== me || run.state !== 'over') return;
      const last = run.level >= G.LEVELS[id];
      panel(`<h2 class="${s.won ? 'gold' : ''}">${s.won ? 'Victory!' : 'Game over'}</h2><div class="stars">${[1, 2, 3].map((i) => `<span class="${i <= s.stars ? 'on' : ''}">★</span>`).join('')}</div><div class="total">${num(s.score)}</div>
        ${earned ? `<p class="pill ok">+${earned} points</p>` : ''}<p class="small mut">${esc(note)}</p>
        ${s.won && mode === 'level' && !last ? btn('next', 'Next level', 'pri cta') : ''}${btn('start', s.won ? 'Play again' : 'Try again', s.won ? '' : 'pri cta')}${btn('menu', 'Choose level')}${btn('quit', 'Quit to Games')}`);
    };
    setTimeout(async () => {
      try {
        if (X.store.mode === 'server' && !X.S.user?.wallet) note = 'Connect your wallet to record scores.';
        else {
          const r = await X.store.submitRun({ game: id, mode, level: opts.level, key: opts.key, log });
          earned = r.points; note = r.points ? 'Score verified by replay.' : r.won ? r.capped ? 'Daily point limit reached. Score saved.' : 'Score saved. Points are paid once per level.' : 'Score saved. No points for a loss.';
          Object.assign(X.S, await X.store.state());
        }
      } catch (e) { note = e.message; }
      show();
    }, 650);
  }
  // Every move goes through here so that it is recorded for the score check.
  const api = {
    act(a) { if (!run || run.state !== 'play' || run.s.done) return false; const t = run.s.t, G_ = G.GAMES[run.id]; if (!G_.act(run.s, a)) return false; run.log.push(G_.real ? [t, ...a] : a); drain(); if (run.s.done) finish(); return true; },
    sfx,
    burst(x, y, col, n) { for (let i = 0; i < n && run.parts.length < 260; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 4; run.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, a: 1, col, r: 1.5 + Math.random() * 2.5 }); } },
    float(msg, x, y, col) { run.floats.push({ msg, x, y, col, a: 1 }); },
    shake(n) { if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) run.shake = Math.max(run.shake, n); },
  };
  const drain = () => { const ev = run.s.ev.splice(0); for (const e of ev) run.view.events(run.s, e, api, run.vs); };
  function resize() {
    if (!run) return;
    const box = $('.arc-stage').getBoundingClientRect(), k = Math.min(box.width / 360, box.height / 600), d = Math.min(2, window.devicePixelRatio || 1);
    run.cv.style.width = 360 * k + 'px'; run.cv.style.height = 600 * k + 'px'; run.cv.width = Math.round(360 * k * d); run.cv.height = Math.round(600 * k * d); run.scale = k * d;
  }
  const local = (e) => { const r = run.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 360, (e.clientY - r.top) / r.height * 600]; };
  function frame(now) {
    if (!run) return;
    const { s, view, vs, g } = run, def = G.GAMES[run.id];
    const dt = Math.min(.2, (now - run.last) / 1000); run.last = now;
    if (run.state === 'play' && def.real) {
      run.acc += dt;
      while (run.acc >= 1 / G.TICK && !s.done) { view.steer?.(s, vs, api); if (!s.choice) def.step(s); drain(); run.acc -= 1 / G.TICK; }
      if (s.done && run.state === 'play') finish();
    }
    g.setTransform(run.scale, 0, 0, run.scale, 0, 0);
    if (run.shake > .5) { g.translate((Math.random() - .5) * run.shake, (Math.random() - .5) * run.shake); run.shake *= .86; }
    if (run.state === 'menu' || run.state === 'loading') view.cover(g, now); else view.draw(g, s, vs, now);
    run.parts = run.parts.filter((p) => (p.a -= .028) > 0);
    for (const p of run.parts) { p.x += p.vx; p.y += p.vy; p.vy += .12; g.globalAlpha = p.a; V.disc(g, p.x, p.y, p.r, p.col); }
    run.floats = run.floats.filter((f) => (f.a -= .016) > 0);
    for (const f of run.floats) { g.globalAlpha = Math.min(1, f.a * 2); g.font = '800 18px Sora,system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = f.col; g.fillText(f.msg, f.x, f.y - (1 - f.a) * 40); }
    g.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  function onKey(e) {
    if (!run || e.ctrlKey || e.metaKey) return;
    const down = e.type === 'keydown';
    if (down && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); if (run.state === 'play') pause(); else if (run.state === 'pause') resume(); return; }
    if (down && e.code === 'KeyR' && (run.state === 'play' || run.state === 'over' || run.state === 'pause')) { start(); return; }
    if (!down && !G.GAMES[run.id].real) return; // turn-based games act on key press only
    if (run.state === 'play' && run.view.key(e.code, run.s, run.vs, api, down)) e.preventDefault();
  }
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  addEventListener('resize', resize);
  addEventListener('popstate', () => close());
  addEventListener('hashchange', () => close(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden && run?.state === 'play') pause(); });

  actions.playGame = (id) => { open(id); return 'keep'; };
});
