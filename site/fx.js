// Background: parachutes carrying the four coins. Each is drawn once, then the browser only moves the picture,
// so there is no script running every frame.
(() => {
  const box = document.getElementById('fx');
  const load = (n) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = 'img/' + n; });
  function sprite(coin) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), s = 30; c.width = 96; c.height = 132; const x = 48, y = 48;
    const q = g.createLinearGradient(3, 0, 93, 0); q.addColorStop(0, '#38e1ff'); q.addColorStop(1, '#8a5cff'); g.fillStyle = q; g.strokeStyle = '#9feaff'; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, s * 1.5, Math.PI, 0); g.quadraticCurveTo(x + s, y - s * 0.35, x + s * 0.5, y); g.quadraticCurveTo(x, y - s * 0.35, x - s * 0.5, y); g.quadraticCurveTo(x - s, y - s * 0.35, x - s * 1.5, y); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - s * 1.5, y); g.lineTo(x, y + s * 1.8); g.lineTo(x + s * 1.5, y); g.moveTo(x - s * 0.5, y); g.lineTo(x, y + s * 1.8); g.lineTo(x + s * 0.5, y); g.stroke();
    if (coin) g.drawImage(coin, x - s, y + s * 0.9, s * 2, s * 2);
    return c.toDataURL();
  }
  Promise.all(['gram.png', 'not.png', 'dogs.png', 'coin-next.svg'].map(load)).then((coins) => {
    const sprites = coins.map(sprite);
    box.replaceChildren(...[4, 72, 38, 86, 18, 56].map((left, i) => {
      const img = document.createElement('img'); img.src = sprites[i % 4]; img.alt = '';
      img.style.cssText = `left:${left}%;width:${30 + (i % 3) * 7}px;animation-duration:${26 + (i % 3) * 7}s;animation-delay:-${i * 5 + 2}s`;
      return img;
    }));
  });
  // Decorative animation pauses while it is off screen; sections rise into view as they are scrolled to.
  const rest = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('paused', !e.isIntersecting)), { rootMargin: '80px' });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
  window.reveal = () => { document.querySelectorAll('.rv:not(.in)').forEach((n) => io.observe(n)); rest.disconnect(); document.querySelectorAll('#view .hero2, #view .illus, #view .marq, #view .media, #view .socials, #view .mast, #view .mimg').forEach((n) => rest.observe(n)); };
})();
