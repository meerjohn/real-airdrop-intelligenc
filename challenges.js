// Six challenge games, four difficulties each. The server creates every puzzle and checks every
// answer; the same file runs the on-device preview. No I/O.
(function (root) {
  const DIFFICULTIES = ['easy', 'medium', 'hard', 'expert'];
  const POINTS = { easy: 2, medium: 5, hard: 10, expert: 15 }, CAP = 30;
  const GAMES = {
    memory: { name: 'Memory Challenge', about: 'Watch the tiles light up, then repeat the order.' },
    logic: { name: 'Logic Master', about: 'Find the number that continues each pattern.' },
    number: { name: 'Number Puzzle', about: 'Slide the tiles back into order.' },
    reaction: { name: 'Reaction Challenge', about: 'Tap the instant the screen turns green. Practice only: no points.', practice: true },
    strategy: { name: 'Strategy Puzzle', about: 'Take stones in turns. Whoever takes the last stone wins.' },
    brain: { name: 'Brain Challenge', about: 'Eight quick calculations against the clock.' },
  };
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const by = (d, a) => a[DIFFICULTIES.indexOf(d)];
  const options = (r, right) => {
    const set = new Set([right]);
    while (set.size < 4) set.add(right + (r() < 0.5 ? -1 : 1) * pick(r, 1, Math.max(3, Math.ceil(Math.abs(right) * 0.15))));
    return [...set].sort((a, b) => a - b);
  };
  function sequence(r, d) {
    const a = pick(r, 2, 12), k = pick(r, 2, 9), n = [];
    const kind = by(d, [0, pick(r, 0, 1), pick(r, 2, 3), pick(r, 3, 4)]);
    if (kind === 0) for (let i = 0; i < 6; i++) n.push(a + i * k);
    if (kind === 1) { const m = pick(r, 2, 3); for (let i = 0; i < 6; i++) n.push(a * m ** i); }
    if (kind === 2) { let v = a; for (let i = 0; i < 6; i++) { n.push(v); v += k + i * 2; } }
    if (kind === 3) { const j = pick(r, 3, 11); for (let i = 0; i < 6; i++) n.push(i % 2 ? 50 + (i >> 1) * j : a + (i >> 1) * k); }
    if (kind === 4) { let x = a, y = k; for (let i = 0; i < 6; i++) { n.push(x); [x, y] = [y, x + y + 1]; } }
    return { show: n.slice(0, 5), right: n[5] };
  }
  function sum(r, d) {
    const [a, b, c] = [pick(r, 3, by(d, [20, 60, 30, 90])), pick(r, 3, by(d, [20, 40, 12, 19])), pick(r, 3, by(d, [9, 20, 40, 90]))];
    if (d === 'easy') return r() < 0.5 ? { text: `${a} + ${b}`, right: a + b } : { text: `${a + b} − ${a}`, right: b };
    if (d === 'medium') return r() < 0.5 ? { text: `${a} + ${b} − ${c}`, right: a + b - c } : { text: `${b} × ${pick(r, 3, 9)}`, right: 0 };
    if (d === 'hard') return { text: `${a} × ${b} + ${c}`, right: a * b + c };
    return { text: `${a} × ${b} − ${c} × ${pick(r, 6, 6)}`, right: a * b - c * 6 };
  }
  // Sliding puzzle. Tiles 1..n*n-1, 0 is the gap. A move names the tile that slides into the gap.
  const neighbours = (n, i) => [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1].filter((x) => x >= 0 && x < n * n);
  const solved = (b) => b.every((v, i) => v === (i + 1) % b.length);
  function slide(board, n, tile) {
    const gap = board.indexOf(0), at = board.indexOf(tile);
    if (tile === 0 || !neighbours(n, gap).includes(at)) return false;
    board[gap] = tile; board[at] = 0; return true;
  }
  // Stones game against a computer opponent whose replies depend only on the seed and position.
  function reply(heaps, skill, seed, turn) {
    const r = rng(seed + turn * 7919), x = heaps.reduce((a, h) => a ^ h, 0);
    if (x && r() < skill) for (let i = 0; i < heaps.length; i++) if ((heaps[i] ^ x) < heaps[i]) return [i, heaps[i] - (heaps[i] ^ x)];
    const open = heaps.map((h, i) => i).filter((i) => heaps[i]);
    const i = open[Math.floor(r() * open.length)];
    return [i, 1 + Math.floor(r() * Math.min(3, heaps[i]))];
  }
  // Returns { open: what the player is shown, key: what only the checker may know }.
  function create(game, d, seed) {
    if (!GAMES[game] || !DIFFICULTIES.includes(d)) throw new Error('Unknown game.');
    const r = rng(seed);
    if (game === 'memory') {
      const grid = by(d, [3, 3, 4, 4]), steps = [];
      while (steps.length < by(d, [4, 6, 7, 9])) { const c = pick(r, 0, grid * grid - 1); if (c !== steps[steps.length - 1]) steps.push(c); }
      return { open: { grid, steps, showMs: by(d, [800, 700, 550, 450]) }, key: steps };
    }
    if (game === 'logic') {
      const q = Array.from({ length: 5 }, () => sequence(r, d));
      return { open: { need: 4, limit: by(d, [120, 120, 150, 180]), questions: q.map((x) => ({ show: x.show, options: options(r, x.right) })) }, key: q.map((x) => x.right) };
    }
    if (game === 'brain') {
      const q = Array.from({ length: 8 }, () => { const s = sum(r, d); if (!s.right && s.text.includes('×') && d === 'medium') { const [x, y] = s.text.split(' × ').map(Number); s.right = x * y; } return s; });
      return { open: { need: 7, limit: by(d, [60, 75, 90, 100]), questions: q.map((x) => ({ text: x.text, options: options(r, x.right) })) }, key: q.map((x) => x.right) };
    }
    if (game === 'number') {
      const n = by(d, [3, 3, 4, 4]), want = by(d, [20, 60, 80, 160]);
      const board = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n));
      let last = -1;
      for (let k = 0; k < want || solved(board); k++) {
        const gap = board.indexOf(0), c = neighbours(n, gap).filter((i) => i !== last), at = c[Math.floor(r() * c.length)];
        slide(board, n, board[at]); last = gap;
      }
      return { open: { size: n, board }, key: null };
    }
    if (game === 'strategy') {
      const heaps = Array.from({ length: by(d, [3, 3, 4, 5]) }, () => pick(r, 1, by(d, [4, 6, 7, 9])));
      if (!heaps.reduce((a, h) => a ^ h, 0)) heaps[0] += 1; // the first player can always win
      return { open: { heaps, skill: by(d, [0.3, 0.6, 1, 1]), ai: pick(r, 1, 1e9) }, key: null };
    }
    return { open: { rounds: 5, target: by(d, [450, 380, 320, 270]), waits: Array.from({ length: 5 }, () => pick(r, 1200, 3500)) }, key: null };
  }
  // answer: memory/logic/brain = list of choices; number = tiles moved; strategy = [heap, take] pairs.
  function grade(game, d, seed, answer, elapsedMs) {
    const { open, key } = create(game, d, seed);
    const list = Array.isArray(answer) ? answer.slice(0, 2000) : [];
    let right = 0, total = 1, fastest = 0;
    if (game === 'memory') { right = key.length === list.length && key.every((v, i) => v === list[i]) ? 1 : 0; fastest = open.steps.length * (open.showMs + 150); }
    else if (game === 'logic' || game === 'brain') { total = key.length; right = key.filter((v, i) => v === list[i]).length; fastest = total * (game === 'brain' ? 600 : 1000); }
    else if (game === 'number') {
      const b = open.board.slice();
      right = list.every((t) => Number.isInteger(t) && slide(b, open.size, t)) && solved(b) ? 1 : 0;
      fastest = list.length * 90;
    } else if (game === 'strategy') {
      const h = open.heaps.slice(); let turn = 0, won = false;
      for (const m of list) {
        const [i, take] = Array.isArray(m) ? m : [];
        if (won || !Number.isInteger(take) || take < 1 || !(h[i] >= take)) return { won: false, score: 0 };
        h[i] -= take;
        if (h.every((x) => !x)) { won = true; continue; }
        const [j, t] = reply(h, open.skill, open.ai, turn++);
        h[j] -= t;
        if (h.every((x) => !x)) break;
      }
      right = won ? 1 : 0; fastest = list.length * 300;
    } else return { won: false, score: 0 };
    if (elapsedMs < fastest) return { won: false, score: 0, tooFast: true };
    const limit = (open.limit || by(d, [180, 300, 480, 720])) * 1000;
    const won = right >= (open.need || 1) && elapsedMs <= limit + 3000;
    const speed = Math.max(0, limit - elapsedMs) / limit;
    return { won, score: won ? Math.round((DIFFICULTIES.indexOf(d) + 1) * (1000 * (right / total) + 500 * speed)) : 0 };
  }
  const E = { GAMES, DIFFICULTIES, POINTS, CAP, create, grade, slide, solved, reply };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.AirdropChallenges = E;
})(typeof window !== 'undefined' ? window : globalThis);
