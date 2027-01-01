// Living background: a blockchain network with data pulses, rising crypto particles and coin airdrops.
(() => {
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('calm');
  const c = document.getElementById('fx'), g = c.getContext('2d');
  // Phones and small or low-memory devices animate at a lighter rate and pause while scrolling, so scrolling stays smooth.
  const light = () => window.matchMedia('(pointer: coarse), (max-width: 900px)').matches || (navigator.deviceMemory || 8) <= 4;
  let scrolled = 0;
  addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });
  const coins = ['gram.png', 'not.png', 'dogs.png', 'coin-next.svg'].map((n) => { const i = new Image(); i.src = 'img/' + n; return i; });
  // A parachute carrying one of the four coins; shared with the hero.
  window.airdrop = (ctx, x, y, s, k, alpha) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineWidth = 1.2; ctx.strokeStyle = '#9feaff';
    const q = ctx.createLinearGradient(x - s * 1.5, y - s * 1.5, x + s * 1.5, y); q.addColorStop(0, '#38e1ff'); q.addColorStop(1, '#8a5cff'); ctx.fillStyle = q;
    ctx.beginPath(); ctx.arc(x, y, s * 1.5, Math.PI, 0); ctx.quadraticCurveTo(x + s, y - s * 0.35, x + s * 0.5, y); ctx.quadraticCurveTo(x, y - s * 0.35, x - s * 0.5, y); ctx.quadraticCurveTo(x - s, y - s * 0.35, x - s * 1.5, y); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - s * 1.5, y); ctx.lineTo(x, y + s * 1.8); ctx.lineTo(x + s * 1.5, y); ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x, y + s * 1.8); ctx.lineTo(x + s * 0.5, y); ctx.stroke();
    if (coins[k].complete && coins[k].naturalWidth) ctx.drawImage(coins[k], x - s, y + s * 1.6, s * 2, s * 2);
    ctx.restore();
  };
  let W, H, nodes, pulses, bits, drops, last = 0;
  const R = (a, b) => a + Math.random() * (b - a);
  function size() {
    const d = Math.min(window.devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight;
    c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    const n = W < 700 ? 22 : 60;
    nodes = Array.from({ length: n }, () => ({ x: R(0, W), y: R(0, H), vx: R(-.12, .12), vy: R(-.12, .12), z: R(.4, 1) }));
    bits = Array.from({ length: W < 700 ? 26 : 55 }, () => ({ x: R(0, W), y: R(0, H), v: R(.15, .6), r: R(.6, 1.8) }));
    drops = Array.from({ length: W < 700 ? 8 : 12 }, (_, i) => ({ x: ((i + R(.1, .9)) / (W < 700 ? 8 : 12)) * W, y: R(0, H), v: R(.25, .55), s: R(9, 15), k: i % 4, p: R(0, 6) }));
    pulses = [];
  }
  function frame(t) {
    const busy = scrolled && t - scrolled < 200 || document.body.classList.contains('playing') || !!document.getElementById('bg-room') || document.body.dataset.route === 'discover';
    if (!document.hidden && !busy && t - last > (light() ? 66 : 40)) { last = t; draw(t, still()); }
    if (!still()) requestAnimationFrame(frame);
  }
  function draw(t, calm) {
    g.clearRect(0, 0, W, H);
    const lift = (scrollY * .12) % H;
    for (const [x, y, r, col] of [[W * (.15 + .1 * Math.sin(t / 9000)), H * .2, W * .45 + 180, '56,225,255'], [W * (.85 + .08 * Math.cos(t / 11000)), H * .75, W * .4 + 200, '123,92,255']]) {
      const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},.13)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H);
    }
    const P = nodes.map((n) => { const pace = light() ? 1.8 : 1; if (!calm) { n.x = (n.x + n.vx * pace + W) % W; n.y = (n.y + n.vy * pace + H) % H; } return { x: n.x, y: (n.y - lift * n.z + H * 2) % H, z: n.z }; });
    const links = [];
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
      if (d < 130) { g.strokeStyle = `rgba(110,170,255,${.22 * (1 - d / 130)})`; g.beginPath(); g.moveTo(P[i].x, P[i].y); g.lineTo(P[j].x, P[j].y); g.stroke(); links.push([i, j]); }
    }
    if (!calm && links.length && pulses.length < 9 && Math.random() < .12) { const l = links[(Math.random() * links.length) | 0]; pulses.push({ a: l[0], b: l[1], k: 0 }); }
    pulses = pulses.filter((p) => (p.k += .025) < 1);
    for (const p of pulses) { const a = P[p.a], b = P[p.b]; if (!a || !b) continue; g.fillStyle = '#7ff0ff'; g.shadowColor = '#38e1ff'; g.shadowBlur = 10; g.beginPath(); g.arc(a.x + (b.x - a.x) * p.k, a.y + (b.y - a.y) * p.k, 2, 0, 7); g.fill(); g.shadowBlur = 0; }
    for (const n of P) { g.fillStyle = `rgba(150,200,255,${.35 + .4 * n.z})`; g.fillRect(n.x - 1.5, n.y - 1.5, 3 * n.z, 3 * n.z); }
    for (const b of bits) { if (!calm) b.y = (b.y - b.v * (light() ? 1.8 : 1) + H) % H; g.fillStyle = 'rgba(123,92,255,.55)'; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
    for (const d of drops) {
      if (!calm) { d.y -= d.v * (light() ? 1.8 : 1); if (d.y < -70) { d.y = H + 40; d.x = R(0, W); } }
      window.airdrop(g, d.x + Math.sin(t / 1400 + d.p) * 14, d.y, d.s, d.k, .7);
    }
  }
  // Phone browsers fire resize whenever the address bar slides, so only a width change rebuilds the scene.
  let width = 0;
  const refit = () => { if (innerWidth === width && light()) return; width = innerWidth; size(); draw(0, true); };
  refit(); addEventListener('resize', refit);
  coins[2].onload = () => draw(0, true);
  if (!still()) requestAnimationFrame(frame);
  // Decorative animation pauses while it is off screen.
  const rest = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('paused', !e.isIntersecting)), { rootMargin: '80px' });
  // sections rise into view as they are scrolled to
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .08 });
  window.reveal = () => { document.querySelectorAll('.rv:not(.in)').forEach((n) => io.observe(n)); rest.disconnect(); document.querySelectorAll('#view .hero2, #view .illus, #view .marq, #view .media, #view .socials, #view .mast, #view .mimg').forEach((n) => rest.observe(n)); };
})();
