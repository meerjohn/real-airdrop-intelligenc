// Rules for the five games. The browser plays them and the server replays the recorded moves with this same file,
// so scores are never taken on trust. No trigonometry here: every device must compute identical results.
(function (root) {
  const TICK = 30, LEVELS = { forge: 10, merge: 10, sort: 10, rush: 10, survivor: 10 };
  const REWARD = [5, 5, 5, 10, 10, 10, 15, 15, 20, 20], DAILY_POINTS = 10, DAILY_CAP = 40;
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
  const rnd = (s) => { s.r = (s.r + 0x6D2B79F5) >>> 0; let t = s.r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (s, n) => Math.floor(rnd(s) * n);
  function setup(game, mode, level, now) {
    const day = new Date(now).toISOString().slice(0, 10);
    const lv = mode === 'daily' ? 3 + (hash(game + day) % 5) : Math.min(LEVELS[game], Math.max(1, Math.floor(level) || 1));
    const key = mode === 'daily' ? day : 'L' + lv;
    return { game, mode, level: lv, key, seed: hash(game + ':' + key) };
  }
  const base = (o) => ({ r: o.seed, level: o.level, t: 0, score: 0, stars: 0, done: false, won: false, ev: [] });
  const emit = (s, k, extra) => { if (s.ev.length < 60) s.ev.push({ k, ...extra }); };
  function end(s, won, score, stars) { s.done = true; s.won = won; s.score = Math.max(0, Math.min(1000, Math.round(score))); s.stars = won ? stars : 0; emit(s, won ? 'win' : 'lose'); }

  // ---------- Block Forge: fit shapes on an 8x8 grid and clear lines ----------
  const SHAPES = ['1', '11', '1/1', '111', '1/1/1', '11/10', '11/01', '10/11', '01/11', '11/11', '1111', '1/1/1/1', '111/010', '010/111', '110/011', '011/110', '100/111', '001/111', '11111', '111/111', '100/100/111', '111/111/111']
    .map((p) => { const rows = p.split('/'), cells = []; rows.forEach((row, y) => [...row].forEach((c, x) => c === '1' && cells.push([x, y]))); return { cells, w: rows[0].length, h: rows.length }; });
  const fits = (s, sh, x, y) => x >= 0 && y >= 0 && x + sh.w <= 8 && y + sh.h <= 8 && sh.cells.every(([a, b]) => !s.grid[(y + b) * 8 + x + a]);
  const anywhere = (s, sh) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (fits(s, sh, x, y)) return true; return false; };
  function deal(s) {
    const max = s.level < 4 ? 12 : s.level < 8 ? 18 : SHAPES.length;
    s.tray = [0, 1, 2].map(() => ({ shape: int(s, max), color: 1 + int(s, 6) }));
    // Keep a fair chance: the first piece of each hand always fits somewhere if anything can.
    for (let i = 0; i < 40 && !anywhere(s, SHAPES[s.tray[0].shape]); i++) s.tray[0].shape = int(s, max);
  }
  const forge = {
    new(o) {
      const s = { ...base(o), grid: Array(64).fill(0), lines: 0, goal: 3 + o.level, placed: 0, combo: 0, tray: [] };
      for (let i = 0; i < Math.min(7, o.level - 1); i++) { const c = int(s, 64); if (s.grid.slice(c - (c % 8), c - (c % 8) + 8).filter(Boolean).length < 4) s.grid[c] = 7; }
      deal(s); return s;
    },
    act(s, [k, slot, x, y]) {
      const p = s.tray[slot];
      if (k !== 'p' || !p || !Number.isInteger(x) || !Number.isInteger(y) || !fits(s, SHAPES[p.shape], x, y)) return false;
      for (const [a, b] of SHAPES[p.shape].cells) s.grid[(y + b) * 8 + x + a] = p.color;
      s.tray[slot] = null; s.placed++; s.score += SHAPES[p.shape].cells.length; emit(s, 'place', { x, y });
      const rows = [], cols = [];
      for (let i = 0; i < 8; i++) { if ([0, 1, 2, 3, 4, 5, 6, 7].every((j) => s.grid[i * 8 + j])) rows.push(i); if ([0, 1, 2, 3, 4, 5, 6, 7].every((j) => s.grid[j * 8 + i])) cols.push(i); }
      const n = rows.length + cols.length;
      if (n) {
        const gone = new Set();
        rows.forEach((r) => { for (let j = 0; j < 8; j++) gone.add(r * 8 + j); }); cols.forEach((c) => { for (let j = 0; j < 8; j++) gone.add(j * 8 + c); });
        gone.forEach((c) => { emit(s, 'clear', { x: c % 8, y: Math.floor(c / 8), c: s.grid[c] }); s.grid[c] = 0; });
        s.combo++; s.lines += n; s.score += n * 20 + (s.combo - 1) * 10; emit(s, 'combo', { n, combo: s.combo });
      } else s.combo = 0;
      if (s.tray.every((q) => !q)) deal(s);
      if (s.lines >= s.goal) end(s, true, s.score + 200, s.placed <= s.goal * 2.6 ? 3 : s.placed <= s.goal * 3.4 ? 2 : 1);
      else if (!s.tray.some((q) => q && anywhere(s, SHAPES[q.shape]))) end(s, false, s.score, 0);
      return true;
    },
  };

  // ---------- Core Merge: merge-two items and fill orders ----------
  const MW = 6, MH = 7, GEN = 38;
  const same = (a, b) => a && b && a.c === b.c && a.n === b.n && a.n < 5;
  function mergeStuck(s) {
    if (s.board.some((it, i) => it && s.orders.slice(0, 3).some((o) => o.c === it.c && o.n === it.n) && i >= 0)) return false;
    const free = s.board.some((it, i) => !it && i !== GEN);
    if (s.energy > 0 && free) return false;
    const seen = new Set();
    for (const it of s.board) if (it && it.n < 5) { const k = it.c + ':' + it.n; if (seen.has(k)) return false; seen.add(k); }
    return true;
  }
  const merge = {
    new(o) {
      const chains = o.level < 3 ? 2 : 3, count = 3 + Math.floor(o.level / 2);
      const s = { ...base(o), board: Array(MW * MH).fill(null), chains, orders: [], filled: 0, total: count, energy: 0 };
      let cost = 0;
      for (let i = 0; i < count; i++) {
        const top = Math.min(5, 2 + Math.floor((o.level + i) / 3)), n = Math.max(2, top - int(s, 2)), c = i < chains ? i : int(s, chains);
        s.orders.push({ c, n }); cost += 1 << (n - 1);
      }
      s.energy = s.start = Math.ceil(cost * 1.5) + 6 + chains * 3;
      return s;
    },
    act(s, [k, a, b]) {
      const at = (i) => Number.isInteger(i) && i >= 0 && i < MW * MH && i !== GEN;
      if (k === 'g') {
        const free = s.board.map((it, i) => (!it && i !== GEN ? i : -1)).filter((i) => i >= 0);
        if (!free.length || s.energy <= 0) return false;
        const d = (i) => Math.abs((i % MW) - (GEN % MW)) + Math.abs(Math.floor(i / MW) - Math.floor(GEN / MW));
        free.sort((p, q) => d(p) - d(q) || p - q);
        // Favour the chains the open orders still need.
        const need = s.orders.slice(0, 3), c = rnd(s) < 0.75 && need.length ? need[int(s, need.length)].c : int(s, s.chains);
        s.board[free[0]] = { c, n: 1 }; s.energy--; emit(s, 'spawn', { i: free[0] });
      } else if (k === 'm') {
        if (!at(a) || !at(b) || a === b || !s.board[a]) return false;
        const x = s.board[a], y = s.board[b];
        if (same(x, y)) { s.board[b] = { c: x.c, n: x.n + 1 }; s.board[a] = null; s.score += 4 * x.n; emit(s, 'merge', { i: b, n: x.n + 1 }); }
        else { s.board[b] = x; s.board[a] = y; emit(s, 'move', { i: b }); }
      } else if (k === 'd') {
        const it = at(a) && s.board[a], j = it ? s.orders.slice(0, 3).findIndex((o) => o.c === it.c && o.n === it.n) : -1;
        if (j < 0) return false;
        s.orders.splice(j, 1); s.board[a] = null; s.filled++; s.score += 40 * it.n; emit(s, 'order', { i: a });
      } else if (k === 'x') {
        if (!at(a) || !s.board[a]) return false;
        s.board[a] = null; emit(s, 'bin', { i: a });
      } else return false;
      s.t++;
      if (!s.orders.length) end(s, true, s.score + s.energy * 5 + 200, s.energy >= s.start * 0.22 ? 3 : s.energy >= s.start * 0.08 ? 2 : 1);
      else if (mergeStuck(s)) end(s, false, s.score, 0);
      return true;
    },
  };

  // ---------- Energy Sort: pour orbs until every tube holds one colour ----------
  const solved = (tubes) => tubes.every((t) => !t.length || (t.length === 4 && t.every((c) => c === t[0])));
  function canPour(tubes, a, b) {
    const x = tubes[a], y = tubes[b];
    return !!x && !!y && a !== b && x.length > 0 && y.length < 4 && (!y.length || y[y.length - 1] === x[x.length - 1]);
  }
  function pour(tubes, a, b) { const c = tubes[a][tubes[a].length - 1]; let n = 0; while (tubes[b].length < 4 && tubes[a][tubes[a].length - 1] === c) { tubes[b].push(tubes[a].pop()); n++; } return n; }
  function solve(start, limit = 6000) {
    const seen = new Set(), path = [];
    let left = limit;
    const go = (tubes) => {
      if (solved(tubes)) return true;
      const key = tubes.map((t) => t.join('')).sort().join('|');
      if (seen.has(key) || --left < 0) return false;
      seen.add(key);
      const moves = [];
      for (let a = 0; a < tubes.length; a++) for (let b = 0; b < tubes.length; b++) {
        if (!canPour(tubes, a, b)) continue;
        const uniform = tubes[a].every((c) => c === tubes[a][0]);
        if (uniform && !tubes[b].length) continue;
        moves.push([tubes[b].length ? tubes[b].length + 1 : 0, a, b]);
      }
      moves.sort((p, q) => q[0] - p[0]);
      for (const [, a, b] of moves) { const next = tubes.map((t) => t.slice()); pour(next, a, b); path.push([a, b]); if (go(next)) return true; path.pop(); }
      return false;
    };
    return go(start.map((t) => t.slice())) ? path : null;
  }
  const sort = {
    new(o) {
      const s = { ...base(o), moves: 0, undos: 3, extra: 1, history: [] };
      const colors = [3, 3, 4, 5, 5, 6, 6, 7, 7, 8][o.level - 1];
      let tubes, path;
      do {
        const orbs = []; for (let c = 0; c < colors; c++) orbs.push(c, c, c, c);
        for (let i = orbs.length - 1; i > 0; i--) { const j = int(s, i + 1); [orbs[i], orbs[j]] = [orbs[j], orbs[i]]; }
        tubes = []; for (let c = 0; c < colors; c++) tubes.push(orbs.slice(c * 4, c * 4 + 4));
        tubes.push([], []);
        path = solved(tubes) ? null : solve(tubes);
      } while (!path);
      s.tubes = tubes; s.par = path.length; s.limit = Math.ceil(path.length * 1.35) + 6;
      return s;
    },
    act(s, [k, a, b]) {
      if (k === 's') {
        if (!canPour(s.tubes, a, b)) return false;
        s.history.push(s.tubes.map((t) => t.slice()));
        const n = pour(s.tubes, a, b); s.moves++; emit(s, 'pour', { a, b, n });
        if (s.tubes[b].length === 4 && s.tubes[b].every((c) => c === s.tubes[b][0])) emit(s, 'full', { b, c: s.tubes[b][0] });
      } else if (k === 'z') {
        if (!s.undos || !s.history.length) return false;
        s.tubes = s.history.pop(); s.undos--; s.moves++; emit(s, 'undo');
      } else if (k === 'a') {
        if (!s.extra) return false;
        s.extra = 0; s.tubes.push([]); s.history.forEach((h) => h.push([])); emit(s, 'tube');
      } else return false;
      s.t++;
      if (solved(s.tubes)) end(s, true, 500 + (s.limit - s.moves) * 20 + s.undos * 30 + s.extra * 80, s.extra && s.moves <= s.par + 4 ? 3 : s.moves <= s.par + 10 ? 2 : 1);
      else if (s.moves >= s.limit || (!s.extra && !(s.undos && s.history.length) && !s.tubes.some((_, i) => s.tubes.some((__, j) => canPour(s.tubes, i, j))))) end(s, false, s.filledScore || 0, 0);
      return true;
    },
  };

  // ---------- Neon Rush: three-lane racer ----------
  const rush = {
    real: true, max: TICK * 150,
    new(o) {
      const s = { ...base(o), d: 0, length: 450 + o.level * 70, speed: 19 + o.level * 1.3, lane: 1, air: 0, lives: 3, safe: 0, coins: 0, shield: false, magnet: 0, things: [] };
      let free = 1;
      for (let d = 45; d < s.length - 20; d += Math.max(13, 23 - o.level) + int(s, 7)) {
        free = Math.max(0, Math.min(2, free + int(s, 3) - 1));
        const kind = () => (rnd(s) < 0.28 + o.level * 0.012 ? 'bar' : 'wall');
        const others = [0, 1, 2].filter((l) => l !== free), one = others[int(s, 2)];
        s.things.push({ d, lane: one, k: kind() });
        if (rnd(s) < 0.22 + o.level * 0.05) s.things.push({ d, lane: others.find((l) => l !== one), k: kind() });
        for (let i = 0; i < 3; i++) s.things.push({ d: d + 4 + i * 2.6, lane: free, k: 'coin' });
        if (rnd(s) < 0.07) s.things.push({ d: d + 12, lane: int(s, 3), k: rnd(s) < 0.5 ? 'shield' : 'magnet' });
      }
      s.things.sort((a, b) => a.d - b.d); s.next = 0;
      return s;
    },
    act(s, [k]) {
      if (k === 'l' && s.lane > 0) { s.lane--; emit(s, 'turn'); }
      else if (k === 'r' && s.lane < 2) { s.lane++; emit(s, 'turn'); }
      else if (k === 'j' && !s.air) { s.air = 18; emit(s, 'jump'); }
      else return false;
      return true;
    },
    step(s) {
      s.t++; if (s.air) s.air--; if (s.safe) s.safe--; if (s.magnet) s.magnet--;
      s.d += (s.speed + Math.min(8, s.d / 90)) / TICK;
      while (s.next < s.things.length && s.things[s.next].d <= s.d) {
        const o = s.things[s.next++];
        if (o.k === 'coin') { if (o.lane === s.lane || s.magnet) { o.got = true; s.coins++; emit(s, 'coin', { lane: o.lane }); } }
        else if (o.lane !== s.lane) continue;
        else if (o.k === 'shield') { o.got = true; s.shield = true; emit(s, 'power'); }
        else if (o.k === 'magnet') { o.got = true; s.magnet = TICK * 6; emit(s, 'power'); }
        else if ((o.k === 'wall' || !s.air) && !s.safe) {
          if (s.shield) { s.shield = false; o.got = true; emit(s, 'block'); } else { s.lives--; emit(s, 'hit'); }
          s.safe = TICK;
        }
      }
      s.score = Math.min(1000, s.coins * 4 + Math.floor(s.d / 4));
      if (s.lives <= 0) end(s, false, s.score, 0);
      else if (s.d >= s.length) end(s, true, s.score + s.lives * 100, s.lives);
    },
  };

  // ---------- Nova Survivor: stay alive, level up, auto-fire ----------
  const AW = 360, AH = 560;
  const DIRS = [[1, 0], [0.92388, 0.382683], [0.707107, 0.707107], [0.382683, 0.92388], [0, 1], [-0.382683, 0.92388], [-0.707107, 0.707107], [-0.92388, 0.382683], [-1, 0], [-0.92388, -0.382683], [-0.707107, -0.707107], [-0.382683, -0.92388], [0, -1], [0.382683, -0.92388], [0.707107, -0.707107], [0.92388, -0.382683]];
  const UPGRADES = { rate: ['Rapid Fire', 'Shoot faster'], power: ['Heavy Rounds', '+1 damage'], multi: ['Split Shot', 'One more bolt'], speed: ['Thrusters', 'Move faster'], magnet: ['Collector', 'Pull energy from farther'], heal: ['Repair', 'Restore 2 hearts'], nova: ['Nova Pulse', 'Shockwave around you'], pierce: ['Piercing', 'Bolts pass through one more'] };
  const FOES = { bug: { hp: 2, sp: 46, r: 11, xp: 1 }, dart: { hp: 1, sp: 82, r: 8, xp: 1 }, brute: { hp: 9, sp: 30, r: 17, xp: 3 }, boss: { hp: 90, sp: 34, r: 30, xp: 12 } };
  const survivor = {
    real: true, max: TICK * 120,
    new(o) { return { ...base(o), x: AW / 2, y: AH / 2, dir: -1, hp: 5, safe: 0, duration: (36 + o.level * 3) * TICK, cd: 0, rate: 15, power: 1, multi: 1, speed: 128, magnet: 45, nova: 0, pierce: 0, xp: 0, lv: 1, need: 5, kills: 0, foes: [], bolts: [], gems: [], choice: null, id: 0, bossDone: false }; },
    act(s, [k, v]) {
      if (k === 'd') { if (s.choice || !Number.isInteger(v) || v < -1 || v > 15 || v === s.dir) return false; s.dir = v; return true; }
      if (k !== 'u' || !s.choice || !s.choice[v]) return false;
      const u = s.choice[v];
      if (u === 'rate') s.rate = Math.max(5, s.rate - 3); else if (u === 'power') s.power++; else if (u === 'multi') s.multi = Math.min(5, s.multi + 1);
      else if (u === 'speed') s.speed += 18; else if (u === 'magnet') s.magnet += 40; else if (u === 'heal') s.hp = Math.min(5, s.hp + 2);
      else if (u === 'nova') s.nova++; else s.pierce++;
      s.choice = null; emit(s, 'upgrade'); return true;
    },
    step(s) {
      if (s.choice) return;
      s.t++; if (s.safe) s.safe--;
      if (s.dir >= 0) { s.x = Math.max(14, Math.min(AW - 14, s.x + DIRS[s.dir][0] * s.speed / TICK)); s.y = Math.max(14, Math.min(AH - 14, s.y + DIRS[s.dir][1] * s.speed / TICK)); }
      const spawn = (type) => {
        const side = int(s, 4), u = rnd(s), f = FOES[type];
        s.foes.push({ id: ++s.id, type, x: side < 2 ? u * AW : side === 2 ? -20 : AW + 20, y: side >= 2 ? u * AH : side === 0 ? -20 : AH + 20, hp: type === 'boss' ? f.hp + s.level * 3 : f.hp + Math.floor(s.level / 6), flash: 0 });
      };
      const prog = s.t / s.duration, gap = Math.max(14, Math.round(32 - s.level * 0.6 - prog * 7));
      if (s.t % gap === 0 && s.foes.length < 80) { const q = rnd(s); spawn(q < 0.08 + s.level * 0.008 && prog > 0.2 ? 'brute' : q < 0.3 && s.level > 1 ? 'dart' : 'bug'); }
      if (!s.bossDone && s.level >= 3 && prog > 0.6) { s.bossDone = true; spawn('boss'); emit(s, 'boss'); }
      let best = null, bd = 1e9;
      for (const f of s.foes) {
        const dx = s.x - f.x, dy = s.y - f.y, d = Math.sqrt(dx * dx + dy * dy) || 1, t = FOES[f.type];
        f.x += dx / d * (t.sp + Math.min(6, s.level)) / TICK; f.y += dy / d * (t.sp + Math.min(6, s.level)) / TICK; if (f.flash) f.flash--;
        if (d < bd && f.x > 0 && f.x < AW && f.y > 0 && f.y < AH) { bd = d; best = f; }
        if (d < t.r + 11 && !s.safe) { s.hp--; s.safe = TICK; emit(s, 'hit'); }
      }
      if (s.cd) s.cd--;
      if (best && !s.cd) {
        s.cd = s.rate; const dx = best.x - s.x, dy = best.y - s.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
        for (let i = 0; i < s.multi; i++) { const off = (i - (s.multi - 1) / 2) * 0.18, vx = ux - uy * off, vy = uy + ux * off, m = Math.sqrt(vx * vx + vy * vy); s.bolts.push({ x: s.x, y: s.y, vx: vx / m * 380 / TICK, vy: vy / m * 380 / TICK, left: s.pierce + 1, hit: [] }); }
        emit(s, 'shot');
      }
      for (const b of s.bolts) {
        b.x += b.vx; b.y += b.vy;
        for (const f of s.foes) {
          if (b.left <= 0 || f.hp <= 0 || b.hit.includes(f.id)) continue;
          const dx = f.x - b.x, dy = f.y - b.y, r = FOES[f.type].r + 4;
          if (dx * dx + dy * dy < r * r) { f.hp -= s.power; f.flash = 3; b.left--; b.hit.push(f.id); }
        }
      }
      s.bolts = s.bolts.filter((b) => b.left > 0 && b.x > -10 && b.x < AW + 10 && b.y > -10 && b.y < AH + 10);
      if (s.nova && s.t % (TICK * 4) === 0) { const r = 60 + s.nova * 18; emit(s, 'nova', { r }); for (const f of s.foes) { const dx = f.x - s.x, dy = f.y - s.y; if (dx * dx + dy * dy < r * r) { f.hp -= 1 + s.nova; f.flash = 3; } } }
      s.foes = s.foes.filter((f) => { if (f.hp > 0) return true; s.kills++; s.gems.push({ x: f.x, y: f.y, v: FOES[f.type].xp }); emit(s, 'kill', { x: f.x, y: f.y, type: f.type }); return false; });
      s.gems = s.gems.filter((g) => {
        const dx = s.x - g.x, dy = s.y - g.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d < 16) { s.xp += g.v; emit(s, 'gem'); return false; }
        if (d < s.magnet) { g.x += dx / d * 260 / TICK; g.y += dy / d * 260 / TICK; }
        return true;
      }).slice(-120);
      s.score = Math.min(1000, s.kills * 4 + Math.floor(s.t / TICK) * 2);
      if (s.hp <= 0) return end(s, false, s.score, 0);
      if (s.t >= s.duration) return end(s, true, s.score + s.hp * 60, s.hp >= 4 ? 3 : s.hp >= 2 ? 2 : 1);
      if (s.xp >= s.need) {
        s.xp -= s.need; s.lv++; s.need += 4;
        const pool = Object.keys(UPGRADES).filter((u) => !(u === 'heal' && s.hp >= 5) && !(u === 'multi' && s.multi >= 5) && !(u === 'rate' && s.rate <= 5));
        s.choice = []; while (s.choice.length < 3) s.choice.push(pool.splice(int(s, pool.length), 1)[0]);
        emit(s, 'levelup');
      }
    },
  };

  const GAMES = { forge, merge, sort, rush, survivor };
  function replay(game, opts, log) {
    const G = GAMES[game], bad = () => { throw new Error('That move is not allowed.'); };
    if (!G || !Array.isArray(log) || log.length > 6000) bad();
    const s = G.new(opts);
    let i = 0;
    const apply = () => { const e = log[i++]; if (!Array.isArray(e) || !G.act(s, G.real ? e.slice(1) : e)) bad(); s.ev.length = 0; };
    if (!G.real) { while (i < log.length && !s.done) apply(); }
    else while (!s.done && s.t <= G.max) {
      while (i < log.length && log[i] && log[i][0] === s.t) apply();
      if (s.choice) break;
      G.step(s); s.ev.length = 0;
    }
    return { score: s.done ? s.score : 0, won: s.won, stars: s.stars, done: s.done, s };
  }
  const api = { TICK, LEVELS, REWARD, DAILY_POINTS, DAILY_CAP, GAMES, SHAPES, UPGRADES, FOES, DIRS, MW, MH, GEN, AW, AH, setup, replay, fits, anywhere, canPour, solve };
  if (typeof module !== 'undefined') module.exports = api; else root.AirdropArcade = api;
})(typeof window !== 'undefined' ? window : globalThis);
