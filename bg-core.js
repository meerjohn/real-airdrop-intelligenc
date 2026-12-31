// Rules for the board games (chess, draughts, ludo, snakes and ladders). No screen code, so it can be tested.
(function (root) {
  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  // ---------- chess ----------
  const Chess = {
    start() { const b = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'].map((s) => [...s].map((x) => (x === '.' ? null : x))); return { b, turn: 'w', castle: 'KQkq', ep: null, half: 0 }; },
    side: (p) => (p === p.toUpperCase() ? 'w' : 'b'),
    attacked(b, r, c, by) {
      const own = (p, t) => p && Chess.side(p) === by && p.toLowerCase() === t;
      const d = by === 'w' ? 1 : -1;
      if ([-1, 1].some((x) => inside(r + d, c + x) && own(b[r + d][c + x], 'p'))) return true;
      for (const [y, x] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (inside(r + y, c + x) && own(b[r + y][c + x], 'n')) return true;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        if (!y && !x) continue;
        for (let i = 1; inside(r + y * i, c + x * i); i++) {
          const p = b[r + y * i][c + x * i]; if (!p) continue;
          if (Chess.side(p) === by) { const t = p.toLowerCase(); if (t === 'q' || (i === 1 && t === 'k') || (y && x ? t === 'b' : t === 'r')) return true; }
          break;
        }
      }
      return false;
    },
    inCheck(s, side) { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (s.b[r][c] === (side === 'w' ? 'K' : 'k')) return Chess.attacked(s.b, r, c, side === 'w' ? 'b' : 'w'); return false; },
    pseudo(s) {
      const out = [], me = s.turn, b = s.b;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = b[r][c]; if (!p || Chess.side(p) !== me) continue;
        const t = p.toLowerCase(), add = (tr, tc, extra) => out.push({ from: [r, c], to: [tr, tc], ...extra });
        if (t === 'p') {
          const d = me === 'w' ? -1 : 1, last = me === 'w' ? 0 : 7, home = me === 'w' ? 6 : 1;
          const push = (tr, tc, extra) => (tr === last ? ['q', 'r', 'b', 'n'].forEach((q) => add(tr, tc, { ...extra, promo: me === 'w' ? q.toUpperCase() : q })) : add(tr, tc, extra));
          if (inside(r + d, c) && !b[r + d][c]) { push(r + d, c); if (r === home && !b[r + 2 * d][c]) add(r + 2 * d, c, { double: true }); }
          for (const x of [-1, 1]) if (inside(r + d, c + x)) {
            const q = b[r + d][c + x];
            if (q && Chess.side(q) !== me) push(r + d, c + x);
            else if (s.ep && s.ep[0] === r + d && s.ep[1] === c + x) add(r + d, c + x, { enpassant: true });
          }
          continue;
        }
        const dirs = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
        const list = dirs[t] || [...dirs.b, ...dirs.r];
        for (const [y, x] of list) for (let i = 1; inside(r + y * i, c + x * i); i++) {
          const q = b[r + y * i][c + x * i];
          if (!q || Chess.side(q) !== me) add(r + y * i, c + x * i);
          if (q || t === 'n' || t === 'k') break;
        }
        if (t === 'k') {
          const row = me === 'w' ? 7 : 0, foe = me === 'w' ? 'b' : 'w', K = me === 'w' ? 'K' : 'k', Q = me === 'w' ? 'Q' : 'q', R = me === 'w' ? 'R' : 'r';
          if (r === row && c === 4 && !Chess.attacked(b, row, 4, foe)) {
            if (s.castle.includes(K) && b[row][7] === R && !b[row][5] && !b[row][6] && !Chess.attacked(b, row, 5, foe)) add(row, 6, { rook: [7, 5] });
            if (s.castle.includes(Q) && b[row][0] === R && !b[row][1] && !b[row][2] && !b[row][3] && !Chess.attacked(b, row, 3, foe)) add(row, 2, { rook: [0, 3] });
          }
        }
      }
      return out;
    },
    apply(s, m) {
      const b = s.b.map((r) => r.slice()), [r, c] = m.from, [tr, tc] = m.to, p = b[r][c], hit = b[tr][tc];
      b[tr][tc] = m.promo || p; b[r][c] = null;
      if (m.enpassant) b[r][tc] = null;
      if (m.rook) { b[r][m.rook[1]] = b[r][m.rook[0]]; b[r][m.rook[0]] = null; }
      let castle = s.castle;
      const strip = (x) => (castle = castle.replace(x, ''));
      if (p === 'K') { strip('K'); strip('Q'); } if (p === 'k') { strip('k'); strip('q'); }
      for (const [y, x, f] of [[7, 0, 'Q'], [7, 7, 'K'], [0, 0, 'q'], [0, 7, 'k']]) if ((r === y && c === x) || (tr === y && tc === x)) strip(f);
      return { b, turn: s.turn === 'w' ? 'b' : 'w', castle, ep: m.double ? [(r + tr) / 2, c] : null, half: p.toLowerCase() === 'p' || hit ? 0 : s.half + 1 };
    },
    moves(s) { return Chess.pseudo(s).filter((m) => !Chess.inCheck(Chess.apply(s, m), s.turn)); },
    result(s) {
      if (!Chess.moves(s).length) return Chess.inCheck(s, s.turn) ? (s.turn === 'w' ? 'b' : 'w') : 'draw';
      const rest = s.b.flat().filter((p) => p && p.toLowerCase() !== 'k');
      if (s.half >= 100 || !rest.length || (rest.length === 1 && 'bn'.includes(rest[0].toLowerCase()))) return 'draw';
      return null;
    },
    score(s) {
      const v = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }; let n = 0;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = s.b[r][c]; if (!p) continue; const t = p.toLowerCase(), w = p !== t;
        const centre = 7 - Math.abs(3.5 - r) - Math.abs(3.5 - c);
        const x = v[t] + (t === 'p' ? (w ? 6 - r : r - 1) * 6 + centre * 2 : t === 'k' ? -centre * 4 : centre * 5);
        n += w ? x : -x;
      }
      return s.turn === 'w' ? n : -n;
    },
    best(s, depth = 3, rand = Math.random) {
      const order = (st, ms) => ms.sort((a, b) => (st.b[b.to[0]][b.to[1]] ? 1 : 0) - (st.b[a.to[0]][a.to[1]] ? 1 : 0));
      const search = (st, d, al, be) => {
        const ms = Chess.moves(st);
        if (!ms.length) return Chess.inCheck(st, st.turn) ? -100000 - d : 0;
        if (!d) return Chess.score(st);
        for (const m of order(st, ms)) { const v = -search(Chess.apply(st, m), d - 1, -be, -al); if (v >= be) return be; if (v > al) al = v; }
        return al;
      };
      let top = -Infinity, pick = null;
      for (const m of order(s, Chess.moves(s))) { const v = -search(Chess.apply(s, m), depth - 1, -Infinity, Infinity) + rand() * 8; if (v > top) { top = v; pick = m; } }
      return pick;
    },
  };
  // ---------- draughts (8×8, capture is compulsory) ----------
  const Draughts = {
    start() { return { b: Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => ((r + c) % 2 ? (r < 3 ? 'b' : r > 4 ? 'w' : null) : null))), turn: 'w', quiet: 0 }; },
    moves(s) {
      const jumps = [], steps = [], me = s.turn;
      const dirs = (p) => (p === p.toUpperCase() ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : p === 'w' ? [[-1, 1], [-1, -1]] : [[1, 1], [1, -1]]);
      const chain = (b, r, c, p, path, taken) => {
        let more = false;
        for (const [y, x] of dirs(p)) {
          const mr = r + y, mc = c + x, tr = r + 2 * y, tc = c + 2 * x;
          if (!inside(tr, tc) || b[tr][tc] || !b[mr][mc] || b[mr][mc].toLowerCase() === me) continue;
          more = true;
          const n = b.map((q) => q.slice()), crown = p === me && tr === (me === 'w' ? 0 : 7);
          n[tr][tc] = crown ? p.toUpperCase() : p; n[r][c] = null; n[mr][mc] = null;
          if (crown) jumps.push({ path: [...path, [tr, tc]], taken: [...taken, [mr, mc]] });
          else chain(n, tr, tc, p, [...path, [tr, tc]], [...taken, [mr, mc]]);
        }
        if (!more && taken.length) jumps.push({ path, taken });
      };
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = s.b[r][c]; if (!p || p.toLowerCase() !== me) continue;
        chain(s.b, r, c, p, [[r, c]], []);
        for (const [y, x] of dirs(p)) if (inside(r + y, c + x) && !s.b[r + y][c + x]) steps.push({ path: [[r, c], [r + y, c + x]], taken: [] });
      }
      return jumps.length ? jumps : steps;
    },
    apply(s, m) {
      const b = s.b.map((r) => r.slice()), [r, c] = m.path[0], [tr, tc] = m.path[m.path.length - 1];
      let p = b[r][c]; const man = p === p.toLowerCase(); b[r][c] = null; m.taken.forEach(([y, x]) => (b[y][x] = null));
      if (tr === (s.turn === 'w' ? 0 : 7)) p = p.toUpperCase();
      b[tr][tc] = p; return { b, turn: s.turn === 'w' ? 'b' : 'w', quiet: m.taken.length || man ? 0 : s.quiet + 1 };
    },
    result(s) { return !Draughts.moves(s).length ? (s.turn === 'w' ? 'b' : 'w') : s.quiet >= 80 ? 'draw' : null; },
    score(s) { let n = 0; s.b.forEach((row, r) => row.forEach((p, c) => { if (!p) return; const w = p.toLowerCase() === 'w'; const v = p === p.toUpperCase() ? 175 : 100 + (w ? 7 - r : r) * 4 + (c === 0 || c === 7 ? 4 : 0); n += w ? v : -v; })); return s.turn === 'w' ? n : -n; },
    best(s, depth = 5, rand = Math.random) {
      const search = (st, d, al, be) => {
        const ms = Draughts.moves(st); if (!ms.length) return -100000 - d;
        if (!d && !ms[0].taken.length) return Draughts.score(st);
        for (const m of ms) { const v = -search(Draughts.apply(st, m), Math.max(0, d - 1), -be, -al); if (v >= be) return be; if (v > al) al = v; }
        return al;
      };
      let top = -Infinity, pick = null;
      for (const m of Draughts.moves(s)) { const v = -search(Draughts.apply(s, m), depth - 1, -Infinity, Infinity) + rand() * 6; if (v > top) { top = v; pick = m; } }
      return pick;
    },
  };
  // ---------- ludo ----------
  // A token's step: -1 in the yard, 0..50 on the shared track, 51..55 home column, 56 finished.
  const Ludo = {
    SAFE: [0, 8, 13, 21, 26, 34, 39, 47],
    start(seats) { return { seats, tok: seats.map(() => [-1, -1, -1, -1]), turn: 0, sixes: 0, done: [] }; },
    square: (seat, step) => (step >= 0 && step <= 50 ? (seat * 13 + step) % 52 : null),
    moves(s, die) { return s.tok[s.turn].map((v, i) => i).filter((i) => { const v = s.tok[s.turn][i]; return v === -1 ? die === 6 : v + die <= 56; }); },
    apply(s, i, die) {
      const tok = s.tok.map((t) => t.slice()), seat = s.seats[s.turn], v = tok[s.turn][i], to = v === -1 ? 0 : v + die; let captured = false;
      tok[s.turn][i] = to;
      const sq = Ludo.square(seat, to);
      if (sq !== null && !Ludo.SAFE.includes(sq)) tok.forEach((t, k) => { if (k !== s.turn) t.forEach((w, j) => { if (Ludo.square(s.seats[k], w) === sq) { t[j] = -1; captured = true; } }); });
      const done = s.done.slice(); if (tok[s.turn].every((w) => w === 56) && !done.includes(s.turn)) done.push(s.turn);
      return { ...s, tok, done, captured, again: (die === 6 || captured || to === 56) && !done.includes(s.turn) };
    },
    next(s, again) {
      if (again) return { ...s };
      let t = s.turn; do t = (t + 1) % s.seats.length; while (s.done.includes(t) && s.done.length < s.seats.length);
      return { ...s, turn: t, sixes: 0 };
    },
    pick(s, die) {
      let top = -Infinity, best = null;
      for (const i of Ludo.moves(s, die)) {
        const n = Ludo.apply(s, i, die), v = s.tok[s.turn][i], to = n.tok[s.turn][i], sq = Ludo.square(s.seats[s.turn], to);
        let x = to + (n.captured ? 200 : 0) + (to === 56 ? 150 : 0) + (v === -1 ? 90 : 0) + (to > 50 ? 60 : 0) + (sq !== null && Ludo.SAFE.includes(sq) ? 40 : 0);
        if (sq !== null && !Ludo.SAFE.includes(sq)) n.tok.forEach((t, k) => { if (k !== s.turn) t.forEach((w) => { const a = Ludo.square(s.seats[k], w); if (a !== null) { const gap = (sq - a + 52) % 52; if (gap > 0 && gap <= 6) x -= 50; } }); });
        if (x > top) { top = x; best = i; }
      }
      return best;
    },
  };
  const Snakes = { JUMPS: { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92, 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 89: 53, 95: 72, 99: 41 }, move(at, die) { const to = at + die > 100 ? at : at + die; return { to, jump: Snakes.JUMPS[to] || null }; } };
  // ---------- snooker and carrom: who scores after a shot ----------
  const Snooker = {
    VALUE: { red: 1, yellow: 2, green: 3, brown: 4, blue: 5, pink: 6, black: 7 },
    start: () => ({ score: [0, 0], turn: 0, phase: 'red', reds: 15, down: [] }),
    on(s) { return s.phase === 'red' ? ['red'] : s.phase === 'colour' ? ['yellow', 'green', 'brown', 'blue', 'pink', 'black'] : ['yellow', 'green', 'brown', 'blue', 'pink', 'black'].filter((c) => !s.down.includes(c)).slice(0, 1); },
    judge(s, first, potted) {
      const n = { ...s, score: s.score.slice(), down: s.down.slice() }, on = Snooker.on(s), reds = potted.filter((c) => c === 'red').length, colours = potted.filter((c) => c !== 'red' && c !== 'cue');
      n.reds = s.reds - reds;
      const foul = potted.includes('cue') || !first || !on.includes(first) || (s.phase === 'red' ? colours.length > 0 : reds > 0 || colours.some((c) => c !== first));
      let points = 0, respot = [];
      if (foul) { points = Math.max(4, ...[first, ...colours, ...(s.phase === 'clearance' ? on : [])].map((c) => Snooker.VALUE[c] || 0)); n.score[1 - s.turn] += points; respot = colours; }
      else {
        points = potted.reduce((a, c) => a + (Snooker.VALUE[c] || 0), 0); n.score[s.turn] += points;
        if (s.phase === 'colour') respot = colours; else if (s.phase === 'clearance') n.down.push(...colours);
      }
      if (foul || !points) { n.turn = 1 - s.turn; n.phase = n.reds > 0 ? 'red' : 'clearance'; }
      else n.phase = s.phase === 'red' ? 'colour' : n.reds > 0 ? 'red' : 'clearance';
      return { state: n, foul, points, respot, over: n.reds === 0 && n.down.length === 6 };
    },
  };
  const Carrom = {
    start: () => ({ turn: 0, left: [9, 9], queen: 'board', holder: null }),
    // potted: 0 white, 1 black, 'queen', 'striker'. back = coins to put on the centre again.
    judge(s, potted) {
      const n = { ...s, left: s.left.slice() }, me = s.turn, mine = potted.filter((c) => c === me).length, theirs = potted.filter((c) => c === 1 - me).length, foul = potted.includes('striker'), back = [];
      n.left[1 - me] -= theirs;
      if (foul) {
        for (let i = 0; i < mine; i++) back.push(me);
        if (!mine && n.left[me] < 9) { n.left[me]++; back.push(me); }
        if (potted.includes('queen') || n.queen === 'pending') { n.queen = 'board'; n.holder = null; back.push('queen'); }
      } else {
        n.left[me] -= mine;
        if (potted.includes('queen')) { if (mine) { n.queen = 'covered'; n.holder = me; } else { n.queen = 'pending'; n.holder = me; } }
        else if (n.queen === 'pending' && n.holder === me) { if (mine) n.queen = 'covered'; else { n.queen = 'board'; n.holder = null; back.push('queen'); } }
      }
      let winner = null;
      for (const p of [me, 1 - me]) if (n.left[p] === 0 && winner === null) { if (n.queen === 'covered') winner = p; else { n.left[p] = 1; back.push(p); } }
      const again = !foul && (mine > 0 || potted.includes('queen'));
      if (!again) n.turn = 1 - me;
      return { state: n, foul, again, back, winner };
    },
  };
  // Eight-ball. Balls 1-7 are solids, 9-15 stripes; 0 is the cue ball.
  const Pool = {
    start: () => ({ turn: 0, group: [null, null], on: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], breaking: true, hand: false }),
    kind: (n) => (n < 8 ? 'solid' : n > 8 ? 'stripe' : 'eight'),
    // what the player to shoot must hit first
    target(s) { const g = s.group[s.turn]; if (!g) return s.on.filter((n) => n !== 8); const mine = s.on.filter((n) => Pool.kind(n) === g); return mine.length ? mine : [8]; },
    judge(s, first, potted) {
      const me = s.turn, cue = potted.includes(0), objects = potted.filter((n) => n !== 0), legal = s.breaking || Pool.target(s).includes(first);
      const foul = cue || first === null || !legal, n = { turn: me, group: s.group.slice(), on: s.on.filter((b) => !objects.includes(b)), breaking: false, hand: false };
      let winner = null, respot = false;
      if (objects.includes(8)) {
        if (s.breaking) { respot = true; n.on = [...n.on, 8]; }
        else winner = !foul && Pool.target(s)[0] === 8 ? me : 1 - me;
      }
      const sunk = objects.filter((b) => b !== 8);
      if (!foul && !s.breaking && !n.group[me] && sunk.length) { n.group[me] = Pool.kind(sunk[0]); n.group[1 - me] = n.group[me] === 'solid' ? 'stripe' : 'solid'; }
      const again = !foul && (n.group[me] ? sunk.some((b) => Pool.kind(b) === n.group[me]) : sunk.length > 0);
      if (!again) n.turn = 1 - me;
      if (foul) n.hand = true;
      return { state: n, foul, again, winner, respot };
    },
  };
  const api = { Chess, Draughts, Ludo, Snakes, Snooker, Carrom, Pool };
  if (typeof module !== 'undefined') module.exports = api; else root.BoardCore = api;
})(this);
