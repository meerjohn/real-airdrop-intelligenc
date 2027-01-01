// The video feed: cartoons drawn live by the app, its own clips, and what the person makes on this phone.
// No films of people are shipped, nothing is copied from elsewhere, and no follower or like counts are made up.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, store } = X, view = document.getElementById('view');
  if (!store.book || store.mode !== 'preview') return; // the live server keeps its own feed

  const EACH = 2, DAY_CAP = 100, LIKE_CAP = 20, SECONDS = 8;
  const today = () => new Date().toISOString().slice(0, 10);
  const mineToday = () => X.S.ledger.filter((l) => new Date(l.at).toISOString().slice(0, 10) === today());
  const got = (reason) => mineToday().some((l) => l.reason === reason);
  const total = (start) => mineToday().filter((l) => l.reason.startsWith(start)).reduce((a, l) => a + l.points, 0);
  const saved = (key) => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
  const flip = (key, id) => { const all = saved(key), i = all.indexOf(id); if (i < 0) all.push(id); else all.splice(i, 1); localStorage.setItem(key, JSON.stringify(all)); return i < 0; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- drawing ----------
  const W = 360, H = 640, TAU = Math.PI * 2;
  const rnd = (i) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5; return x - Math.floor(x); };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const oval = (g, x, y, a, b, c, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fill(); };
  const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
  const line = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const sky = (g, a, b) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  const hsl = (h, s = 75, l = 60) => `hsl(${h % 360} ${s}% ${l}%)`;
  const face = (g, x, y, s, t) => { const blink = t % 3 < 0.12 ? 0.15 : 1; for (const d of [-1, 1]) { oval(g, x + d * s, y, s * 0.42, s * 0.55 * blink, '#fff'); dot(g, x + d * s + Math.sin(t) * s * 0.12, y, s * 0.23 * blink, '#14123a'); } g.strokeStyle = '#14123a'; g.lineWidth = s * 0.18; g.beginPath(); g.arc(x, y + s * 0.6, s * 0.55, 0.2, Math.PI - 0.2); g.stroke(); };
  const stars = (g, t, n) => { for (let i = 0; i < n; i++) dot(g, rnd(i) * W, (rnd(i + 50) * H + t * 20 * rnd(i + 9)) % H, 0.6 + rnd(i + 3) * 1.6, `rgba(255,255,255,${0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i))})`); };
  const cloud = (g, x, y, s, c = 'rgba(255,255,255,.9)') => { dot(g, x, y, s, c); dot(g, x + s, y + s * 0.2, s * 0.75, c); dot(g, x - s, y + s * 0.25, s * 0.7, c); box(g, x - s * 1.6, y + s * 0.2, s * 3.2, s * 0.75, s * 0.4, c); };

  // [channel, scene, titles, painter]. Each painter takes (context, seconds, hue, variation).
  const SCENES = [
    ['Comet Cartoons', 'Space rocket', ['Off to the Moon', 'Rocket to Mars', 'Among the stars', 'The purple planet', 'Night flight', 'Comet chase', 'Space holiday', 'Home again'], (g, t, h, v) => {
      sky(g, '#05061f', hsl(h, 60, 22)); stars(g, t * 4, 70); dot(g, 70 + v * 30, 130, 44, hsl(h + 40)); oval(g, 70 + v * 30, 130, 72, 14, 'rgba(255,255,255,.35)', -0.35);
      const x = 180 + Math.sin(t * 1.4) * 40, y = 360 + Math.sin(t * 2.2) * 24;
      for (let i = 0; i < 14; i++) { const k = (t * 1.8 + i / 14) % 1; dot(g, x + (rnd(i) - 0.5) * 40 * k, y + 80 + k * 150, 16 * (1 - k), hsl(20 + k * 30, 95, 60)); }
      poly(g, hsl(h + 180), [[x - 34, y + 40], [x - 66, y + 86], [x - 28, y + 74]]); poly(g, hsl(h + 180), [[x + 34, y + 40], [x + 66, y + 86], [x + 28, y + 74]]);
      oval(g, x, y, 40, 90, '#eef1ff'); poly(g, hsl(h + 180), [[x - 28, y - 64], [x, y - 122], [x + 28, y - 64]]); dot(g, x, y - 16, 27, '#6ad9ff'); face(g, x, y - 18, 10, t);
    }],
    ['Ocean Toons', 'Coral reef', ['Fish school', 'The shy fish', 'Deep blue dance', 'Bubble party', 'Reef morning', 'Big fish, small fish', 'Swim with me', 'Quiet waters'], (g, t, h, v) => {
      sky(g, hsl(195 + v * 6, 80, 45), '#041c4a');
      for (let i = 0; i < 9; i++) { const x = i * 46 + 6; for (let j = 0; j < 9; j++) dot(g, x + Math.sin(t * 2 + i + j * 0.5) * j * 2, 620 - j * 15 - rnd(i) * 30, 9 - j * 0.6, hsl(h + i * 35, 65, 50)); }
      for (let i = 0; i < 5; i++) { const d = i % 2 ? -1 : 1, s = 20 + rnd(i + v) * 22, x = ((t * (30 + i * 12) + rnd(i) * 500) % 480) - 60, px = d > 0 ? x : W - x, y = 110 + i * 88 + Math.sin(t * 2 + i) * 14, c = hsl(h + i * 70, 85, 62); poly(g, c, [[px - d * s, y], [px - d * s * 2, y - s * 0.8 + Math.sin(t * 9 + i) * 5], [px - d * s * 2, y + s * 0.8 + Math.sin(t * 9 + i) * 5]]); oval(g, px, y, s * 1.4, s, c); dot(g, px + d * s * 0.7, y - s * 0.2, s * 0.26, '#fff'); dot(g, px + d * s * 0.76, y - s * 0.2, s * 0.14, '#111'); }
      for (let i = 0; i < 18; i++) { const y = H - ((t * (40 + rnd(i) * 60) + rnd(i + 7) * H) % H); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(rnd(i + 2) * W + Math.sin(t * 3 + i) * 6, y, 3 + rnd(i + 4) * 7, 0, TAU); g.stroke(); }
    }],
    ['Robo Fun', 'Robot dance', ['Robot dance party', 'Beep boop boogie', 'Battery full', 'The happy bot', 'Disco circuits', 'Dance lesson', 'Metal moves', 'Party night'], (g, t, h, v) => {
      sky(g, hsl(h + 250, 60, 16), '#06071c');
      for (let i = 0; i < 6; i++) { g.globalAlpha = 0.18; poly(g, hsl(h + i * 60 + t * 40), [[i * 72, 0], [180 + Math.sin(t + i) * 190, 520], [180 + Math.sin(t + i) * 190 + 90, 520]]); g.globalAlpha = 1; }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) box(g, i * 45 + 2, 500 + j * 46, 41, 42, 5, hsl(h + (i + j + Math.floor(t * 3 + v)) * 55, 70, 38));
      const b = Math.abs(Math.sin(t * 5)) * 22, s = Math.sin(t * 5), x = 180 + Math.sin(t * 1.3) * 60, y = 330 - b, c = hsl(h + 180, 55, 72);
      line(g, c, 18, [[x - 30, y + 100], [x - 40 - s * 12, y + 180 + b]]); line(g, c, 18, [[x + 30, y + 100], [x + 40 - s * 12, y + 180 + b]]); line(g, c, 15, [[x - 55, y + 20], [x - 110, y - 10 - s * 70]]); line(g, c, 15, [[x + 55, y + 20], [x + 110, y - 10 + s * 70]]);
      box(g, x - 58, y, 116, 112, 24, c); dot(g, x, y + 58, 20, hsl(h + t * 120)); box(g, x - 52, y - 98, 104, 84, 28, c); line(g, c, 5, [[x, y - 98], [x + s * 12, y - 128]]); dot(g, x + s * 12, y - 132, 10, hsl(h)); face(g, x, y - 62, 17, t);
    }],
    ['Jelly Friends', 'Bouncy blobs', ['Jump, jump!', 'Jelly race', 'Three best friends', 'Bounce day', 'Who jumps highest?', 'Wobble wobble', 'Playground time', 'Giggle hop'], (g, t, h, v) => {
      sky(g, hsl(h + 200, 80, 78), hsl(h + 320, 80, 86)); cloud(g, ((t * 14 + 60) % 460) - 50, 100, 26); cloud(g, ((t * 9 + 280) % 460) - 50, 190, 18); oval(g, 180, 660, 300, 150, hsl(110 + v * 12, 55, 52));
      for (let i = 0; i < 3; i++) { const p = (t * (1.1 + rnd(i + v) * 0.5) + i / 3) % 1, jump = 4 * p * (1 - p), sq = jump < 0.15 ? 1 - jump / 0.15 : 0, x = 70 + i * 110, y = 505 - jump * (180 + rnd(i * 3 + v) * 90), c = hsl(h + i * 120, 80, 60); oval(g, x, 552, 44 - jump * 20, 9, 'rgba(0,0,0,.2)'); oval(g, x, y + sq * 10, 46 + sq * 14, 46 - sq * 14, c); oval(g, x - 16, y - 22, 10, 6, 'rgba(255,255,255,.6)', -0.6); face(g, x, y - 2, 13, t + i); }
    }],
    ['Tiny City', 'Night drive', ['City lights', 'Late night taxi', 'The long road', 'Moonlight drive', 'Downtown', 'Rooftops', 'Going home', 'Neon street'], (g, t, h, v) => {
      sky(g, '#0a0b2e', hsl(h + 280, 55, 35)); stars(g, t * 0.4, 35); dot(g, 290, 90, 34, '#fff3c4'); dot(g, 305, 80, 30, '#0d0e33');
      for (const [sp, base, l, n] of [[12, 450, 20, 0], [34, 500, 13, 30]]) for (let i = 0; i < 9; i++) { const x = ((i * 62 - t * sp) % 558 + 558) % 558 - 80, ht = 90 + rnd(i + n + v) * 190; box(g, x, base - ht, 54, ht, 4, hsl(h + 220, 40, l)); for (let r = 0; r < ht / 22 - 1; r++) for (let c = 0; c < 3; c++) if (rnd(i * 40 + r * 3 + c + n) > 0.45) box(g, x + 7 + c * 15, base - ht + 9 + r * 22, 9, 11, 2, '#ffd970'); }
      g.fillStyle = '#171830'; g.fillRect(0, 500, W, 140); for (let i = 0; i < 6; i++) box(g, ((i * 80 - t * 190) % 480 + 480) % 480 - 60, 566, 42, 7, 3, '#fff');
      const y = 500 + Math.sin(t * 11) * 1.5, c = hsl(h, 85, 58); poly(g, 'rgba(255,240,170,.25)', [[255, y + 30], [360, y + 10], [360, y + 62]]); box(g, 95, y + 10, 165, 46, 18, c); box(g, 130, y - 26, 90, 46, 20, c); box(g, 142, y - 16, 30, 26, 7, '#9fe8ff'); box(g, 180, y - 16, 30, 26, 7, '#9fe8ff');
      for (const x of [132, 222]) { dot(g, x, y + 58, 20, '#05060f'); line(g, '#c9d2ff', 3, [[x - Math.cos(t * 12) * 12, y + 58 - Math.sin(t * 12) * 12], [x + Math.cos(t * 12) * 12, y + 58 + Math.sin(t * 12) * 12]]); }
    }],
    ['Jelly Friends', 'Rainy frog', ['Rainy day', 'The frog song', 'Splash!', 'Under the leaf', 'Pond concert', 'Drip drop', 'Lily pad nap', 'After the rain'], (g, t, h, v) => {
      sky(g, hsl(210 + v * 8, 35, 38), hsl(160, 40, 25)); cloud(g, 90, 90, 42, '#8d9bbd'); cloud(g, 260, 130, 34, '#7b89ad');
      g.fillStyle = hsl(195, 55, 30); g.fillRect(0, 450, W, 190);
      for (let i = 0; i < 6; i++) { const k = (t * 0.8 + rnd(i)) % 1; g.strokeStyle = `rgba(220,245,255,${1 - k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(rnd(i + v) * W, 480 + rnd(i + 5) * 140, k * 34, k * 9, 0, 0, TAU); g.stroke(); }
      const hop = Math.max(0, Math.sin(t * 2.4)) * 50, y = 440 - hop; oval(g, 180, 500, 120, 30, hsl(125, 55, 34));
      oval(g, 180, y + 10, 72, 58, hsl(h + 100, 60, 48)); oval(g, 180, y + 32, 44, 30, hsl(h + 80, 70, 74)); for (const d of [-1, 1]) { oval(g, 180 + d * 62, y + 52, 30, 14, hsl(h + 100, 60, 42), d * 0.4); dot(g, 180 + d * 34, y - 40, 24, hsl(h + 100, 60, 48)); } face(g, 180, y - 36, 30, t);
      line(g, hsl(130, 50, 28), 7, [[285, 500], [270, 300]]); oval(g, 225, 285, 105, 34, hsl(130, 55, 38), -0.15);
      for (let i = 0; i < 60; i++) { const x = (rnd(i) * 400 - t * 40) % 400, y2 = (t * 420 + rnd(i + 20) * H) % H; line(g, 'rgba(200,230,255,.55)', 1.5, [[(x + 400) % 400, y2], [(x + 400) % 400 - 3, y2 + 14]]); }
    }],
    ['Sky Stories', 'Balloon trip', ['Up, up and away', 'Over the hills', 'Sunset ride', 'Cloud hopping', 'A windy day', 'The explorer', 'Morning sky', 'Far away land'], (g, t, h, v) => {
      sky(g, hsl(h + 190, 75, 62), hsl(h + 20, 90, 78)); dot(g, 60 + v * 20, 420 - v * 12, 46, '#ffe28a'); for (let i = 0; i < 5; i++) cloud(g, ((rnd(i) * 460 - t * (12 + i * 7)) % 460 + 460) % 460 - 50, 60 + i * 95, 14 + rnd(i + 2) * 16);
      for (const [sp, y, l] of [[10, 540, 48], [26, 590, 36]]) { const pts = [[0, H]]; for (let x = 0; x <= W; x += 12) pts.push([x, y + Math.sin((x + t * sp) / 55) * 30]); pts.push([W, H]); poly(g, hsl(130 + v * 8, 45, l), pts); }
      const x = 180 + Math.sin(t * 0.7) * 60, y = 240 + Math.sin(t * 1.3) * 26;
      line(g, '#6b4a2a', 2, [[x - 55, y + 55], [x - 26, y + 140]]); line(g, '#6b4a2a', 2, [[x + 55, y + 55], [x + 26, y + 140]]);
      oval(g, x, y, 82, 92, hsl(h)); oval(g, x, y, 52, 92, hsl(h + 60, 85, 62)); oval(g, x, y, 22, 92, hsl(h + 120, 80, 66)); box(g, x - 30, y + 136, 60, 40, 8, '#a9713d'); dot(g, x, y + 132, 19, '#ffcf6b'); face(g, x, y + 129, 7, t);
    }],
    ['Sky Stories', 'Butterfly garden', ['Garden friends', 'Spring is here', 'The little wings', 'Flower dance', 'Honey morning', 'Colour play', 'A soft breeze', 'Bloom'], (g, t, h, v) => {
      sky(g, hsl(h + 170, 70, 74), hsl(h + 80, 60, 82)); dot(g, 295, 85, 36, '#ffe77a'); oval(g, 180, 670, 320, 140, hsl(105, 55, 45));
      for (let i = 0; i < 7; i++) { const x = 25 + i * 52, y = 500 + rnd(i + v) * 70, sway = Math.sin(t * 1.5 + i) * 8; line(g, '#2f7d3a', 5, [[x, 640], [x + sway, y]]); for (let p = 0; p < 6; p++) dot(g, x + sway + Math.cos(p + t * 0.3) * 17, y + Math.sin(p + t * 0.3) * 17, 12, hsl(h + i * 47)); dot(g, x + sway, y, 10, '#ffd23f'); }
      for (let i = 0; i < 4; i++) { const x = 180 + Math.sin(t * (0.5 + rnd(i) * 0.4) + i * 2) * 140, y = 260 + Math.cos(t * (0.7 + rnd(i + 4) * 0.3) + i + v) * 150, f = Math.abs(Math.sin(t * 10 + i)) * 0.75 + 0.25, c = hsl(h + 200 + i * 55, 80, 60); for (const d of [-1, 1]) { oval(g, x + d * 20 * f, y - 10, 22 * f, 20, c, d * 0.4); oval(g, x + d * 15 * f, y + 14, 15 * f, 14, c, -d * 0.4); } oval(g, x, y, 4, 22, '#2a1d4a'); }
    }],
    ['Coin Quest', 'Coin catcher', ['Catch the coins', 'Lucky day', 'Piggy power', 'Save a little', 'Golden rain', 'Treasure time', 'Quick paws', 'Full jar'], (g, t, h, v) => {
      sky(g, hsl(h + 240, 60, 24), hsl(h + 300, 60, 42)); stars(g, t, 30);
      const x = 180 + Math.sin(t * 1.7 + v) * 110;
      for (let i = 0; i < 11; i++) { const y = (t * (120 + rnd(i) * 110) + rnd(i + 11) * 520) % 520, cx = 25 + rnd(i + v * 3) * 310, w = Math.abs(Math.cos(t * 4 + i)) * 17 + 3; oval(g, cx, y, w, 20, '#ffbe2e'); oval(g, cx, y, w * 0.6, 13, '#ffe277'); }
      oval(g, 180, 655, 290, 110, hsl(h + 120, 40, 30));
      for (const d of [-1, 1]) { box(g, x + d * 28 - 10, 545, 20, 30 + Math.sin(t * 10) * d * 4, 8, '#e86a9a'); poly(g, '#e86a9a', [[x + d * 22, 468], [x + d * 52, 438], [x + d * 50, 488]]); }
      oval(g, x, 515, 66, 52, '#ff8fbd'); box(g, x - 22, 462, 44, 9, 4, '#a53a68'); oval(g, x, 528, 23, 17, '#ffb6d3'); dot(g, x - 8, 528, 4, '#a53a68'); dot(g, x + 8, 528, 4, '#a53a68'); face(g, x, 498, 15, t);
    }],
    ['Tiny City', 'Little train', ['All aboard', 'The mountain line', 'Choo choo!', 'Through the valley', 'Next station', 'Candy express', 'Slow journey', 'Last train'], (g, t, h, v) => {
      sky(g, hsl(h + 185, 70, 60), hsl(h + 40, 80, 82)); for (let i = 0; i < 5; i++) { const x = ((i * 150 - t * 14) % 600 + 600) % 600 - 120; poly(g, hsl(250 + v * 10, 30, 52), [[x - 110, 500], [x, 240 + rnd(i + v) * 90], [x + 110, 500]]); }
      g.fillStyle = hsl(110, 48, 44); g.fillRect(0, 480, W, 160); for (let i = 0; i < 7; i++) { const x = ((i * 80 - t * 60) % 560 + 560) % 560 - 80; box(g, x - 4, 450, 8, 34, 3, '#7a4b28'); dot(g, x, 438, 24, hsl(130 + i * 9, 55, 33)); }
      line(g, '#5a4630', 6, [[0, 560], [W, 560]]); for (let i = 0; i < 13; i++) box(g, ((i * 32 - t * 130) % 416 + 416) % 416 - 30, 558, 14, 18, 3, '#6d5236');
      const b = Math.sin(t * 13) * 1.5; [0, 1].forEach((i) => { const x = 20 + i * 92; box(g, x, 484 + b, 80, 54, 10, hsl(h + i * 90 + 100)); dot(g, x + 40, 506 + b, 15, '#fff3d6'); face(g, x + 40, 503 + b, 5.500, t + i); line(g, '#333', 4, [[x + 80, 525 + b], [x + 92, 525 + b]]); });
      box(g, 204, 472 + b, 112, 66, 14, hsl(h)); box(g, 210, 430 + b, 52, 60, 8, hsl(h + 30)); box(g, 220, 442 + b, 30, 24, 5, '#bfefff'); box(g, 280, 440 + b, 22, 38, 4, '#222'); poly(g, '#ffcc33', [[316, 515 + b], [345, 545 + b], [316, 545 + b]]);
      for (const x of [40, 80, 132, 172, 226, 262, 298]) { dot(g, x, 546, 14, '#1d1d28'); dot(g, x + Math.cos(t * 9) * 7, 546 + Math.sin(t * 9) * 7, 3, '#fff'); }
      for (let i = 0; i < 6; i++) { const k = (t * 0.7 + i / 6) % 1; dot(g, 291 - k * 190, 430 - k * 150, 10 + k * 26, `rgba(255,255,255,${0.85 * (1 - k)})`); }
    }],
    ['Comet Cartoons', 'Dino walk', ['Baby dino', 'Dino takes a walk', 'Volcano day', 'Stomp stomp', 'The green giant', 'Egg hunt', 'Long ago', 'Dino dreams'], (g, t, h, v) => {
      sky(g, hsl(h + 10, 80, 62), hsl(h + 50, 85, 80)); poly(g, '#6b4a5e', [[190, 500], [255, 270], [295, 270], [380, 500]]); for (let i = 0; i < 9; i++) { const k = (t * 0.6 + i / 9) % 1; dot(g, 275 + Math.sin(i * 4) * 55 * k, 265 - k * 150 + k * k * 90, 11 * (1 - k * 0.5), hsl(15 + i * 5, 95, 55)); }
      g.fillStyle = hsl(85 + v * 8, 45, 40); g.fillRect(0, 490, W, 150); for (let i = 0; i < 6; i++) { const x = ((i * 90 - t * 50) % 540 + 540) % 540 - 90; for (const d of [-1, 0, 1]) line(g, '#1f6b3a', 7, [[x, 540], [x + d * 24, 495 + Math.abs(d) * 14]]); }
      const s = Math.sin(t * 4), y = 410 + Math.abs(s) * -10, c = hsl(h + 110, 55, 45);
      line(g, c, 30, [[140, y + 60], [125 + s * 30, 535]]); line(g, c, 30, [[195, y + 60], [205 - s * 30, 535]]); poly(g, c, [[125, y], [35, y + 70 + s * 12], [135, y + 58]]);
      oval(g, 168, y + 28, 72, 54, c); line(g, c, 38, [[200, y + 10], [236, y - 70]]); oval(g, 252, y - 84, 48, 34, c); face(g, 258, y - 92, 12, t); for (let i = 0; i < 5; i++) poly(g, hsl(h + 30, 90, 60), [[108 + i * 24, y - 16 - (i % 4) * 4], [120 + i * 24, y - 48], [132 + i * 24, y - 18]]);
    }],
    ['Ocean Toons', 'Snow day', ['First snow', 'The kind snowman', 'Penguin friends', 'Winter night', 'Frosty hello', 'Ice party', 'Snowflakes', 'Warm scarf'], (g, t, h, v) => {
      sky(g, hsl(215 + v * 7, 55, 30), hsl(205, 65, 68)); oval(g, 60, 590, 230, 120, '#dcecff'); oval(g, 320, 620, 250, 130, '#f4f9ff');
      const w = Math.sin(t * 2) * 5; dot(g, 120 + w * 0.3, 480, 66, '#fff'); dot(g, 120 + w * 0.7, 394, 48, '#fff'); dot(g, 120 + w, 325, 35, '#fff'); face(g, 120 + w, 318, 11, t); poly(g, '#ff8a2b', [[120 + w, 328], [165 + w, 337], [120 + w, 340]]); box(g, 85 + w, 354, 72, 15, 7, hsl(h)); box(g, 135 + w, 362, 16, 52 + Math.sin(t * 5) * 4, 6, hsl(h)); line(g, '#6b4a2a', 5, [[165, 395], [210, 360 + Math.sin(t * 5) * 22]]);
      const x = 262 + Math.sin(t * 1.5) * 40, r = Math.sin(t * 8) * 0.1; oval(g, x, 500, 40, 58, '#1b2147', r); oval(g, x, 512, 27, 40, '#fff', r); face(g, x, 466, 9, t + 1); poly(g, '#ffae2b', [[x - 8, 476], [x + 8, 476], [x, 488]]); for (const d of [-1, 1]) oval(g, x + d * 17, 557, 15, 7, '#ffae2b');
      for (let i = 0; i < 70; i++) dot(g, (rnd(i) * W + Math.sin(t + i) * 18 + W) % W, (t * (25 + rnd(i + 5) * 55) + rnd(i + 8) * H) % H, 1 + rnd(i + 3) * 3, 'rgba(255,255,255,.9)');
    }],
  ];
  const paint = (cv, s, v, t) => { const g = cv.getContext('2d'); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); SCENES[s][3](g, t, s * 30 + v * 47, v); };

  const CLIPS = [['welcome', 'Welcome to Real Airdrop Intelligence'], ['points', 'How points work'], ['games', 'Play together'], ['trading', 'Practice trading']];
  const ITEMS = [];
  for (let v = 0; v < 8; v++) {
    SCENES.forEach(([channel, name, titles], s) => ITEMS.push({ id: `toon-${s}-${v}`, kind: 'toon', s, v, channel, title: titles[v], tag: name }));
    if (v < 4) ITEMS.splice(ITEMS.length - 8, 0, { id: CLIPS[v][0], kind: 'clip', channel: 'Real Airdrop Intelligence', title: CLIPS[v][1], tag: 'Guide' });
  }

  // ---------- what the person made, kept on this phone ----------
  const db = () => new Promise((ok, no) => { const q = indexedDB.open('airdrop-reels', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const run = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const tx = d.transaction('r', mode), q = fn(tx.objectStore('r')); tx.oncomplete = () => { d.close(); ok(q.result); }; tx.onerror = tx.onabort = () => { d.close(); no(tx.error); }; }); };
  let own = [];
  const load = async () => { try { own = (await run('readonly', (o) => o.getAll())).sort((a, b) => b.at - a.at).map((r) => ({ ...r, kind: 'mine', channel: 'My videos', title: r.text || 'My video' })); } catch { own = []; } };

  // ---------- cartoon music, made on the spot ----------
  let sound = false, audio = null, tune = 0;
  const quiet = () => { clearInterval(tune); tune = 0; };
  const music = (seed) => {
    quiet(); if (!sound) return;
    audio = audio || new AudioContext(); audio.resume(); let i = 0; const scale = [0, 2, 4, 7, 9, 12, 14, 16], base = 220 * 2 ** ((seed % 7) / 12);
    tune = setInterval(() => { const o = audio.createOscillator(), a = audio.createGain(), n = scale[Math.floor(rnd(seed * 13 + (i++ % 16)) * scale.length)], now = audio.currentTime; o.type = seed % 2 ? 'triangle' : 'sine'; o.frequency.value = base * 2 ** (n / 12); a.gain.setValueAtTime(0.09, now); a.gain.exponentialRampToValueAtTime(0.001, now + 0.24); o.connect(a).connect(audio.destination); o.start(now); o.stop(now + 0.26); }, 210 + (seed % 5) * 30);
  };

  // ---------- feed ----------
  let tab = 'all', seen = null, on = null, raf = 0;
  const shown = () => (tab === 'mine' ? own : tab === 'following' ? ITEMS.filter((x) => saved('airdrop-follows').includes(x.channel)) : [...own, ...ITEMS]);
  const find = (id) => own.find((x) => x.id === id) || ITEMS.find((x) => x.id === id);
  const reel = (x) => {
    const done = got('Watched video: ' + x.id), follows = saved('airdrop-follows').includes(x.channel), hue = x.kind === 'toon' ? x.s * 30 + x.v * 47 : 230;
    const stage = x.kind === 'clip' ? `<video src="clips/${x.id}.mp4" poster="clips/${x.id}.jpg" playsinline muted loop preload="none"></video>` : '';
    return `<article class="reel" data-clip="${x.id}" style="background:linear-gradient(165deg,${hsl(hue + 200, 60, 30)},${hsl(hue + 300, 55, 12)})">${stage}<p class="reel-text" translate="no"></p>
      <div class="reel-side"><button type="button" data-like="${x.id}" class="${saved('airdrop-likes').includes(x.id) ? 'on' : ''}" aria-label="Like"><span>♥</span><small>Like</small></button>
      ${x.kind === 'mine' ? `<button type="button" data-del="${x.id}" aria-label="Delete"><span>🗑</span><small>Delete</small></button>` : `<button type="button" data-share="1" aria-label="Share"><span>↗</span><small>Share</small></button>`}<button type="button" data-sound aria-label="Sound"><span>${sound ? '🔊' : '🔇'}</span><small>Sound</small></button></div>
      <div class="reel-info"><div class="who"><span translate="no">${x.channel}</span>${x.kind === 'toon' ? `<button type="button" data-follow="${x.channel}">${follows ? 'Following' : 'Follow'}</button>` : ''}</div><b ${x.kind === 'mine' ? 'translate="no"' : ''}>${esc(x.title)}</b><small data-reward>${x.kind === 'mine' ? 'Only on this phone' : done ? '✓ Reward collected today' : `Watch ${SECONDS} seconds: +${EACH} points`}</small><i></i></div></article>`;
  };
  const fill = () => {
    stop(); const feed = view.querySelector('.feed'); if (!feed) return;
    const list = shown();
    feed.innerHTML = list.map(reel).join('') || `<div class="reel-none"><p>${tab === 'mine' ? 'You have not made a video yet.' : 'Follow a channel to see it here.'}</p></div>`;
    feed.scrollTop = 0;
    seen = new IntersectionObserver((es) => { for (const e of es) { if (e.intersectionRatio > 0.6) start(e.target); else if (on?.el === e.target) stop(); } }, { root: feed, threshold: [0, 0.6, 1] });
    feed.querySelectorAll('.reel').forEach((a) => seen.observe(a));
  };
  const earned = () => { const s = view.querySelector('.earned'); if (s) s.textContent = `${total('Watched video')}/${DAY_CAP}`; };
  function stop() {
    cancelAnimationFrame(raf); quiet(); if (!on) return;
    on.media?.pause(); on.voice?.pause(); if (on.item.kind !== 'clip') { on.media?.remove(); on.cv?.remove(); }
    on.urls.forEach(URL.revokeObjectURL); on = null;
  }
  function start(el) {
    const item = find(el.dataset.clip); if (!item || on?.el === el) return; stop();
    const me = (on = { el, item, urls: [], time: 0, last: 0 }), url = (b) => { const u = URL.createObjectURL(b); me.urls.push(u); return u; };
    if (item.kind === 'clip') me.media = el.querySelector('video');
    else if (item.blob) { const v = document.createElement('video'); v.playsInline = true; v.src = url(item.blob); v.style.filter = item.filter || ''; v.addEventListener('loadedmetadata', () => { v.currentTime = item.from || 0; }); el.prepend(v); me.media = v; }
    else { me.cv = document.createElement('canvas'); me.cv.width = 540; me.cv.height = 960; me.cv.style.filter = item.filter || ''; el.prepend(me.cv); paint(me.cv, item.s, item.v, 0); }
    el.querySelector('.reel-text').textContent = item.kind === 'mine' ? item.text || '' : '';
    if (me.media) { me.media.muted = !sound || Boolean(item.voice); me.media.play().catch(() => {}); }
    if (item.voice) { me.voice = new Audio(url(item.voice)); me.voice.loop = true; me.voice.muted = !sound; me.voice.play().catch(() => {}); }
    else if (me.cv) music(item.s * 8 + item.v);
    raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    const me = on; if (!me) return; if (!me.el.isConnected) return stop(); raf = requestAnimationFrame(tick);
    const step = Math.min(0.25, me.last ? (now - me.last) / 1000 : 0); if (me.last && step < 0.032) return; me.last = now; if (document.hidden) return;
    const playing = me.cv || (me.media && !me.media.paused); if (!playing) return; me.time += step;
    if (me.cv) paint(me.cv, me.item.s, me.item.v, me.time);
    const m = me.media; if (m && me.item.kind === 'mine' && (m.ended || (me.item.to && m.currentTime >= me.item.to))) { m.currentTime = me.item.from || 0; m.play().catch(() => {}); if (me.voice) me.voice.currentTime = 0; }
    me.el.querySelector('.reel-info i').style.width = Math.min(100, (me.time / SECONDS) * 100) + '%';
    const key = 'Watched video: ' + me.item.id;
    if (me.item.kind !== 'mine' && me.time >= SECONDS && !got(key)) {
      const note = me.el.querySelector('[data-reward]');
      if (total('Watched video') >= DAY_CAP) note.textContent = 'Daily video points are complete';
      else { store.book(EACH, key); note.textContent = '✓ Reward collected today'; earned(); X.toast(`+${EACH} points`); }
    }
  }

  VIEWS.discover = () => `<div class="reels"><div class="reels-top">${[['all', 'For you'], ['following', 'Following'], ['mine', 'My videos']].map(([k, n]) => `<button type="button" data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}<button type="button" class="btn pri" data-create>＋ Create</button></div>
    <p class="small mut">🎬 Points from videos today: <b class="earned">${total('Watched video')}/${DAY_CAP}</b></p><div class="feed"></div></div>`;

  // ---------- create: upload or pick a cartoon, write on it, add your voice ----------
  const FILTERS = [['Normal', ''], ['Bright', 'brightness(1.2) saturate(1.3)'], ['Warm', 'sepia(.4) saturate(1.4)'], ['Cool', 'hue-rotate(35deg)'], ['Dream', 'saturate(1.8) contrast(.9) brightness(1.1)'], ['Black & white', 'grayscale(1)']];
  function create() {
    stop(); const d = { s: 0, v: 0, blob: null, voice: null, filter: '', from: 0, to: 0, text: '' };
    let rec = null, loop = 0, src = '', secs = 0, timer = 0;
    const el = document.createElement('div'); el.className = 'maker'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Create a video');
    el.innerHTML = `<header><b>Create a video</b><button type="button" data-x aria-label="Close">✕</button></header>
      <div class="stage"><canvas width="360" height="640"></canvas><video playsinline muted loop hidden></video><p class="reel-text" translate="no"></p></div>
      <label class="btn">📁 Upload from phone<input type="file" accept="video/*" hidden></label><p class="small mut">Animations and cartoons only, please. Up to 60 MB.</p>
      <label>Or pick a cartoon<select data-scene>${SCENES.map((s, i) => `<option value="${i}">${s[1]}</option>`).join('')}</select></label>
      <label>Style<select data-style>${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n - 1}">${n}</option>`).join('')}</select></label>
      <label>Text on the video<input type="text" maxlength="60" data-text></label>
      <label>Filter<select data-filter>${FILTERS.map(([n, f]) => `<option value="${f}">${n}</option>`).join('')}</select></label>
      <div class="trim" hidden><label>Start (seconds)<input type="number" min="0" step="0.5" value="0" data-from></label><label>End (seconds)<input type="number" min="0" step="0.5" data-to></label></div>
      <button type="button" class="btn" data-rec>🎙 Record your voice</button><audio controls hidden></audio>
      <button type="button" class="btn pri cta" data-save>Save video</button>`;
    document.body.append(el);
    const cv = el.querySelector('canvas'), vid = el.querySelector('video'), q = (s) => el.querySelector(s), t0 = performance.now();
    const draw = (now) => { loop = requestAnimationFrame(draw); if (!d.blob) paint(cv, d.s, d.v, Math.max(0, now - t0) / 1000); }; loop = requestAnimationFrame(draw);
    const micOff = () => { clearTimeout(timer); if (rec && rec.state !== 'inactive') rec.stop(); };
    const close = () => { cancelAnimationFrame(loop); micOff(); if (src) URL.revokeObjectURL(src); el.remove(); window.removeEventListener('hashchange', close); };
    window.addEventListener('hashchange', close);
    el.addEventListener('input', (e) => {
      const i = e.target, cartoon = () => { d.blob = null; cv.hidden = false; vid.hidden = true; vid.pause(); q('.trim').hidden = true; };
      if (i.type === 'file') { const f = i.files[0]; if (!f) return; if (!f.type.startsWith('video/') || f.size > 60e6) return X.toast('Choose a video up to 60 MB.'); d.blob = f; if (src) URL.revokeObjectURL(src); src = URL.createObjectURL(f); vid.src = src; vid.hidden = false; cv.hidden = true; q('.trim').hidden = false; vid.onloadedmetadata = () => { secs = vid.duration; d.from = 0; d.to = 0; q('[data-from]').value = 0; q('[data-to]').value = Number.isFinite(secs) ? secs.toFixed(1) : ''; }; vid.play().catch(() => {}); }
      else if (i.matches('[data-scene]')) { d.s = +i.value; cartoon(); }
      else if (i.matches('[data-style]')) { d.v = +i.value; cartoon(); }
      else if (i.matches('[data-text]')) { d.text = i.value.trim(); q('.reel-text').textContent = d.text; }
      else if (i.matches('[data-filter]')) { d.filter = i.value; cv.style.filter = vid.style.filter = i.value; }
      else if (i.matches('[data-from]')) { d.from = Math.max(0, +i.value || 0); vid.currentTime = d.from; }
      else if (i.matches('[data-to]')) d.to = +i.value > d.from && +i.value < secs ? +i.value : 0;
    });
    vid.addEventListener('timeupdate', () => { if (d.to && vid.currentTime >= d.to) vid.currentTime = d.from; });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-x]')) return close();
      const mic = e.target.closest('[data-rec]');
      if (mic) {
        if (rec && rec.state === 'recording') return micOff();
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [];
          if (!el.isConnected) return stream.getTracks().forEach((t) => t.stop());
          rec = new MediaRecorder(stream); rec.ondataavailable = (ev) => parts.push(ev.data);
          rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); d.voice = new Blob(parts, { type: rec.mimeType }); const a = q('audio'); a.src = URL.createObjectURL(d.voice); a.hidden = false; mic.textContent = '🎙 Record again'; };
          rec.start(); mic.textContent = '⏹ Stop recording'; timer = setTimeout(micOff, 30000);
        } catch { X.toast('Allow the microphone to record your voice.'); }
        return;
      }
      if (e.target.closest('[data-save]')) {
        if (rec && rec.state === 'recording') return X.toast('Stop the recording first.');
        try { await run('readwrite', (o) => o.put({ id: 'my-' + Date.now(), at: Date.now(), ...d })); } catch { return X.toast('Could not save. The phone may be full.'); }
        close(); tab = 'mine'; await load(); X.render ? X.render() : location.reload(); X.toast('Video saved.');
      }
    });
  }

  view.addEventListener('click', async (e) => {
    const t = (s) => e.target.closest(s); if (!t('.reels')) return;
    const like = t('[data-like]'), follow = t('[data-follow]'), del = t('[data-del]'), tabbed = t('[data-tab]');
    if (tabbed) { tab = tabbed.dataset.tab; view.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === tabbed)); fill(); }
    else if (t('[data-create]')) create();
    else if (like) { const id = like.dataset.like, added = flip('airdrop-likes', id); like.classList.toggle('on', added); const key = 'Liked video: ' + id; if (added && !id.startsWith('my-') && !X.S.ledger.some((l) => l.reason === key) && total('Liked video') < LIKE_CAP) { store.book(2, key); X.toast('+2 points'); } }
    else if (follow) { const name = follow.dataset.follow, added = flip('airdrop-follows', name); view.querySelectorAll('[data-follow]').forEach((b) => { if (b.dataset.follow === name) b.textContent = added ? 'Following' : 'Follow'; }); }
    else if (del) { if (!confirm('Delete this video from your phone?')) return; stop(); await run('readwrite', (o) => o.delete(del.dataset.del)); await load(); fill(); }
    else if (t('[data-share]')) { const url = (window.SITE_URL || location.origin + location.pathname) + '#discover'; if (navigator.share) navigator.share({ title: 'Real Airdrop Intelligence', url }).catch(() => {}); else navigator.clipboard?.writeText(url).then(() => X.toast('Link copied.')); }
    else if (t('[data-sound]') || t('.reel')) {
      sound = !sound; view.querySelectorAll('[data-sound] span').forEach((s) => (s.textContent = sound ? '🔊' : '🔇'));
      if (!on) return; if (on.media) { on.media.muted = !sound || Boolean(on.item.voice); on.media.play().catch(() => {}); } if (on.voice) { on.voice.muted = !sound; on.voice.play().catch(() => {}); } else if (on.cv) music(on.item.s * 8 + on.item.v);
    }
  });

  new MutationObserver(() => {
    const feed = view.querySelector('.reels .feed');
    if (!feed) { stop(); seen?.disconnect(); return; }
    if (!feed.dataset.ready) { feed.dataset.ready = 1; load().then(() => { if (feed.isConnected) { seen?.disconnect(); fill(); } }); }
  }).observe(view, { childList: true });
});
