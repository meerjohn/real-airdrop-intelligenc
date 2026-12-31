// Plays the six challenge games perfectly, to prove every difficulty can be won.
const C = require('../core/challenges');
function number(open) {
  const n = open.size, goal = [...Array(n * n)].map((_, i) => (i + 1) % (n * n)).join();
  // Weighted A* is enough for 3x3 and 4x4 scrambles.
  const h = (b) => b.reduce((a, v, i) => (v ? a + Math.abs(((v - 1) % n) - (i % n)) + Math.abs(Math.floor((v - 1) / n) - Math.floor(i / n)) : a), 0);
  const buckets = [], seen = new Set();
  const push = (s) => { const f = s.g + Math.round(h(s.b) * (n === 3 ? 1 : 3)); (buckets[f] ||= []).push(s); };
  push({ b: open.board.slice(), g: 0, prev: null, tile: 0 });
  for (;;) {
    let i = 0; while (!buckets[i]?.length) i++;
    const s = buckets[i].pop(), key = s.b.join();
    if (key === goal) { const path = []; for (let x = s; x.prev; x = x.prev) path.push(x.tile); return path.reverse(); }
    if (seen.has(key)) continue; seen.add(key);
    for (const tile of s.b) { if (!tile) continue; const b = s.b.slice(); if (C.slide(b, n, tile)) push({ b, g: s.g + 1, prev: s, tile }); }
  }
}
function strategy(open) {
  const h = open.heaps.slice(), moves = [];
  for (let turn = 0; ; turn++) {
    const x = h.reduce((a, v) => a ^ v, 0);
    let i = h.findIndex((v) => (v ^ x) < v), take = h[i] - (h[i] ^ x);
    if (!x) { i = h.findIndex((v) => v); take = 1; }
    h[i] -= take; moves.push([i, take]);
    if (h.every((v) => !v)) return moves;
    const [j, t] = C.reply(h, open.skill, open.ai, turn); h[j] -= t;
    if (h.every((v) => !v)) return moves;
  }
}
// key is the answer list for the question games.
const solve = (game, open, key) => (game === 'number' ? number(open) : game === 'strategy' ? strategy(open) : key);
module.exports = { solve };
