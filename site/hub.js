// Pages that belong together behave as one, unfinished areas say so, the home hero is livelier,
// there is a daily streak, and the video feed shows the app's own clips.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, store } = X, view = document.getElementById('view');
  const SOON = window.SOON || (window.SOON = ['studio', 'market', 'coin']);
  const HUBS = [[['tasks', 'Tasks'], ['missions', 'Missions'], ['points', 'Points'], ['convert', 'Convert']], [['airdrops', 'Weekly'], ['slots', 'Slots'], ['campaigns', 'Campaigns']]];
  const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
  const got = (reason, today) => X.S.ledger.some((l) => l.reason === reason && (!today || day(l.at) === day()));

  for (const r of SOON) if (VIEWS[r]) VIEWS[r] = () => `<div class="soonpg"><span>⏳</span><h1>Coming soon</h1><p class="mut">This part is not open yet.</p><a class="btn pri" href="#home">Back to home</a></div>`;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a || !SOON.includes(a.getAttribute('href').slice(1).split('?')[0])) return;
    e.preventDefault(); X.toast('Coming soon');
  }, true);

  // ---------- daily streak ----------
  const streak = () => { const days = new Set(X.S.ledger.filter((l) => l.reason === 'Daily streak').map((l) => day(l.at))); let n = 0; for (let t = Date.now() - (days.has(day()) ? 0 : 864e5); days.has(day(t)); t -= 864e5) n++; return { n, today: days.has(day()) }; };
  A.streak = () => { const s = streak(); if (s.today) return 'keep'; const reward = 10 * Math.min(7, s.n + 1); store.book(reward, 'Daily streak'); X.toast(`+${reward} points`); };
  const daily = () => {
    const s = streak(), done = s.n % 7 || (s.n ? 7 : 0);
    return `<section class="card streak"><div class="row between"><h2>🔥 Daily reward</h2><span class="pill wait">${X.num(X.points())} points</span></div>
      <div class="days">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<div class="${i <= done ? 'on' : i === done + 1 && !s.today ? 'next' : ''}"><small>Day ${i}</small><b>+${i * 10}</b></div>`).join('')}</div>
      ${s.today ? '<p class="small mut">Claimed today. Come back tomorrow.</p>' : X.act('streak', '', 'Claim today’s reward', 'pri cta')}</section>`;
  };
  const quick = () => `<div class="quick">${[['games', 'Play games', '🎮', '#ff7ac8'], ['discover', 'Watch videos', '🎬', '#43f5a8'], ['tasks', 'Earn points', '⭐', '#ffc857'], ['markets', 'Practice trade', '📈', '#38e1ff']].map(([r, n, i, c]) => `<a href="#${r}" style="--c:${c}"><i>${i}</i><b>${n}</b></a>`).join('')}</div>`;
  const home = VIEWS.home;
  VIEWS.home = () => {
    const page = home(), at = page.indexOf('</section>', page.indexOf('class="hero2"')) + 10;
    return page.slice(0, at) + quick() + (store.book ? daily() : '') + page.slice(at);
  };

  // ---------- hero effects: tilted orbit rings, energy under the robot, parachute drops ----------
  let raf = 0;
  function effects() {
    cancelAnimationFrame(raf);
    const box = view.querySelector('.hero2 .botwrap'); if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'); cv.className = 'herofx'; box.prepend(cv);
    const g = cv.getContext('2d'), drops = Array.from({ length: 7 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.7, c: ['#ffc857', '#38e1ff', '#ff7ac8', '#43f5a8'][i % 4] }));
    let last = 0;
    const draw = (now) => {
      if (!cv.isConnected) return;
      raf = requestAnimationFrame(draw);
      if (now - last < 40 || document.hidden) return; last = now;
      const w = box.clientWidth, h = box.clientHeight, d = Math.min(2, devicePixelRatio || 1), t = now / 1000;
      if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
      const cx = w / 2;
      for (let i = 0; i < 3; i++) { const k = (t * 0.45 + i / 3) % 1; g.strokeStyle = `rgba(80,200,255,${0.75 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, h - 14, w * (0.14 + 0.34 * k), 10 + 14 * k, 0, 0, 7); g.stroke(); }
      for (const [tilt, rx, col, speed] of [[-0.35, 0.47, '80,225,255', 1.1], [0.35, 0.44, '190,130,255', -0.8]]) {
        g.strokeStyle = `rgba(${col},.35)`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, h * 0.47, w * rx, h * 0.14, tilt, 0, 7); g.stroke();
        for (let i = 0; i < 14; i++) { const a = t * speed - i * 0.07, x = Math.cos(a) * w * rx, y = Math.sin(a) * h * 0.14; g.fillStyle = `rgba(${col},${1 - i / 14})`; g.beginPath(); g.arc(cx + x * Math.cos(tilt) - y * Math.sin(tilt), h * 0.47 + x * Math.sin(tilt) + y * Math.cos(tilt), 3.4 * (1 - i / 16), 0, 7); g.fill(); }
      }
      for (const p of drops) {
        const y = ((p.y + t * 0.05 * p.s) % 1) * (h + 40) - 20, x = p.x * w + Math.sin(t + p.y * 9) * 12, s = 9 * p.s;
        g.strokeStyle = g.fillStyle = p.c; g.beginPath(); g.arc(x, y, s, Math.PI, 0); g.fill(); g.lineWidth = 1; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y + s * 1.5); g.lineTo(x + s, y); g.stroke(); g.fillRect(x - s * 0.3, y + s * 1.35, s * 0.6, s * 0.6);
      }
    };
    raf = requestAnimationFrame(draw);
  }

  // ---------- video feed (the app's own clips; uploads arrive with the server) ----------
  const CLIPS = [['welcome', 'Welcome to Real Airdrop Intelligence'], ['points', 'How points work'], ['games', 'Play together'], ['trading', 'Practice trading']];
  const liked = () => { try { return JSON.parse(localStorage.getItem('airdrop-likes')) || []; } catch { return []; } };
  let seen = null;
  if (store.book && store.mode === 'preview') VIEWS.discover = () => `<div class="feed">${CLIPS.map(([id, title]) => `<article class="reel" data-clip="${id}"><video src="clips/${id}.mp4" poster="clips/${id}.jpg" playsinline muted loop preload="metadata" aria-label="${title}"></video>
      <div class="reel-side"><button type="button" data-like="${id}" class="${liked().includes(id) ? 'on' : ''}" aria-label="Like"><span>♥</span><small>Like</small></button><button type="button" data-share="${id}" aria-label="Share"><span>↗</span><small>Share</small></button></div>
      <div class="reel-info"><b>${title}</b><small data-reward="${id}">${got('Watched video: ' + id, true) ? '✓ Reward collected today' : 'Watch to the end: +5 points'}</small><i></i></div></article>`).join('')}</div>`;
  function watch() {
    seen?.disconnect(); seen = null;
    const vids = view.querySelectorAll('.reel video'); if (!vids.length) return;
    seen = new IntersectionObserver((list) => { for (const e of list) { if (e.intersectionRatio > 0.6) e.target.play().catch(() => {}); else e.target.pause(); } }, { threshold: [0, 0.6, 1] });
    vids.forEach((v) => {
      seen.observe(v); const id = v.closest('.reel').dataset.clip; let watched = 0, prev = 0;
      v.addEventListener('timeupdate', () => {
        const step = v.currentTime - prev; prev = v.currentTime; if (step > 0 && step < 1) watched += step; // skipping ahead does not count
        v.closest('.reel').querySelector('.reel-info i').style.width = (v.currentTime / v.duration) * 100 + '%';
        if (watched > v.duration * 0.9 && !got('Watched video: ' + id, true)) { store.book(5, 'Watched video: ' + id); v.closest('.reel').querySelector('[data-reward]').textContent = '✓ Reward collected today'; X.toast('+5 points'); }
      });
    });
  }
  view.addEventListener('click', (e) => {
    const like = e.target.closest('[data-like]'), share = e.target.closest('[data-share]'), video = e.target.closest('.reel video');
    if (like) { const id = like.dataset.like, all = liked(), i = all.indexOf(id); if (i < 0) all.push(id); else all.splice(i, 1); localStorage.setItem('airdrop-likes', JSON.stringify(all)); like.classList.toggle('on', i < 0); if (i < 0 && !got('Liked video: ' + id)) { store.book(2, 'Liked video: ' + id); X.toast('+2 points'); } }
    else if (share) { const url = 'https://meerjohn.github.io/real-airdrop-intelligenc/#discover'; if (navigator.share) navigator.share({ title: 'Real Airdrop Intelligence', url }).catch(() => {}); else navigator.clipboard?.writeText(url).then(() => X.toast('Link copied.')); }
    else if (video) { video.muted = !video.muted; video.play().catch(() => {}); }
  });

  // ---------- after every page change ----------
  new MutationObserver(() => {
    const route = document.body.dataset.route, hub = HUBS.find((h) => h.some(([r]) => r === route));
    if (hub && !view.querySelector('.hubbar')) {
      const note = view.querySelector(':scope > .prev-note');
      const bar = document.createElement('nav'); bar.className = 'hubbar'; bar.innerHTML = hub.filter(([r]) => !X.S.hidden.includes(r) && VIEWS[r]).map(([r, n]) => `<a href="#${r}" class="${r === route ? 'on' : ''}">${n}</a>`).join('');
      if (note) note.after(bar); else view.prepend(bar);
    }
    view.querySelectorAll('a[href^="#"]').forEach((a) => a.classList.toggle('is-soon', SOON.includes(a.getAttribute('href').slice(1))));
    effects(); watch();
  }).observe(view, { childList: true });
});
