// Pages that belong together behave as one, unfinished areas say so, there is a daily streak.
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

  // ---------- after every page change ----------
  new MutationObserver(() => {
    const route = document.body.dataset.route, hub = HUBS.find((h) => h.some(([r]) => r === route));
    if (hub && !view.querySelector('.hubbar')) {
      const note = view.querySelector(':scope > .prev-note');
      const bar = document.createElement('nav'); bar.className = 'hubbar'; bar.innerHTML = hub.filter(([r]) => !X.S.hidden.includes(r) && VIEWS[r]).map(([r, n]) => `<a href="#${r}" class="${r === route ? 'on' : ''}">${n}</a>`).join('');
      if (note) note.after(bar); else view.prepend(bar);
    }
    view.querySelectorAll('a[href^="#"]').forEach((a) => a.classList.toggle('is-soon', SOON.includes(a.getAttribute('href').slice(1))));
    
  }).observe(view, { childList: true });
});
