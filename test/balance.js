// Both games must be winnable, and a lazy player must be able to lose.
const A = require('../core/arcade');
function drive(level, smart) {
  const o = A.setup('racing', 'level', level, 0), s = A.raceNew(o), log = []; let prev = '';
  while (!s.done) {
    let steer = 0;
    if (smart) {
      const blocked = (l) => s.cars.some((c) => c.lane === l && c.z - s.z > -60 && c.z - s.z < 520);
      const lane = [1, 0, 2].filter((l) => !blocked(l)).sort((a, b) => Math.abs(A.LANES[a] - s.x) - Math.abs(A.LANES[b] - s.x))[0] ?? 1;
      steer = A.LANES[lane] - s.x > 0.06 ? 1 : A.LANES[lane] - s.x < -0.06 ? -1 : 0;
    }
    const boost = smart && s.boost > 0.4;
    if (prev !== steer + ',' + boost) { log.push([s.t, steer, boost ? 1 : 0]); prev = steer + ',' + boost; }
    A.raceStep(s, { steer, boost });
  }
  return { s, log, o, score: A.raceScore(s) };
}
function defend(level, smart) {
  const o = A.setup('defense', 'level', level, 0), s = A.tdNew(o), log = [];
  const act = (...a) => { if (A.tdAct(s, a)) { log.push([s.t, ...a]); return true; } return false; };
  const spots = [];
  for (let x = 0; x < A.W; x++) for (let y = 0; y < A.H; y++) if (!s.blocked.has(x + ',' + y)) spots.push([x, y, s.path.filter(([px, py]) => (px - x) ** 2 + (py - y) ** 2 <= 4.4).length]);
  spots.sort((a, b) => b[2] - a[2]);
  while (!s.done) {
    if (!s.active) {
      if (smart) {
        const kinds = ['pulse', 'cannon', 'pulse', 'frost', 'cannon'];
        for (let more = true; more;) {
          more = false;
          const n = s.towers.length, up = s.towers.filter((w) => w.lv < 3).sort((a, b) => a.lv - b.lv)[0];
          if (n < 5 + s.wave && spots[n]) more = act('b', spots[n][0], spots[n][1], kinds[n % 5]);
          else if (up) more = act('u', up.x, up.y);
        }
      }
      act('w');
    }
    A.tdStep(s);
  }
  return { s, log, o, score: A.tdScore(s) };
}
module.exports = { drive, defend };
if (require.main === module) {
  for (let l = 1; l <= 5; l++) for (const smart of [false, true]) { const r = drive(l, smart); console.log('race', l, smart ? 'bot ' : 'idle', r.s.won ? 'WON ' : 'lost', 'left', r.s.time.toFixed(1), 'crash', r.s.crashes, 'score', r.score, 'sec', (r.s.t / 30).toFixed(0)); }
  for (let l = 1; l <= 3; l++) for (const smart of [false, true]) { const r = defend(l, smart); console.log('def', l, smart ? 'bot ' : 'idle', r.s.won ? 'WON ' : 'lost', 'wave', r.s.wave, 'lives', r.s.lives, 'score', r.score, 'sec', (r.s.t / 30).toFixed(0), 'log', r.log.length); }
}
