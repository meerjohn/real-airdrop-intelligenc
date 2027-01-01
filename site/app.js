(async () => {
const E = window.AirdropEngine, R = window.AirdropTasks, ls = window.ls;
const store = await window.makeStore(); let S = await store.state();
let installer = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => Number(n).toLocaleString('en-GB');
const when = (t) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { convert: 'M4 8h13l-3-3M20 16H7l3 3', markets: 'M4 19V5M4 19h16M7 15l4-5 3 3 5-7', campaigns: 'M4 5h16v4H4zM4 11h16v8H4zM8 15h6', discover: 'M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2zM10 8l6 4-6 4z', points: 'M12 3l2.6 5.6 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z', install: 'M12 3v12M7 10l5 5 5-5M5 21h14', home: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z', about: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01', airdrops: 'M3 11a9 7 0 0118 0zM3 11l7 8M21 11l-7 8M9 19h6v3H9z', slots: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-4v4M17 14h.01', games: 'M7 8h10a5 5 0 014 8c-2 3-4 0-6-1H9c-2 1-4 4-6 1a5 5 0 014-8zM8 10v4M6 12h4M16 11h.01M18 13h.01', studio: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4', market: 'M4 9l1-5h14l1 5M4 9h16M5 9v11h14V9M9 20v-6h6v6', missions: 'M5 21V4M5 4h12l-2 4 2 4H5', profile: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', roadmap: 'M5 19h9a4 4 0 000-8H9a4 4 0 010-8h9M5 19a2 2 0 11-.01 0M19 3a2 2 0 11-.01 0', community: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 100-6M17 14a6 6 0 014 6', faq: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 114 2c-1 .7-1.500 1.200-1.500 2.500M12 17h.01', support: 'M4 14v-2a8 8 0 0116 0v2M4 14h3v5H5a1 1 0 01-1-1zM20 14h-3v5h2a1 1 0 001-1z', coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 8v8M8 12h8', admin: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z' };
const NAV = [['home', 'Home'], ['discover', 'Discover'], ['campaigns', 'Campaigns'], ['about', 'About'], ['airdrops', 'Weekly Airdrops'], ['slots', 'Slots'], ['tasks', 'Tasks Center'], ['markets', 'Live Markets'], ['convert', 'Convert Points'], ['wallet', 'Wallet'], ['points', 'Point Center'], ['games', 'Games'], ['studio', 'NFT Studio'], ['market', 'Marketplace'], ['missions', 'Missions'], ['profile', 'Profile'], ['roadmap', 'Roadmap'], ['community', 'Community'], ['faq', 'FAQ'], ['support', 'Support'], ['install', 'Install app'], ['coin', 'Coming Soon']];
const LOCKED = ['home', 'profile', 'support', 'install', 'admin', 'account', 'confirm', 'reset', 'member', 'notifications', 'campaign', 'myrewards', 'privacy', 'terms', 'risk'];
let route = 'home', tab = {}, open = 'x';
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 3800); };
const act = (name, arg, label, cls = '', off = false) => `<button type="button" class="btn ${cls}" data-act="${name}" data-arg="${esc(arg)}" ${off ? 'disabled' : ''}>${label}</button>`;
const card = (body, cls = '') => `<section class="card ${cls}">${body}</section>`;
const head = (t, right = '') => `<div class="head"><h1>${t}</h1>${right}</div>`;
const kv = (rows) => rows.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`).join('');
const ul = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const tabs = (key, names) => `<div class="tabs">${names.map((n, i) => act('tab', key + ':' + i, n, (tab[key] || 0) === i ? 'on' : '')).join('')}</div>`;
const coins = `<span class="coins"><img src="img/gram.png" alt="GRAM"><img src="img/not.png" alt="NOT"><img src="img/dogs.png" alt="DOGS"></span>`;
const points = () => R.total(S.ledger);
const current = () => S.visible.find((s) => s.status === 'open');
const bar = (s) => `<div class="bar"><i style="width:${(s.filled / s.capacity) * 100}%"></i></div>`;
const weekLeft = () => { const d = new Date(); const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (8 - (d.getUTCDay() || 7))); let s = Math.floor((end - d) / 1000); const dd = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return `${dd}d ${h}h ${m}m ${s % 60}s`; };
const gram = (nano) => (Number(nano) / 1e9).toLocaleString('en-GB', { maximumFractionDigits: 4 }) + ' GRAM';
const feeText = () => (S.payment?.feeNano ? gram(S.payment.feeNano) : '5 GRAM');
const seatRing = (s) => `<div class="ring" style="--p:${(s.filled / s.capacity) * 100}" role="img" aria-label="${num(s.filled)} of ${num(s.capacity)} seats taken"><div><b>${Math.floor((s.filled / s.capacity) * 100)}%</b><span>filled</span></div></div>`;
function slotTile(s) {
  const mine = S.entries.find((e) => e.slot === s.number), isOpen = s.status === 'open';
  return `<article class="slot ${isOpen ? '' : 'full'}">${seatRing(s)}<h3>${E.slotId(s.number)}</h3><span class="pill ${isOpen ? 'ok' : 'off'}">${isOpen ? 'OPEN' : 'FULL'}</span>
  <p class="left"><b>${num(s.capacity - s.filled)}</b> seats left</p>${mine ? `<span class="mine">Your entry ${mine.entry}</span>` : ''}
  <div class="row">${act('view', s.number, 'View')}${mine ? act('ticket', mine.code, 'Ticket', 'gold') : act('join', s.number, 'Join Slot', 'pri' + (isOpen ? ' cta' : ''), !isOpen)}</div></article>`;
}
const ticket = (e) => `<article class="eticket"><div class="et-top"><b class="pill wait">${e.walletVerified ? 'E-PASS' : 'PREVIEW TEST TICKET · NO PAYMENT MADE'}</b><img src="img/emblem.png" alt=""></div>
  <p class="et-code">${esc(e.code)}</p><div class="et-body">${kv([['Campaign ID', e.campaign], ['Slot', e.slotId], ['Entry number', e.entry], ['Wallet verification', e.walletVerified ? 'Verified' : 'Not verified (test wallet)'], ['Registered', when(e.registeredAt)], ['Payment transaction', esc(S.payments.find((x) => x.code === e.code)?.txHash || (e.walletVerified ? '—' : 'None (test)'))]])}</div></article>`;
const listings = () => [['Orbit Core', 'Art', 0], ['Signal Halo', 'Collectible', 1], ['Prism Gate', 'Pass artwork', 2], ['Node Crown', 'Art', 3], ['Aurora Key', 'Collectible', 1], ['Vector Bloom', 'Art', 2]];
const art = (i, hue = 0, rot = 0) => `<div class="art" style="filter:hue-rotate(${hue}deg)"><svg viewBox="0 0 200 200" fill="none" stroke="${['#8fe3ff', '#ffd98a', '#7dffd0', '#d6a8ff'][i % 4]}" stroke-width="4" style="transform:rotate(${rot}deg)">${['<path d="M100 38l54 31v62l-54 31-54-31V69z"/><path d="M100 70l27 15v30l-27 15-27-15V85z"/>', '<circle cx="100" cy="100" r="56"/><ellipse cx="100" cy="100" rx="78" ry="24"/>', '<path d="M100 34l62 108H38z"/><path d="M100 166L38 58h124z"/>', '<path d="M58 58h84v84H58z"/><path d="M100 30l70 70-70 70-70-70z"/>'][i % 4]}</svg></div>`;
let edit = { hue: 0, rot: 0 }, cat = 'All';
const drafts = () => ls.get('airdrop-nft') || [];
const VIEWS = {
  slots() {
    const t = tab.slots || 0;
    return head('Slots', `<span class="pill">${current().campaign}</span>`) + tabs('slots', ['10 open slots', 'Full slots', 'My tickets']) +
      (t === 0 ? `<div class="grid two">${S.visible.map(slotTile).join('')}</div>` : t === 1 ? (S.history.length ? `<div class="grid two">${S.history.slice().reverse().slice(0, 50).map(slotTile).join('')}</div>` : card('<p class="mut">No slot has filled yet. Full slots are kept here with their records.</p>')) : (S.entries.length ? `<div class="grid">${S.entries.map(ticket).join('')}</div>` : card('<p class="mut">You have no tickets yet.</p>')));
  },
  slot() {
    const s = [...S.visible, ...S.history].find((x) => x.number === tab.slot) || current(), mine = S.entries.find((e) => e.slot === s.number), w = S.user?.wallet;
    const preview = store.mode === 'preview' && !store.live, on = S.payment?.enabled;
    const step = (ok, n, t2) => `<li class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : n}</i><span>${t2}</span><span class="pill ${ok ? 'ok' : 'off'}">${ok ? 'Done' : 'Pending'}</span></li>`;
    return head(E.slotId(s.number), '<a class="btn" href="#slots">← All slots</a>') + `<section class="door-head">${seatRing(s)}<div><span class="eb">${s.campaign}</span><h2>${s.status === 'open' ? num(s.capacity - s.filled) + ' seats waiting' : 'This door is closed'}</h2><p>One seat per wallet. Your entry number is issued on confirmation.</p></div></section><div class="cols" style="margin-top:0"><div class="stack">${card(`${bar(s)}${kv([['Status', s.status === 'open' ? 'Open' : 'Full'], ['Capacity', num(s.capacity)], ['Registered', num(s.filled)], ['Remaining', num(s.capacity - s.filled)], ['Filled', (Math.floor((s.filled / s.capacity) * 1000) / 10) + '%'], ['Campaign', s.campaign]])}`)}${mine ? ticket(mine) : ''}</div>
    <div class="stack">${mine ? '' : card(`<h2>Humanity Proof · Join</h2><ol class="joinlist">${step(true, 1, 'Slot selected')}${step(!!w, 2, 'Wallet connected')}${step(!!S.user?.verified, 3, 'Verified')}</ol>${kv([['Joining fee', feeText()], ['Live rate', S.payment?.usdPerGram ? '1 GRAM = $' + S.payment.usdPerGram : 'Unavailable here'], ['Network fee (separate)', 'About 0.01 GRAM, shown by your wallet']])}
      <p class="small mut">The fee is a fixed 5 GRAM. It limits automated sign-ups; it is not an identity check.</p><p id="pay-status" role="status" class="small gold"></p>
      <div class="row">${!w ? act('connect', '', preview ? 'Connect a test wallet' : 'Connect Tonkeeper', 'pri cta') : !S.user.verified ? '<a class="btn pri cta" href="#verify">Verify yourself to join</a>' : preview && !store.testing ? '<span class="small mut">Joining opens on the live server.</span>' : preview ? act('pay', s.number, 'Simulate payment (test)', 'pri', s.status !== 'open') : act('pay', s.number, on ? 'Confirm and pay in wallet' : 'Payments not yet open', 'pri', !on || s.status !== 'open')}${!preview && ls.get('airdrop-pending') ? act('check', '', 'Check my payment') : ''}</div>
      ${preview ? '<p class="small gold">Preview: no money moves and no blockchain transaction is made.</p>' : ''}`, 'air')}${preview && store.testing ? card(`<h3 class="gold">Preview test controls</h3><p class="small mut">Fill this slot to watch it close and the next number open.</p><div class="row">${act('fill', 'near:' + s.number, 'Fill to the last seat')}${act('fill', 'full:' + s.number, 'Fill this slot')}</div>`) : ''}</div></div>`;
  },
  games() { return head('Games'); }, // drawn by games.js
  admin() {
    if (store.mode !== 'preview') return card(`<h2>Administration</h2><p>The admin panel is a separate, protected page.</p><a class="btn pri" href="admin.html">Open admin panel</a>`);
    if (!store.testing) return card('<p class="mut">Administration works on the live server, signed in as an administrator.</p>');
    const pend = S.completions.filter((c) => c.status === 'pending'), e = S.tasks.find((t) => t.id === tab.edit) || { id: '', title: '', description: '', points: 5, tier: 'normal', group: 'daily', verify: 'review', active: true, start: '', end: '' };
    const f = (id, label, v, type = 'text') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(v)}">`;
    const sel = (id, label, v, opts) => `<label for="${id}">${label}</label><select id="${id}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    return head('Admin preview') + `<p class="small gold">Demonstrates the controls. Changes apply to this device only.</p><div class="cols"><div class="stack">${card(`<h2>Submissions awaiting review</h2>${pend.length ? pend.map((c) => `<div class="kv"><span>${esc(c.task)}: ${esc(c.proof)}</span><span class="row">${act('approve', c.id, 'Approve', 'pri')}${act('reject', c.id, 'Reject')}</span></div>`).join('') : '<p class="mut small">None.</p>'}`)}
    ${card(`<h2>Tasks</h2>${S.tasks.map((t) => `<div class="kv"><span>${esc(t.title)} · ${t.points}${t.active ? '' : ' · off'}</span><span class="row">${act('toggle', t.id, t.active ? 'Deactivate' : 'Activate')}${act('editTask', t.id, 'Edit')}</span></div>`).join('')}`)}</div>
    <div class="stack">${card(`<h2>${e.id ? 'Edit task' : 'New task'}</h2>${f('t-title', 'Title', e.title)}${f('t-desc', 'Description', e.description)}${f('t-points', 'Points', e.points, 'number')}${sel('t-group', 'Group', e.group, ['daily', 'social', 'special', 'mission'])}${sel('t-verify', 'Verification', e.verify, ['review', 'checkin', 'auto'])}${f('t-start', 'Start date', e.start, 'date')}${f('t-end', 'End date', e.end, 'date')}<div class="row" style="margin-top:10px">${act('saveTask', e.id, 'Save task', 'pri')}${act('editTask', '', 'Clear')}</div>`)}
    ${card(`<h2>Links</h2>${['support', 'telegram', 'discord', 'x', 'youtube', 'instagram', 'facebook', 'tiktok', 'reddit'].map((k) => f('l-' + k, k, S.links[k] || '')).join('')}<div style="margin-top:10px">${act('saveLinks', '', 'Save links', 'pri')}</div>`)}
    ${card(`<h2>Feature visibility</h2><div class="row">${NAV.filter(([r]) => !LOCKED.includes(r)).map(([r, n]) => act('hide', r, (S.hidden.includes(r) ? '○ ' : '● ') + n)).join('')}</div>`)}${card(act('reset', '', 'Reset all preview data'))}</div></div>`;
  },
};
const X = { VIEWS, A: null, card, head, kv, act, esc, num, when, tabs, E, R, I, P, NAV, LOCKED, coins, points, toast, weekLeft, feeText, gram, drafts, art, listings, draftEdit: () => edit, category: () => cat, store, ls, tab, get S() { return S; }, get route() { return route; }, get proofOpen() { return open; }, render: () => render(), refresh: async () => { S = await store.state(); render(); } };
// ---------- shell ----------
function render() {
  const nav = NAV.filter(([r]) => !S.hidden.includes(r));
  // The menu is grouped, with one coloured tile per page. A page missing from every group still shows under "More".
  const groups = [['My account', '#38e1ff', ['home', 'profile', 'wallet', 'account', 'install']], ['Earn', '#ffc857', ['tasks', 'airdrops']],
    ['Play & trade', '#43f5a8', ['games', 'markets']], ['Videos & creators', '#ff7ac8', ['discover', 'community', 'studio', 'market']], ['Information', '#a98bff', ['about', 'roadmap', 'faq', 'support', 'coin']]];
  const names = new Map(nav); if (store.mode === 'server' || store.live) names.set('account', 'Account');
  const parts = { missions: 'tasks', points: 'tasks', convert: 'tasks', slots: 'airdrops', campaigns: 'airdrops' };
  names.set('tasks', 'Earn'); names.set('airdrops', 'AirDrop');
  const grouped = new Set([...groups.flatMap((g) => g[2]), ...Object.keys(parts)]), rest = nav.map(([r]) => r).filter((r) => !grouped.has(r));
  if (rest.length) groups.push(['More', '#9fb0e8', rest]);
  const tile = (r) => `<a href="#${r}" class="${r === (parts[route] || route) ? 'cur' : ''}${window.SOON?.includes(r) ? ' soon' : ''}"><i>${P(I[r] || I.profile)}</i><span>${names.get(r)}</span></a>`;
  $('#side').innerHTML = `<a class="brand" href="#home"><span class="mark"><img src="img/emblem.png" alt=""></span><span class="word"><b style="color:#fff">REAL AIRDROP</b><span>INTELLIGENCE</span></span></a><nav aria-label="Main">${groups.map(([title, color, list]) => [title, color, list.filter((r) => names.has(r))]).filter((g) => g[2].length).map(([title, color, list]) => `<section style="--g:${color}"><h3>${title}</h3><div>${list.map(tile).join('')}</div></section>`).join('')}</nav>`;
  $('#bottom').innerHTML = [['home', 'Home'], ['tasks', 'Tasks'], ['games', 'Games'], ['airdrops', 'AirDrop'], ['markets', 'Trade'], ['wallet', 'Wallet'], ['profile', 'Profile']].filter(([r]) => !S.hidden.includes(r)).map(([r, n]) => `<a href="#${r}" class="${r === route ? 'cur' : ''}">${P(I[r])}${n}</a>`).join('');
  $('#view').innerHTML = (store.mode === 'preview' ? `<p class="small gold prev-note" style="margin:0 0 10px">${!store.live ? 'Private preview · test data stays on this device' : store.offline ? 'Server not reachable · check your internet' : 'Test network · no real money'}</p>` : '') + VIEWS[route]();
  document.body.dataset.route = route;
  const n = $('#bell b'); if (n) { n.textContent = S.unread > 9 ? '9+' : S.unread || ''; }
  window.reveal?.();
}
const menu = (on) => { $('#side').classList.toggle('open', on); $('#shade').classList.toggle('open', on); };
async function go() {
  const [r, q] = (location.hash.slice(1) || 'home').split('?');
  X.query = Object.fromEntries(new URLSearchParams(q || ''));
  window.leaving?.(); window.leaving = null;
  route = VIEWS[r] && !S.hidden.includes(r) ? r : 'home'; menu(false);
  S = await store.state(); render(); window.scrollTo(0, 0);
}
const A = {
  tab: (a) => { const [k, i] = a.split(':'); tab[k] = +i; },
  connect: async () => toast(await store.connect()),
  disconnect: () => store.disconnect(),
  view: (n) => { tab.slot = +n; location.hash = 'slot'; return 'keep'; },
  join: (n) => { tab.slot = +n; location.hash = 'slot'; return 'keep'; },
  pay: async (n) => {
    const say = (m) => { if ($('#pay-status')) $('#pay-status').textContent = m; };
    const e = await store.join(+n, say);
    toast((store.mode === 'preview' && !store.live ? 'Test entry created. ' : 'Payment confirmed. ') + e.slotId + ', entry ' + e.entry + '.'); tab.slot = +n;
  },
  check: async () => { const e = await store.check(ls.get('airdrop-pending'), (m) => { if ($('#pay-status')) $('#pay-status').textContent = m; }); toast('Payment confirmed. Entry ' + e.entry + '.'); },
  install: async () => { if (!installer) { toast('Use your browser menu: Add to Home screen.'); return 'keep'; } await installer.prompt(); installer = null; },
  ticket: () => { tab.slots = 2; if (route === 'slots') return; location.hash = 'slots'; },
  fill: (a) => { const [k, n] = a.split(':'), s = S.visible.find((x) => x.number === +n); if (s) store.admin.fill(+n, k === 'near' ? s.capacity - s.filled - 1 : s.capacity); },
  proof: (id) => { open = id; },
  submit: async (id) => { toast(await store.submit(id, $('#proof')?.value || '')); open = 'x'; },
  approve: (id) => store.admin.review(+id, true), reject: (id) => store.admin.review(+id, false),
  toggle: (id) => { const t = S.tasks.find((x) => x.id === id); store.admin.saveTask({ ...t, active: !t.active }); },
  editTask: (id) => { tab.edit = id; },
  saveTask: (id) => { const v = (k) => $('#t-' + k).value.trim(); if (!v('title') || !/^\d+$/.test(v('points'))) throw new Error('Add a title and whole-number points.'); const old = S.tasks.find((t) => t.id === id); store.admin.saveTask({ link: '', active: true, ...old, id: id || 'task-' + Date.now(), title: v('title'), description: v('desc'), points: +v('points'), group: v('group'), verify: v('verify'), start: v('start'), end: v('end') }); tab.edit = ''; toast('Task saved.'); },
  saveLinks: () => { const o = {}; document.querySelectorAll('[id^="l-"]').forEach((i) => { if (i.value.trim()) { if (!/^https:\/\//.test(i.value.trim())) throw new Error('Links must start with https://'); o[i.id.slice(2)] = i.value.trim(); } }); store.admin.links(o); toast('Links saved.'); },
  hide: (r) => store.admin.hidden(S.hidden.includes(r) ? S.hidden.filter((x) => x !== r) : [...S.hidden, r]),
  reset: () => { store.admin.reset(); ls.set('airdrop-nft', []); toast('Preview data reset.'); },
  nolink: (n) => { toast(n + ': official link not added yet.'); return 'keep'; },
  nogen: () => { toast('AI image generation is not connected yet.'); return 'keep'; },
  edit: (k) => { if (k === 'rot') edit.rot += 45; else if (k === 'hue') edit.hue += 60; else edit = { hue: 0, rot: 0 }; return 'form'; },
  draft: (status) => { const title = $('#title').value.trim(); if (!title) throw new Error('Add a title first.'); ls.set('airdrop-nft', [{ title, price: $('#price').value.trim(), status, ...edit }, ...drafts()]); toast(status === 'Saved' ? 'Saved to My listings.' : 'Saved as submitted. No fee was charged and nothing was minted.'); },
  remove: (i) => { const d = drafts(); d.splice(+i, 1); ls.set('airdrop-nft', d); },
  cat: (c) => { cat = c; }, item: (i) => { tab.item = +i; location.hash = 'item'; },
};
X.A = A;
(window.EXT || []).forEach((f) => f(X));
document.addEventListener('click', async (ev) => {
  if (ev.target.closest('#menu')) return menu(true);
  if (ev.target.id === 'shade') return menu(false);
  const b = ev.target.closest('[data-act]'); if (!b) return;
  try {
    const r = await A[b.dataset.act](b.dataset.arg);
    if (r === 'keep') return;
    const keep = r === 'form' ? ['prompt', 'title', 'price'].map((i) => [i, $('#' + i)?.value]) : [];
    S = await store.state(); const y = window.scrollY; render(); window.scrollTo(0, y);
    keep.forEach(([i, v]) => { if ($('#' + i)) $('#' + i).value = v || ''; });
  } catch (e) { toast(e.message); }
});
setInterval(() => document.querySelectorAll('[data-clock]').forEach((n) => (n.textContent = weekLeft())), 1000);
window.addEventListener('hashchange', go);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
go();
})();
