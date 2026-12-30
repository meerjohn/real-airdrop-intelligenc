// Bots that play every level, to prove each one can be won and that doing nothing does not win.
const A = require('../core/arcade');
function play(game, opts, v = 0) {
  const vary = v % 6;
  const G = A.GAMES[game], s = G.new(opts), log = [];
  const act = (a) => { const t = s.t; if (G.act(s, a)) { log.push(G.real ? [t, ...a] : a); return true; } return false; };
  let guard = 0;
  while (!s.done && guard++ < 8000) {
    if (game === 'forge') {
      let best = null;
      s.tray.forEach((p, i) => { if (!p) return; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (A.fits(s, A.SHAPES[p.shape], x, y)) {
        const g = s.grid.slice(); for (const [a, b] of A.SHAPES[p.shape].cells) g[(y + b) * 8 + x + a] = 1;
        let lines = 0; const gone = new Set();
        for (let r = 0; r < 8; r++) { if ([...Array(8).keys()].every((c) => g[r * 8 + c])) { lines++; for (let c = 0; c < 8; c++) gone.add(r * 8 + c); } if ([...Array(8).keys()].every((c) => g[c * 8 + r])) { lines++; for (let c = 0; c < 8; c++) gone.add(c * 8 + r); } }
        gone.forEach((c) => (g[c] = 0));
        let v = lines * 100;
        for (let c = 0; c < 64; c++) { const X = c % 8, Y = c >> 3; const nb = [X > 0 ? g[c - 1] : 1, X < 7 ? g[c + 1] : 1, Y > 0 ? g[c - 8] : 1, Y < 7 ? g[c + 8] : 1]; if (g[c]) { v -= 2; v += nb.filter(Boolean).length * 0.6; } else { const n = nb.filter(Boolean).length; v -= n === 4 ? 14 : n === 3 ? 4 : 0; } }
        v += ((x * 31 + y * 17 + i * 7 + s.placed * 13) % 11) * [0, 0.4, 1.1, 2, 0.8, 3][vary];
        if (!best || v > best.v) best = { v, a: ['p', i, x, y] };
      } });
      if (!best || !act(best.a)) break;
    } else if (game === 'merge') {
      const open = s.orders.slice(0, 3);
      const d = s.board.findIndex((it) => it && open.some((o) => o.c === it.c && o.n === it.n));
      if (d >= 0) { act(['d', d]); continue; }
      let pair = null;
      for (let i = 0; i < 42 && !pair; i++) for (let j = i + 1; j < 42; j++) { const a = s.board[i], b = s.board[j]; if (a && b && a.c === b.c && a.n === b.n && open.some((o) => o.c === a.c && o.n > a.n)) { pair = ['m', i, j]; break; } }
      if (pair) { act(pair); continue; }
      if (act(['g'])) continue;
      const junk = s.board.findIndex((it) => it && !open.some((o) => o.c === it.c && o.n >= it.n));
      if (junk >= 0) { act(['x', junk]); continue; }
      let any = null;
      for (let i = 0; i < 42 && !any; i++) for (let j = i + 1; j < 42; j++) { const a = s.board[i], b = s.board[j]; if (a && b && a.c === b.c && a.n === b.n && a.n < 5) { any = ['m', i, j]; break; } }
      if (!any || !act(any)) break;
    } else if (game === 'sort') {
      const path = A.solve(s.tubes, 60000); if (!path) break; for (const [a, b] of path) act(['s', a, b]); break;
    } else if (game === 'rush') {
      const ahead = s.things.slice(s.next).filter((o) => o.d - s.d < 9 && (o.k === 'wall' || o.k === 'bar'));
      const first = ahead[0];
      if (first) {
        const row = ahead.filter((o) => o.d === first.d), mine = row.find((o) => o.lane === s.lane);
        if (mine) { const free = [0, 1, 2].filter((l) => !row.some((o) => o.lane === l)).sort((a, b) => Math.abs(a - s.lane) - Math.abs(b - s.lane))[0];
          if (mine.k === 'bar' && first.d - s.d < 6) act(['j']); else if (mine.k === 'wall' && free !== undefined) act([free < s.lane ? 'l' : 'r']); else if (mine.k === 'wall') { const bar = row.find((o) => o.k === 'bar'); if (bar) act([bar.lane < s.lane ? 'l' : 'r']); } }
      }
      G.step(s);
    } else {
      if (s.choice) { const pref = [['multi', 'power', 'rate', 'nova', 'heal', 'pierce', 'speed', 'magnet'], ['rate', 'multi', 'nova', 'power'], ['power', 'multi', 'pierce', 'rate'], ['nova', 'multi', 'rate', 'heal'], ['multi', 'rate', 'speed', 'power'], ['heal', 'nova', 'multi', 'power']][vary]; if (!s.choice.some((c) => pref.includes(c))) pref.push(...s.choice); act(['u', s.choice.indexOf(pref.find((p) => s.choice.includes(p)))]); }
      if (s.t % (3 + (vary % 3)) === 0) {
        let best = -1, bv = -1e18;
        for (let d = -1; d < 16; d++) {
          const v = d < 0 ? [0, 0] : A.DIRS[d], x = s.x + v[0] * 40, y = s.y + v[1] * 40;
          if (x < 20 || x > 340 || y < 20 || y > 540) continue;
          let val = -((x - 180) ** 2 + (y - 280) ** 2) / 900;
          for (const f of s.foes) val -= (40000 + vary * 12000) / Math.max(100, (x - f.x) ** 2 + (y - f.y) ** 2);
          for (const g of s.gems) val += 300 / Math.max(400, (x - g.x) ** 2 + (y - g.y) ** 2) * 3;
          if (val > bv) { bv = val; best = d; }
        }
        act(['d', best]);
      }
      G.step(s);
    }
    s.ev.length = 0;
  }
  return { s, log };
}
const best = (game, opts) => { let r; for (let v = 0; v < 6; v++) { r = play(game, opts, v); if (r.s.won) break; } return r; };
module.exports = { play: best };
if (require.main === module) {
  for (const game in A.LEVELS) {
    const row = [];
    for (let l = 1; l <= A.LEVELS[game]; l++) {
      const o = A.setup(game, 'level', l, Date.now()), r = best(game, o), v = A.replay(game, o, r.log);
      row.push((r.s.won ? 'W' + r.s.stars : r.s.done ? 'L' : '?') + (v.won === r.s.won && v.score === (r.s.done ? r.s.score : 0) ? '' : '!REPLAY'));
      if (A.GAMES[game].real) { const idle = A.replay(game, o, []); if (idle.won) row.push('IDLEWINS'); }
    }
    console.log(game.padEnd(9), row.join(' '));
  }
}
