// One points balance for the whole app: earned by tasks and wins, spent on game entry, convertible to coins.
// Points and coins have no cash value. Cash-out is not built.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, store } = X;
  if (!store.book) return; // the live server keeps its own records
  const RATE = 100, STEP = 1000; // 1000 points become 10 coins
  const today = () => new Date().toISOString().slice(0, 10);
  const balance = () => X.points();
  const has = (reason, day) => X.S.ledger.some((l) => l.reason === reason && (!day || new Date(l.at).toISOString().slice(0, 10) === day));
  if (!has('Welcome points')) store.book(500, 'Welcome points');
  Object.assign(window.Arena.coins, {
    get: balance,
    add: (n, reason = 'Game') => n && store.book(Math.round(n), reason),
    canClaim: () => balance() < 100 && !has('Free daily points', today()),
    claim() { if (!this.canClaim()) return false; store.book(100, 'Free daily points'); return true; },
    wonToday: () => X.S.ledger.filter((l) => l.reason === 'Win against computer' && new Date(l.at).toISOString().slice(0, 10) === today()).reduce((a, l) => a + l.points, 0),
  });
  VIEWS.convert = () => {
    const p = balance(), most = Math.floor(p / STEP) * STEP, history = X.S.ledger.filter((l) => l.reason === 'Converted to coins').slice(-6).reverse();
    return X.head('Convert', '<a class="btn" href="#points">History</a>')
      + X.card(`<div class="mk-bank"><div><small>Your points</small><b>${X.num(p)}</b></div><div><small>Your coins</small><b>${X.num(store.coins())}</b></div><div><small>Rate</small><span>${X.num(STEP)} = ${STEP / RATE}</span></div></div>`)
      + X.card(`<h2>Points to coins</h2><label for="cv">Points to convert (steps of ${X.num(STEP)})</label><input id="cv" type="number" inputmode="numeric" step="${STEP}" min="${STEP}" value="${most || STEP}" data-rate="${RATE}">
        <p class="cv-out">You get <b id="cv-out">${(most || STEP) / RATE}</b> coins</p>${X.act('convert', '', 'Convert now', 'pri cta', !most)}${most ? '' : `<p class="small mut">You need at least ${X.num(STEP)} points. Earn them from tasks and games.</p>`}`)
      + X.card('<h2>Cash out</h2><p class="mut">Not open yet. Coins have no cash value today.</p><button type="button" class="btn" disabled>Coming soon</button>')
      + (history.length ? X.card('<h2>Recent conversions</h2>' + X.kv(history.map((l) => [X.when(l.at), `${X.num(-l.points)} points → ${-l.points / RATE} coins`]))) : '');
  };
  X.A.convert = () => {
    const n = +document.querySelector('#cv').value;
    if (!(n >= STEP) || n % STEP) throw new Error(`Enter a multiple of ${STEP}.`);
    if (n > balance()) throw new Error('Not enough points.');
    store.convert(n, n / RATE); X.toast(`Converted to ${n / RATE} coins.`);
  };
  document.addEventListener('input', (e) => { if (e.target.id === 'cv') document.querySelector('#cv-out').textContent = Math.floor(+e.target.value / STEP) * (STEP / RATE); });
  // a way in from the wallet and the point centre
  const view = document.getElementById('view');
  new MutationObserver(() => {
    const route = document.body.dataset.route, at = view.querySelector('.walletpg .head, .pointpg .head');
    if ((route === 'wallet' || route === 'points') && at && !view.querySelector('.cv-door')) at.insertAdjacentHTML('afterend', `<a class="card cv-door" href="#convert"><b>⭐ ${X.num(balance())} points · 🪙 ${X.num(store.coins())} coins</b><span>Convert points to coins →</span></a>`);
  }).observe(view, { childList: true });
});
