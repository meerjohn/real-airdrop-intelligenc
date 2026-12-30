// Deterministic rules for Neon Velocity and Chain Defense. No I/O and no engine-dependent maths,
// so the server can replay a recorded game and compute the same score.
(function (root) {
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const week = (now) => { const d = new Date(now); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); return d.getUTCFullYear() + '-W' + String(Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0'); };
  const LEVELS = { racing: 5, defense: 3 };
  const DAILY_POINTS = 20; // paid once per game per day, for a verified win
  // mode: level | daily | weekly. Daily and weekly give every player the same layout.
  function setup(game, mode, level, now) {
    if (mode === 'daily') { const key = new Date(now).toISOString().slice(0, 10); return { mode, key, level: 1 + (hash(game + key) % LEVELS[game]), seed: hash(game + 'd' + key) }; }
    if (mode === 'weekly') { const key = week(now); return { mode, key, level: LEVELS[game], seed: hash(game + 'w' + key) }; }
    const L = Math.max(1, Math.min(LEVELS[game], level | 0));
    return { mode: 'level', key: 'L' + L, level: L, seed: hash(game + 'L' + L) };
  }
  // ---------- racing ----------
  const DT = 1 / 30, SEG = 100, TOP = 900, LANES = [-0.66, 0, 0.66];
  function raceNew({ level, seed }) {
    const r = rng(seed), n = 250 + level * 60, curve = [], hill = [];
    while (curve.length < n + 120) {
      const len = 20 + Math.floor(r() * 30), c = curve.length < 30 || r() < 0.35 ? 0 : (r() < 0.5 ? -1 : 1) * (0.25 + r() * (0.35 + level * 0.1)), h = r() < 0.5 ? 0 : (r() - 0.5) * 34;
      for (let i = 0; i < len; i++) { curve.push(c); hill.push(h); }
    }
    const cars = [], gems = [], length = n * SEG;
    for (let z = 1800; z < length - 600; z += 1350 - level * 130 + Math.floor(r() * 500)) cars.push({ z, lane: Math.floor(r() * 3), v: 260 + Math.floor(r() * 200), hue: Math.floor(r() * 4) });
    for (let z = 900; z < length - 500; z += 900 + Math.floor(r() * 900)) { const x = LANES[Math.floor(r() * 3)]; for (let k = 0; k < 4; k++) gems.push({ z: z + k * 130, x, got: false }); }
    return { kind: 'racing', level, length, curve, hill, cars, gems, t: 0, z: 0, x: 0, v: 0, boost: 0.5, boosting: false, time: Math.ceil((length / TOP) * (1.18 - level * 0.02)) + 4, coins: 0, crashes: 0, safe: 0, done: false, won: false };
  }
  // input: { steer: -1 | 0 | 1, boost: boolean }
  function raceStep(s, input) {
    if (s.done) return;
    const c = s.curve[Math.floor(s.z / SEG)] || 0;
    s.boosting = !!input.boost && s.boost > 0.02;
    if (s.boosting) s.boost = Math.max(0, s.boost - DT * 0.33);
    let cap = s.boosting ? TOP * 1.35 : TOP;
    if (s.x > 1.05 || s.x < -1.05) cap = TOP * 0.45;
    s.v += (cap - s.v) * (s.v < cap ? 0.03 : 0.1);
    const f = s.v / TOP;
    s.x = Math.max(-1.7, Math.min(1.7, s.x + (input.steer | 0) * DT * 2.3 * Math.min(1, f + 0.25) - c * f * f * DT * 1.15));
    s.z += s.v * DT;
    if (s.safe > 0) s.safe--;
    for (const car of s.cars) {
      car.z += car.v * DT;
      const dz = car.z - s.z, dx = LANES[car.lane] - s.x;
      if (!s.safe && dz < 90 && dz > -40 && dx < 0.4 && dx > -0.4) { s.v *= 0.3; s.crashes++; s.safe = 36; s.x += dx > 0 ? -0.2 : 0.2; }
    }
    for (const g of s.gems) { if (g.got) continue; const dz = g.z - s.z, dx = g.x - s.x; if (dz < 70 && dz > -50 && dx < 0.32 && dx > -0.32) { g.got = true; s.coins++; s.boost = Math.min(1, s.boost + 0.07); } }
    s.t++; s.time -= DT;
    if (s.z >= s.length) { s.done = true; s.won = true; } else if (s.time <= 0) { s.time = 0; s.done = true; }
  }
  const raceScore = (s) => Math.max(0, s.coins * 50 + Math.floor(Math.min(s.z, s.length) / 10) + (s.won ? Math.floor(s.time * 100) : 0) - s.crashes * 100);
  // ---------- tower defence ----------
  const W = 8, H = 11, WAVES = 10;
  const MAPS = [
    [[1, -1], [1, 2], [6, 2], [6, 5], [2, 5], [2, 8], [5, 8], [5, 11]],
    [[-1, 1], [5, 1], [5, 4], [1, 4], [1, 7], [6, 7], [6, 9], [3, 9], [3, 11]],
    [[6, -1], [6, 3], [3, 3], [3, 1], [1, 1], [1, 6], [6, 6], [6, 11]],
  ];
  const TOWERS = { pulse: { name: 'Pulse', cost: 50, dmg: 9, range: 2.1, cd: 11 }, cannon: { name: 'Cannon', cost: 90, dmg: 24, range: 2.0, cd: 34, splash: 1.0 }, frost: { name: 'Frost', cost: 70, dmg: 4, range: 1.9, cd: 22, slow: 45 } };
  const FOES = { drone: { hp: 34, sp: 0.045, pay: 6 }, runner: { hp: 24, sp: 0.075, pay: 6 }, tank: { hp: 120, sp: 0.028, pay: 14 }, boss: { hp: 520, sp: 0.022, pay: 60 } };
  function route(level) {
    const pts = MAPS[level - 1], cells = [];
    for (let i = 0; i < pts.length - 1; i++) {
      let [x, y] = pts[i]; const [tx, ty] = pts[i + 1];
      while (x !== tx || y !== ty) { cells.push([x, y]); x += Math.sign(tx - x); y += Math.sign(ty - y); }
    }
    cells.push(pts[pts.length - 1]);
    return cells;
  }
  function tdNew({ level, seed }) {
    const path = route(level);
    return { kind: 'defense', level, seed, path, blocked: new Set(path.map(([x, y]) => x + ',' + y)), towers: [], foes: [], queue: [], shots: [], booms: [], t: 0, wave: 0, active: false, energy: 170, lives: 15, kills: 0, cleared: 0, done: false, won: false };
  }
  const at = (s, x, y) => s.towers.find((w) => w.x === x && w.y === y);
  const upCost = (w) => Math.round(TOWERS[w.type].cost * 0.8 * w.lv);
  function tdAct(s, a) {
    if (s.done) return false;
    const [kind, x, y, type] = a;
    if (kind === 'w') {
      if (s.active || s.wave >= WAVES) return false;
      s.wave++; s.active = true;
      const r = rng(s.seed + s.wave * 7919), n = 7 + s.wave;
      s.queue = [];
      for (let i = 0; i < n; i++) { const p = r(); s.queue.push(s.wave > 3 && p < 0.22 ? 'tank' : s.wave > 1 && p < 0.5 ? 'runner' : 'drone'); }
      if (s.wave % 5 === 0) s.queue.push('boss');
      return true;
    }
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= W || y >= H) return false;
    const w = at(s, x, y);
    if (kind === 'b') { const T = Object.prototype.hasOwnProperty.call(TOWERS, type) ? TOWERS[type] : null; if (!T || w || s.blocked.has(x + ',' + y) || s.energy < T.cost) return false; s.energy -= T.cost; s.towers.push({ x, y, type, lv: 1, wait: 0, spent: T.cost, aim: null }); return true; }
    if (kind === 'u') { if (!w || w.lv >= 3 || s.energy < upCost(w)) return false; const c = upCost(w); s.energy -= c; w.spent += c; w.lv++; return true; }
    if (kind === 's') { if (!w) return false; s.energy += Math.floor(w.spent * 0.6); s.towers.splice(s.towers.indexOf(w), 1); return true; }
    return false;
  }
  const pos = (s, f) => { const i = Math.min(s.path.length - 1, Math.floor(f.d)), j = Math.min(s.path.length - 1, i + 1), k = f.d - i; return [s.path[i][0] + (s.path[j][0] - s.path[i][0]) * k, s.path[i][1] + (s.path[j][1] - s.path[i][1]) * k]; };
  function tdStep(s) {
    if (s.done || !s.active) return;
    s.t++;
    if (s.queue.length && s.t % 16 === 0) { const type = s.queue.shift(); let hp = FOES[type].hp * (1 + (s.level - 1) * 0.12); for (let i = 1; i < s.wave; i++) hp *= 1.27; s.foes.push({ type, hp, max: hp, d: 0, slow: 0 }); }
    for (const f of s.foes) { f.d += FOES[f.type].sp * (f.slow > 0 ? 0.55 : 1); if (f.slow > 0) f.slow--; }
    s.shots = s.shots.filter((q) => ++q.age < 6); s.booms = s.booms.filter((b) => ++b.age < 12);
    for (const w of s.towers) {
      if (w.wait > 0) { w.wait--; continue; }
      const T = TOWERS[w.type], range = T.range + (w.lv - 1) * 0.25;
      let target = null, tp = null;
      for (const f of s.foes) { if (f.hp <= 0 || (target && f.d <= target.d)) continue; const p = pos(s, f), dx = p[0] - w.x, dy = p[1] - w.y; if (dx * dx + dy * dy <= range * range) { target = f; tp = p; } }
      if (!target) continue;
      const dmg = T.dmg * (w.lv === 1 ? 1 : w.lv === 2 ? 1.7 : 2.8);
      w.wait = T.cd; w.aim = tp; s.shots.push({ x: w.x, y: w.y, tx: tp[0], ty: tp[1], type: w.type, age: 0 });
      if (T.splash) { for (const f of s.foes) { const p = pos(s, f), dx = p[0] - tp[0], dy = p[1] - tp[1]; if (dx * dx + dy * dy <= T.splash * T.splash) f.hp -= dmg; } s.booms.push({ x: tp[0], y: tp[1], age: 0 }); }
      else { target.hp -= dmg; if (T.slow) target.slow = T.slow; }
    }
    s.foes = s.foes.filter((f) => {
      if (f.hp <= 0) { s.kills++; s.energy += FOES[f.type].pay; const p = pos(s, f); s.booms.push({ x: p[0], y: p[1], age: 0 }); return false; }
      if (f.d >= s.path.length - 1) { s.lives -= f.type === 'boss' ? 5 : 1; return false; }
      return true;
    });
    if (s.lives <= 0) { s.lives = 0; s.done = true; s.active = false; }
    else if (!s.queue.length && !s.foes.length) { s.active = false; s.cleared++; s.shots = []; s.energy += 25 + s.wave * 2; if (s.wave >= WAVES) { s.done = true; s.won = true; } }
  }
  const tdScore = (s) => s.kills * 10 + s.cleared * 100 + (s.won ? s.lives * 100 : 0);
  // ---------- replay ----------
  const bad = (m) => { throw Object.assign(new Error(m), { code: 'BAD_RUN' }); };
  // Racing log: [tick, steer, boost] each time the controls change. Defence log: [tick, action...].
  function replay(game, opts, log) {
    if (!Array.isArray(log) || log.length > 6000 || log.some((e) => !Array.isArray(e) || !Number.isInteger(e[0]))) bad('Unreadable game record.');
    let i = 0, last = 0;
    for (const e of log) { if (e[0] < last) bad('Game record is out of order.'); last = e[0]; }
    if (game === 'racing') {
      const s = raceNew(opts), input = { steer: 0, boost: false };
      while (!s.done) { while (i < log.length && log[i][0] <= s.t) { input.steer = Math.sign(log[i][1]) || 0; input.boost = !!log[i][2]; i++; } raceStep(s, input); }
      return { s, score: raceScore(s), won: s.won };
    }
    if (game === 'defense') {
      const s = tdNew(opts);
      for (let guard = 0; guard < 200000 && !s.done; guard++) {
        while (i < log.length && log[i][0] === s.t) { if (!tdAct(s, log[i].slice(1))) bad('Game record contains a move that is not allowed.'); i++; }
        if (!s.active) break;
        tdStep(s);
      }
      return { s, score: tdScore(s), won: s.won };
    }
    return bad('Unknown game.');
  }
  const X = { rng, hash, week, setup, LEVELS, DAILY_POINTS, DT, SEG, TOP, LANES, raceNew, raceStep, raceScore, W, H, WAVES, TOWERS, FOES, tdNew, tdAct, tdStep, tdScore, upCost, pos, replay };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else root.AirdropArcade = X;
})(typeof window !== 'undefined' ? window : globalThis);
