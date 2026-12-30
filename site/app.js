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
const I = { points: 'M12 3l2.6 5.6 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z', install: 'M12 3v12M7 10l5 5 5-5M5 21h14', home: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z', about: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01', airdrops: 'M3 11a9 7 0 0118 0zM3 11l7 8M21 11l-7 8M9 19h6v3H9z', slots: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-4v4M17 14h.01', games: 'M7 8h10a5 5 0 014 8c-2 3-4 0-6-1H9c-2 1-4 4-6 1a5 5 0 014-8zM8 10v4M6 12h4M16 11h.01M18 13h.01', studio: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4', market: 'M4 9l1-5h14l1 5M4 9h16M5 9v11h14V9M9 20v-6h6v6', missions: 'M5 21V4M5 4h12l-2 4 2 4H5', profile: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', roadmap: 'M5 19h9a4 4 0 000-8H9a4 4 0 010-8h9M5 19a2 2 0 11-.01 0M19 3a2 2 0 11-.01 0', community: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 100-6M17 14a6 6 0 014 6', faq: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 114 2c-1 .7-1.500 1.200-1.500 2.500M12 17h.01', support: 'M4 14v-2a8 8 0 0116 0v2M4 14h3v5H5a1 1 0 01-1-1zM20 14h-3v5h2a1 1 0 001-1z', coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 8v8M8 12h8', admin: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z' };
const NAV = [['home', 'Home'], ['about', 'About'], ['airdrops', 'Weekly Airdrops'], ['slots', 'Slots'], ['tasks', 'Tasks Center'], ['wallet', 'Wallet'], ['points', 'Point Center'], ['games', 'Games'], ['studio', 'NFT Studio'], ['market', 'Marketplace'], ['missions', 'Missions'], ['profile', 'Profile'], ['roadmap', 'Roadmap'], ['community', 'Community'], ['faq', 'FAQ'], ['support', 'Support'], ['install', 'Install app'], ['coin', 'Coming Soon']];
const LOCKED = ['home', 'profile', 'support', 'install', 'admin'];
let route = 'home', tab = {}, open = 'x';
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 3800); };
const act = (name, arg, label, cls = '', off = false) => `<button type="button" class="btn ${cls}" data-act="${name}" data-arg="${esc(arg)}" ${off ? 'disabled' : ''}>${label}</button>`;
const card = (body, cls = '') => `<section class="card ${cls}">${body}</section>`;
const head = (t, right = '') => `<div class="head"><h1>${t}</h1>${right}</div>`;
const kv = (rows) => rows.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`).join('');
const ul = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const tabs = (key, names) => `<div class="tabs">${names.map((n, i) => act('tab', key + ':' + i, n, (tab[key] || 0) === i ? 'on' : '')).join('')}</div>`;
const pic = (n, alt) => `<img class="pic" src="img/${n}.jpg" alt="${alt}" loading="lazy">`;
const text = (title, paras, img, list) => card((img ? pic(img, '') : '') + `<h2>${title}</h2>` + paras.map((p) => `<p class="mut">${p}</p>`).join('') + (list ? ul(list) : ''));
const coins = `<span class="coins"><img src="img/gram.png" alt="GRAM"><img src="img/not.png" alt="NOT"><img src="img/dogs.png" alt="DOGS"></span>`;
const points = () => R.total(S.ledger);
const current = () => S.visible.find((s) => s.status === 'open');
const bar = (s) => `<div class="bar"><i style="width:${(s.filled / s.capacity) * 100}%"></i></div>`;
const weekLeft = () => { const d = new Date(); const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (8 - (d.getUTCDay() || 7))); let s = Math.floor((end - d) / 1000); const dd = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return `${dd}d ${h}h ${m}m ${s % 60}s`; };
function social() {
  return `<div class="social">${Object.entries(window.ICONS.social).filter(([k]) => k !== 'telegram' || S.links?.[k] || window.LINKS?.[k]).map(([k, [name, bg, svg]]) => {
    const url = S.links?.[k] || window.LINKS?.[k], inner = `<i style="background:${bg}">${svg}</i>${name}`;
    return /^https:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>` : `<button type="button" data-act="nolink" data-arg="${name}">${inner}</button>`;
  }).join('')}</div>`;
}
const supportButton = () => { const u = S.links?.support; return /^https:\/\//.test(u || '') ? `<a class="btn pri" href="${esc(u)}" target="_blank" rel="noopener">Contact support</a>` : act('nolink', 'Support', 'Contact support', 'pri'); };
const gram = (nano) => (Number(nano) / 1e9).toLocaleString('en-GB', { maximumFractionDigits: 4 }) + ' GRAM';
const feeText = () => (S.payment?.feeNano ? gram(S.payment.feeNano) : '5 GRAM');
function slotTile(s) {
  const mine = S.entries.find((e) => e.slot === s.number), isOpen = s.status === 'open';
  return card(`<div class="row between"><h3>${E.slotId(s.number)}</h3><span class="pill ${isOpen ? 'ok' : 'off'}">${isOpen ? 'OPEN' : 'FULL'}</span></div>${bar(s)}
  ${kv([['Remaining', num(s.capacity - s.filled)], ['Registered', num(s.filled)], ['Your entry', mine ? mine.entry : '—']])}
  <div class="row" style="margin-top:10px">${act('view', s.number, 'View')}${mine ? act('ticket', mine.code, 'Ticket', 'gold') : act('join', s.number, 'Join Slot', 'pri' + (isOpen ? ' cta' : ''), !isOpen)}</div>`);
}
const ticket = (e) => card(`<div class="row between"><b class="pill wait">${e.walletVerified ? 'E-PASS' : 'PREVIEW TEST TICKET · NO PAYMENT MADE'}</b><img src="img/emblem.png" alt="" style="width:34px"></div>
  <p class="disp gold" style="font-size:15px;margin:10px 0;overflow-wrap:anywhere">${esc(e.code)}</p>${kv([['Campaign ID', e.campaign], ['Slot', e.slotId], ['Entry number', e.entry], ['Wallet verification', e.walletVerified ? 'Verified' : 'Not verified (test wallet)'], ['Registered', when(e.registeredAt)], ['Payment transaction', esc(S.payments.find((x) => x.code === e.code)?.txHash || (e.walletVerified ? '—' : 'None (test)'))]])}`, 'air');
function taskRow(t) {
  const now = Date.now(), st = R.status(t, S.completions, now), live = R.live(t, now);
  const link = t.link && S.links?.[t.link];
  const right = st === 'done' ? '<span class="pill ok">Completed</span>' : st === 'pending' ? '<span class="pill wait">In review</span>' : !live ? '<span class="pill off">Not open</span>'
    : act(t.verify === 'review' ? 'proof' : 'submit', t.id, t.verify === 'checkin' ? 'Complete' : 'Verify', 'pri');
  return card(`<div class="task"><i>${P(t.verify === 'checkin' ? I.missions : I.tasks)}</i><div><h3>${esc(t.title)}</h3><div class="mut small">${esc(t.description)}</div>
  <div class="small"><b class="gold">+${t.points} points</b>${t.start || t.end ? ` · ${esc(t.start || 'now')} to ${esc(t.end || 'open')}` : ''}${/^https:\/\//.test(link || '') ? ` · <a href="${esc(link)}" target="_blank" rel="noopener">Open</a>` : ''}${st === 'rejected' ? ' · Not accepted, try again' : ''}</div></div>${right}
  ${open === t.id && st !== 'done' && st !== 'pending' ? `<div class="proof"><input id="proof" placeholder="Username or link as proof" aria-label="Proof">${act('submit', t.id, 'Send', 'gold')}</div>` : ''}</div>`);
}
const listings = () => [['Orbit Core', 'Art', 0], ['Signal Halo', 'Collectible', 1], ['Prism Gate', 'Pass artwork', 2], ['Node Crown', 'Art', 3], ['Aurora Key', 'Collectible', 1], ['Vector Bloom', 'Art', 2]];
const art = (i, hue = 0, rot = 0) => `<div class="art" style="filter:hue-rotate(${hue}deg)"><svg viewBox="0 0 200 200" fill="none" stroke="${['#8fe3ff', '#ffd98a', '#7dffd0', '#d6a8ff'][i % 4]}" stroke-width="4" style="transform:rotate(${rot}deg)">${['<path d="M100 38l54 31v62l-54 31-54-31V69z"/><path d="M100 70l27 15v30l-27 15-27-15V85z"/>', '<circle cx="100" cy="100" r="56"/><ellipse cx="100" cy="100" rx="78" ry="24"/>', '<path d="M100 34l62 108H38z"/><path d="M100 166L38 58h124z"/>', '<path d="M58 58h84v84H58z"/><path d="M100 30l70 70-70 70-70-70z"/>'][i % 4]}</svg></div>`;
let edit = { hue: 0, rot: 0 }, cat = 'All';
const drafts = () => ls.get('airdrop-nft') || [];
const rules = card(`<h2>Eligibility, distribution and disqualification</h2>${ul(['Eligibility: a verified Tonkeeper wallet, a confirmed joining fee and acceptance of the published campaign rules', 'One seat per wallet in each slot. The same wallet may join other slots where the campaign rules allow', 'Every eligible participant receives the reward stated in the rules published for their slot', 'Reward quantities are published only after the coins have been purchased and verified', 'Distribution follows eligibility review and administrator approval, with the transaction hash recorded', 'Disqualification: duplicate or automated accounts, false information, or failed verification, with the reason recorded'])}<p class="small mut">Draft rules, subject to legal approval before any public campaign. No market value or price is guaranteed.</p>`);
const INFO = ['About Us', 'Vision', 'Mission', 'Portfolio', 'Technology and AI', 'Blockchain', 'NFT Pass'];
function about() {
  const i = tab.about || 0;
  return head('About') + tabs('about', INFO) + `<div class="stack" style="margin-top:12px">` + [
    () => text('REAL AIRDROP INTELLIGENCE', ['REAL AIRDROP INTELLIGENCE brings airdrop campaigns, wallet verification and community participation together in one platform.', 'Community members verify their accounts, connect a Tonkeeper wallet and register for weekly campaigns featuring GRAM, NOT and DOGS.'], 'about') + card(`<h2>Across the Crypto Industry</h2><div class="logos">${window.ICONS.industry.map(([n, s]) => `<div role="img" aria-label="${n}">${s}</div>`).join('')}</div>`),
    () => text('Our Vision', ['To build a transparent and inclusive platform where our community has fair access to airdrops, rewards and blockchain technology.', 'We aim to create lasting value, earn trust and welcome participation worldwide, with loyalty and contribution properly recognised.'], 'vision'),
    () => text('Our Mission', ['To build a secure, community-driven platform that makes taking part in digital-asset campaigns straightforward and understandable.', 'We focus on sustainable growth, useful new features and an ecosystem in which every member’s engagement is valued.'], 'mission'),
    () => text('Our Portfolio', ['Five product areas form the platform.'], 'portfolio', ['<a href="#airdrops">Weekly Airdrops</a>', '<a href="#nftpass">Exclusive Access Passes</a>', '<a href="#studio">NFT Studio</a>', '<a href="#market">Marketplace</a>', '<a href="#games">Games</a>']) + text('Our Future Projects', ['We plan to extend the platform with new ways to participate and be recognised.'], 'future', ['Exclusive passes for active members', 'Digital collectibles', '<a href="#missions">Challenges and missions</a>']),
    () => text('Technology', ['Designed around blockchain verification on TON, with a focus on reliability, clarity and participant protection.'], 'tech', ['Server-side verification and wallet ownership proofs', 'Published eligibility criteria for every campaign', 'A modular platform that can introduce new features as they are approved']) + text('AI Intelligence', ['Intelligence is at the centre of our identity. The first planned AI feature is the NFT Studio, where a written description becomes original digital artwork.'], 'ai'),
    () => text('Blockchain and Decentralisation', ['A blockchain is a shared ledger maintained by many independent computers. On The Open Network, transfers can be checked by anyone.'], 'chain', ['You keep control of your wallet and its private keys', 'Wallet ownership is proven with a free signature, without moving funds', 'Completed reward transfers can be verified on-chain', 'Campaigns are administered by our team under published rules']) + text('Ecosystem and Coin Information', ['GRAM is the native coin of The Open Network, formerly known as Toncoin. NOT is the token of Notcoin. DOGS is a community token on TON.'], 'network') + card(`<div class="row">${coins}<span class="small mut">Campaign assets: GRAM, NOT and DOGS. Digital-asset values can rise or fall.</span></div>`) + text('Security and Verification', ['Every campaign applies layered checks before a place is confirmed. We never ask for your seed phrase, private key, wallet password or one-time code.'], 'security'),
    () => text('NFT Pass Concept', ['A planned limited-edition NFT that recognises early and consistently active members. No pass has been issued.'], 'p2', ['Early access to new campaigns', 'Invitations to VIP events and community giveaways', 'Additional platform features for holders']),
  ][i]() + '</div>';
}
const PHASES = [['p1', 'Phase 1', 'Weekly Airdrop Launch and Community Building', ['Weekly airdrop campaigns for GRAM, NOT and DOGS', 'Community growth on Instagram, Facebook and other platforms', 'NFT passes for early participants']], ['p2', 'Phase 2', 'NFT Pass Benefits', ['Extra campaign benefits for pass holders', 'VIP community features']], ['p3', 'Phase 3', 'Ecosystem Features', ['Community challenges and missions', 'Digital collectibles']], ['p4', 'Phase 4', 'Scaling and Ecosystem Expansion', ['Wider platform features', 'Partnerships to be explored']]];
const VIEWS = {
  home() {
    const s = current();
    return `<section class="card banner"><div class="bimg"><img src="img/robot.webp" alt="Our AI guide with glowing eyes"></div><div class="btext"><h1><b>REAL AIRDROP</b><i>INTELLIGENCE</i></h1><div class="verifyband">VERIFY YOURSELF</div><p>Weekly digital-asset airdrop campaigns on The Open Network, with wallet verification and published rules.</p><div class="row"><a class="btn pri" href="#slots">Join a slot</a><a class="btn" href="#about">Discover more</a></div></div></section>`
      + `<div class="cols"><div class="stack">${card(`<div class="row between"><span class="pill wait">WEEKLY AIRDROP</span>${coins}</div><h2 style="margin-top:8px">${S.visible.length} slots open</h2>${bar(s)}<div class="row between small mut"><span>Joining fee: ${feeText()}</span><span data-clock>${weekLeft()}</span></div><div style="margin-top:10px"><a class="btn gold" href="#slots">View / Join</a></div>`, 'air')}</div>
      <div class="stack">${card(`<h2>About us</h2><p class="mut">Airdrop campaigns, wallet verification, games and digital collectibles in one independent application.</p><a href="#about">Read more →</a>`)}</div></div>
      <div class="grid tiles three">${[['studio', 'NFT Studio'], ['market', 'Marketplace'], ['points', 'Point Center']].filter(([r]) => !S.hidden.includes(r)).map(([r, n]) => `<a class="card tile" href="#${r}"><i>${P(I[r])}</i>${n}</a>`).join('')}</div>
      <section class="card" style="margin-top:12px"><h2 style="margin-bottom:10px">Join our community</h2>${social()}</section>`;
  },
  about,
  airdrops() {
    return head('AirDrop', '<a class="btn pri" href="#slots">View / Join slots</a>') + `<div class="cols" style="margin-top:0"><div class="stack">${card(`<div class="row between"><span class="pill ok">ACTIVE · ${current().campaign}</span>${coins}</div><h2 style="margin-top:8px">${S.visible.length} slots open</h2>${kv([['Joining fee', feeText()], ['Capacity per slot', num(current().capacity)], ['Campaign week closes in', `<span data-clock>${weekLeft()}</span>`]])}`, 'air')}${rules}</div>
    <div class="stack">${card(`<h2>Reward quantities</h2>${kv(E.ASSETS.map((a) => { const q = S.quantities.find((x) => x.asset === a); return [a, q ? `${q.units} base units purchased` : 'Published after verified purchase']; }))}`)}${card(`<h2>Your entries</h2>${S.entries.length ? kv(S.entries.map((e) => [e.slotId, 'Entry ' + e.entry])) : '<p class="mut small">No entries yet.</p>'}`)}${card(`<h2>Reward distribution history</h2>${S.rewards.length ? kv(S.rewards.map((r) => [r.asset + ' · ' + E.slotId(r.slot), r.status + (r.txHash ? ' · ' + esc(r.txHash) : '')])) : '<p class="mut small">Nothing has been distributed.</p>'}`)}</div></div>`;
  },
  slots() {
    const t = tab.slots || 0;
    return head('Slots', `<span class="pill">${current().campaign}</span>`) + tabs('slots', ['10 open slots', 'Full slots', 'My tickets']) +
      (t === 0 ? `<div class="grid two">${S.visible.map(slotTile).join('')}</div>` : t === 1 ? (S.history.length ? `<div class="grid two">${S.history.slice().reverse().slice(0, 50).map(slotTile).join('')}</div>` : card('<p class="mut">No slot has filled yet. Full slots are kept here with their records.</p>')) : (S.entries.length ? `<div class="grid">${S.entries.map(ticket).join('')}</div>` : card('<p class="mut">You have no tickets yet.</p>')));
  },
  slot() {
    const s = [...S.visible, ...S.history].find((x) => x.number === tab.slot) || current(), mine = S.entries.find((e) => e.slot === s.number), w = S.user?.wallet;
    const preview = store.mode === 'preview', on = S.payment?.enabled;
    const step = (ok, t2) => [t2, `<span class="pill ${ok ? 'ok' : 'off'}">${ok ? 'Done' : 'Pending'}</span>`];
    return head(E.slotId(s.number), '<a class="btn" href="#slots">← All slots</a>') + `<div class="cols" style="margin-top:0"><div class="stack">${card(`${bar(s)}${kv([['Status', s.status === 'open' ? 'Open' : 'Full'], ['Capacity', num(s.capacity)], ['Registered', num(s.filled)], ['Remaining', num(s.capacity - s.filled)], ['Filled', (Math.floor((s.filled / s.capacity) * 1000) / 10) + '%'], ['Campaign', s.campaign]])}`)}${mine ? ticket(mine) : ''}</div>
    <div class="stack">${mine ? '' : card(`<h2>Humanity Proof · Join</h2>${kv([step(true, '1 · Slot selected'), step(!!w, '2 · Wallet connected'), step(!!S.user?.verified, '3 · Verified'), ['4 · Joining fee', feeText()], ['Live rate', S.payment?.usdPerGram ? '1 GRAM = $' + S.payment.usdPerGram : 'Unavailable here'], ['Network fee (separate)', 'About 0.01 GRAM, shown by your wallet']])}
      <p class="small mut">The fee is a fixed 5 GRAM. It limits automated sign-ups; it is not an identity check.</p><p id="pay-status" role="status" class="small gold"></p>
      <div class="row">${!w ? act('connect', '', preview ? 'Connect a test wallet' : 'Connect Tonkeeper', 'pri cta') : !S.user.verified ? '<a class="btn pri cta" href="#verify">Verify yourself to join</a>' : preview ? act('pay', s.number, 'Simulate payment (test)', 'pri', s.status !== 'open') : act('pay', s.number, on ? 'Confirm and pay in wallet' : 'Payments not yet open', 'pri', !on || s.status !== 'open')}${!preview && ls.get('airdrop-pending') ? act('check', '', 'Check my payment') : ''}</div>
      ${preview ? '<p class="small gold">Preview: no money moves and no blockchain transaction is made.</p>' : ''}`, 'air')}${preview ? card(`<h3 class="gold">Preview test controls</h3><p class="small mut">Fill this slot to watch it close and the next number open.</p><div class="row">${act('fill', 'near:' + s.number, 'Fill to the last seat')}${act('fill', 'full:' + s.number, 'Fill this slot')}</div>`) : ''}</div></div>`;
  },
  tasks() {
    const g = ['daily', 'social', 'special'][tab.tasks || 0];
    return head('Tasks Center', `<span class="pill wait">${num(points())} points</span>`) + tabs('tasks', ['Daily', 'Social', 'Special campaigns']) + `<div class="stack" style="margin-top:12px">${S.tasks.filter((t) => t.group === g && (t.active || t.id === 'promo')).map(taskRow).join('')}</div><p class="small mut">Points are not money. They have no cash value and no conversion is offered.</p>`;
  },
  wallet() {
    const w = S.user?.wallet;
    return head('Wallet') + `<div class="cols" style="margin-top:0"><div class="stack">${card(`<div class="row between"><h2>Tonkeeper</h2><span class="pill ${w ? 'ok' : 'off'}">${w ? (store.mode === 'preview' ? 'Test wallet' : 'Verified') : 'Not connected'}</span></div><p class="mut">Connecting uses TON Connect and a free signed message. You never need to send any coin to prove ownership.</p>${w ? `<p class="small" style="overflow-wrap:anywhere">${esc(w)}</p>${act('disconnect', '', 'Disconnect')}` : act('connect', '', store.mode === 'preview' ? 'Connect a test wallet' : 'Connect Tonkeeper', 'pri')} <a class="btn" href="https://tonkeeper.com" target="_blank" rel="noopener">Get Tonkeeper ↗</a>`)}${card(`<h2>Transaction and reward records</h2><p class="mut small">${S.rewards.length || S.payments.length ? '' : 'No transactions yet.'}</p>${kv([...S.payments.map((x) => [E.slotId(x.slot) + ' fee · ' + gram(x.nano), x.status + (x.txHash ? '<br><span class="small">' + esc(x.txHash) + '</span>' : '')]), ...S.rewards.map((r) => [r.asset, r.status + ' ' + esc(r.txHash || '')])])}`)}</div>${card('<h2 class="gold">Protect your wallet</h2><p class="mut">We never ask for your seed phrase, private key, wallet password or one-time code. Anyone who does is not us.</p>', 'air')}</div>`;
  },
  points() {
    return head('Point Center', '<a class="btn pri" href="#tasks">Earn points</a>') + `<div class="cols" style="margin-top:0"><div class="stack">${card(`<div class="mut small">Task points</div><div class="total">${num(points())}</div><p class="small mut">Points have no cash value and are separate from your wallet balance.</p>`)}${card(`<h2>Ways to earn</h2>${kv([['Daily check-in and daily tasks', '<a href="#tasks">Open</a>'], ['Social tasks', '<a href="#tasks">Open</a>'], ['Missions and campaigns', '<a href="#missions">Open</a>']])}`)}</div><div class="stack">${card(`<h2>History</h2>${S.ledger.length ? kv(S.ledger.slice().reverse().map((l) => [esc(l.reason) + '<br><span class="small">' + when(l.at) + '</span>', '+' + l.points])) : '<p class="mut small">No points yet.</p>'}`)}</div></div>`;
  },
  install() {
    return head('Install app') + `<div class="grid">${card(`<h2>Android (Chrome)</h2><ol><li>Open this app’s web address in Chrome</li><li>Tap the ⋮ menu</li><li>Tap <b>Add to Home screen</b>, then <b>Install</b></li></ol>${act('install', '', 'Install now', 'pri')}`)}${card('<h2>iPhone and iPad (Safari)</h2><ol><li>Open this app’s web address in Safari</li><li>Tap Share</li><li>Tap <b>Add to Home Screen</b></li></ol>')}</div><p class="small mut">Installing works from the app’s own web address over HTTPS, not from inside a preview window.</p>`;
  },
  games() {
    if (game) return gameView();
    const G = [['ascent', 'Ascent', 'Secure your points before the climb ends'], ['snake', 'Coin Snake', 'Collect coins and grow'], ['merge', 'Gem Merge', 'Combine matching values'], ['breaker', 'Block Breaker', 'Clear every block'], ['memory', 'Memory Match', 'Find all eight pairs']];
    return head('Games', `<span class="pill wait">${num(host.state.pts)} practice points</span>`) + `<p class="small mut">Practice points only. They are separate from task points, have no cash value and cannot be bought or withdrawn.</p><div class="grid two">${G.map(([k, n, d]) => card(`<h2>${n}</h2><p class="mut small">${d}</p><p class="small">Best: ${num(host.state.best[k])}</p>${act('play', k, 'Play', 'pri')}`)).join('')}</div>`;
  },
  studio() {
    return head('NFT Studio', '<a class="btn" href="#market">Marketplace</a>') + `<div class="cols" style="margin-top:0"><div class="stack">${card(`<h2>1 · Describe your artwork</h2><label for="prompt">Text prompt</label><textarea id="prompt" rows="3" placeholder="A luminous AI guardian above a floating city"></textarea><div style="margin-top:10px">${act('nogen', '', 'Generate image', 'pri')}</div><p class="small gold">AI generation is not connected yet. No image is generated in this preview.</p>`)}${card(`<h2>2 · Preview and edit sample artwork</h2><div style="max-width:300px;margin:10px auto">${art(0, edit.hue, edit.rot)}</div><div class="row">${act('edit', 'rot', 'Rotate')}${act('edit', 'hue', 'Change colour')}${act('edit', 'reset', 'Reset')}</div>`)}</div>
    ${card(`<h2>3 · Save and submit</h2><label for="title">Title</label><input id="title" maxlength="60"><label for="price">Asking price (GRAM)</label><input id="price" inputmode="decimal"><div class="row" style="margin-top:12px">${act('draft', 'Saved', 'Save creation')}${act('draft', 'Submitted for review', 'Submit for listing', 'pri')}</div>${kv([['Listing fee', 'Set by administrator'], ['Fee payment', 'Switched off'], ['Minting', 'Separate step, not active'], ['Blockchain transaction', 'None']])}`)}</div>`;
  },
  market() {
    const t = tab.market || 0;
    return head('Marketplace', '<a class="btn pri" href="#studio">Create</a>') + tabs('market', ['Browse', 'My listings']) + (t === 0 ? `<div class="row" style="margin-top:10px">${['All', 'Art', 'Collectible', 'Pass artwork'].map((c) => act('cat', c, c, cat === c ? 'pri' : '')).join('')}</div><p class="small gold">Sample listings. Buying is not active.</p><div class="grid two">${listings().map((l, i) => [l, i]).filter(([l]) => cat === 'All' || l[1] === cat).map(([l, i]) => card(`${art(l[2])}<h3 style="margin-top:8px">${l[0]}</h3><p class="small mut">${l[1]} · Sample</p>${act('item', i, 'Details')}`)).join('')}</div>`
      : (drafts().length ? `<div class="grid two">${drafts().map((d, i) => card(`${art(0, d.hue, d.rot)}<h3 style="margin-top:8px">${esc(d.title)}</h3><p class="small mut">${esc(d.price || 'No price')} GRAM · ${esc(d.status)}</p>${act('remove', i, 'Remove')}`)).join('')}</div>` : card('<p class="mut">Nothing saved yet. Create artwork in the NFT Studio.</p>')));
  },
  item() { const l = listings()[tab.item || 0]; return head(l[0], '<a class="btn" href="#market">← Marketplace</a>') + `<div class="cols" style="margin-top:0">${card(`<div style="max-width:420px;margin:auto">${art(l[2])}</div>`)}${card(kv([['Category', l[1]], ['Status', 'Sample listing'], ['Minted', 'No'], ['Price', 'Not for sale']]))}</div>`; },
  nftpass() { tab.about = 6; return about(); },
  roadmap() { return head('Roadmap') + `<div class="grid">${PHASES.map(([img, n, t, l]) => card(`${pic(img, t)}<span class="pill wait">${n} · PLANNED</span><h2 style="margin-top:8px">${t}</h2>${ul(l)}`)).join('')}</div>`; },
  community() { return head('Community') + `<section class="card"><h2 style="margin-bottom:10px">Follow us</h2>${social()}</section>` + `<div style="margin-top:12px">${text('Community and Future Development', ['Follow announcements, ask questions and help shape what comes next. New features are introduced only after review and approval.'], 'future')}</div>`; },
  faq() { return head('FAQ') + `<div class="stack">${[['How do I take part?', 'Open a slot, connect Tonkeeper and pay the joining fee. Your seat is assigned after the payment is confirmed on the blockchain.'], ['What is the joining fee?', 'A fixed 5 GRAM for each slot seat. The network fee is separate.'], ['Can I join more than one slot?', 'One seat per wallet in each slot.'], ['Are points money?', 'No. Points have no cash value and no conversion is offered.'], ['When are reward quantities shown?', 'After the coins have been purchased and verified.'], ['What happens when a slot is full?', 'It closes and a new slot opens, so ten are always open.']].map(([q, a]) => `<details class="card"><summary><b>${q}</b></summary><p class="mut">${a}</p></details>`).join('')}${rules}</div>`; },
  support() { return head('Support') + `<div class="stack">${card(`<h2>Contact us</h2><p class="mut">Never share wallet secrets with anyone, including people claiming to be support.</p>${supportButton()}`)}${card(`<h2>Terms, privacy and risk</h2>${ul(['One account per wallet. Automated or duplicate accounts are not permitted', 'The joining fee refund policy must be published before payments open', 'Only the information needed for verification and campaigns is collected', 'Digital-asset values can rise or fall sharply, and blockchain transfers cannot normally be reversed', 'Availability depends on the laws that apply where you live'])}<p class="small mut">Draft outline, subject to legal review.</p>`)}</div>`; },
  coin() { return head('Coming Soon') + card(`<div style="display:grid;place-items:center;text-align:center;padding:10px"><div style="width:110px;height:110px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#7d95ff,#2f2fb8 55%,#0b1356);box-shadow:0 0 40px rgba(82,113,255,.7);position:relative;animation:float 6s ease-in-out infinite"><div style="position:absolute;inset:22%;border-radius:32%;background:conic-gradient(#8fe3ff,#5271ff,#e3b455,#8fe3ff);filter:blur(13px)"></div></div><h2 style="margin-top:14px">Something new is taking shape</h2><p class="mut">Our own ecosystem coin is planned. Its name and design remain confidential. It has not been issued and is not on sale.</p></div>`) + `<div class="grid">${text('Planned purpose and utility', [], null, ['Access to selected platform features', 'Fees within the ecosystem', 'Staking and governance, subject to legal and technical review'])}${card(`<h2>Figures</h2>${kv(['Total supply', 'Allocation', 'Airdrop quantities', 'Launch date'].map((k) => [k, 'To be announced']))}`)}${text('Distribution and participation', [], null, ['Distribution to verified participants’ wallets', 'Eligibility through published criteria', 'No listing, liquidity or resale value is promised'])}${text('Wallet delivery architecture', ['Planned: delivery to the Tonkeeper wallet you verified, after administrator approval, with each transaction hash recorded.'])}${text('Development roadmap', [], null, ['Preparation and legal review', 'Official reveal', 'Distribution to eligible participants', 'Utility introduced as approved'])}</div>`; },
  admin() {
    if (store.mode !== 'preview') return card('<p>Administration is done through the protected admin interface.</p>');
    const pend = S.completions.filter((c) => c.status === 'pending'), e = S.tasks.find((t) => t.id === tab.edit) || { id: '', title: '', description: '', points: 10, group: 'daily', verify: 'review', active: true, start: '', end: '' };
    const f = (id, label, v, type = 'text') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(v)}">`;
    const sel = (id, label, v, opts) => `<label for="${id}">${label}</label><select id="${id}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    return head('Admin preview') + `<p class="small gold">Demonstrates the controls. Changes apply to this device only.</p><div class="cols"><div class="stack">${card(`<h2>Submissions awaiting review</h2>${pend.length ? pend.map((c) => `<div class="kv"><span>${esc(c.task)}: ${esc(c.proof)}</span><span class="row">${act('approve', c.id, 'Approve', 'pri')}${act('reject', c.id, 'Reject')}</span></div>`).join('') : '<p class="mut small">None.</p>'}`)}
    ${card(`<h2>Tasks</h2>${S.tasks.map((t) => `<div class="kv"><span>${esc(t.title)} · ${t.points}${t.active ? '' : ' · off'}</span><span class="row">${act('toggle', t.id, t.active ? 'Deactivate' : 'Activate')}${act('editTask', t.id, 'Edit')}</span></div>`).join('')}`)}</div>
    <div class="stack">${card(`<h2>${e.id ? 'Edit task' : 'New task'}</h2>${f('t-title', 'Title', e.title)}${f('t-desc', 'Description', e.description)}${f('t-points', 'Points', e.points, 'number')}${sel('t-group', 'Group', e.group, ['daily', 'social', 'special', 'mission'])}${sel('t-verify', 'Verification', e.verify, ['review', 'checkin', 'auto'])}${f('t-start', 'Start date', e.start, 'date')}${f('t-end', 'End date', e.end, 'date')}<div class="row" style="margin-top:10px">${act('saveTask', e.id, 'Save task', 'pri')}${act('editTask', '', 'Clear')}</div>`)}
    ${card(`<h2>Links</h2>${['support', 'telegram', 'discord', 'x', 'youtube', 'instagram', 'facebook', 'tiktok', 'reddit'].map((k) => f('l-' + k, k, S.links[k] || '')).join('')}<div style="margin-top:10px">${act('saveLinks', '', 'Save links', 'pri')}</div>`)}
    ${card(`<h2>Feature visibility</h2><div class="row">${NAV.filter(([r]) => !LOCKED.includes(r)).map(([r, n]) => act('hide', r, (S.hidden.includes(r) ? '○ ' : '● ') + n)).join('')}</div>`)}${card(act('reset', '', 'Reset all preview data'))}</div></div>`;
  },
};
const X = { VIEWS, A: null, card, head, kv, act, esc, num, when, pic, text, tabs, E, R, I, P, NAV, LOCKED, coins, points, toast, weekLeft, feeText, gram, drafts, art, listings, store, ls, tab, get S() { return S; }, get host() { return host; }, get route() { return route; }, get proofOpen() { return open; }, render: () => render(), refresh: async () => { S = await store.state(); render(); } };
// ---------- games ----------
let game = null;
const host = new window.GameHost(() => { if (route === 'games' && game) paintGame(); });
host.mount();
const GN = { ascent: 'Ascent', snake: 'Coin Snake', merge: 'Gem Merge', breaker: 'Block Breaker', memory: 'Memory Match' };
function controls() {
  const b = (a, l, c = '') => act('g', a, l, c), pad = `<div class="dpad">${[['up', '▲', 2, 1], ['left', '◀', 1, 2], ['down', '▼', 2, 2], ['right', '▶', 3, 2]].map(([a, l, c, r]) => `<button type="button" class="btn" style="grid-column:${c};grid-row:${r}" data-act="g" data-arg="${a}" aria-label="${a}">${l}</button>`).join('')}</div>`;
  if (game === 'ascent') return `<div class="row">${[10, 50, 100, 250].map((v) => act('stake', v, v)).join('')}<button type="button" class="btn pri" data-act="g" data-arg="go" id="g-go">Launch</button></div>`;
  if (game === 'snake') return `<div class="row">${b('go', 'Start', 'pri')}${b('pause', 'Pause')}${['Easy', 'Medium', 'Hard'].map((n, i) => act('diff', i, n)).join('')}</div>${pad}`;
  if (game === 'merge') return `<div class="row">${b('go', 'New game', 'pri')}${b('pause', 'Undo')}</div>${pad}`;
  if (game === 'breaker') return `<div class="row">${b('go', 'Start', 'pri')}${b('pause', 'Pause')}${b('left', '◀ Left')}${b('right', 'Right ▶')}</div>`;
  return b('go', 'Shuffle and restart', 'pri');
}
const gameView = () => head(GN[game], act('back', '', '← All games')) + `<div class="cols" style="margin-top:0">${card(`<div id="pad" tabindex="0"><canvas id="cv" width="640" height="400" aria-label="${GN[game]} board"></canvas></div><p id="g-msg" role="status" class="small"></p>${controls()}`)}${card('<div id="g-side"></div>')}</div>`;
function paintGame() {
  const s = host.state; if (!$('#g-msg')) return;
  $('#g-msg').textContent = s.msg;
  $('#g-side').innerHTML = kv([['Practice points', num(s.pts)], [game === 'ascent' ? 'Stake' : 'Current', game === 'ascent' ? s.stake : (s.hud || '—')], ['Best', num(s.best[game])]]) + `<h3 style="margin-top:12px">Recent results</h3>` + (s.hist[game].length ? kv(s.hist[game].map((r) => ['Result', r])) : '<p class="mut small">None yet.</p>');
  if ($('#g-go') && game === 'ascent') $('#g-go').textContent = s.phase === 'run' ? 'Secure points' : s.phase === 'secured' ? 'Points secured' : 'Launch';
}
function startGame(k) {
  game = k; render();
  const cv = $('#cv'); host.setCv(cv); host.setPad($('#pad'));
  cv.addEventListener('pointerdown', host.onDown); cv.addEventListener('pointerup', host.onUp); cv.addEventListener('pointermove', host.onMove);
  $('#pad').addEventListener('keydown', host.onKey);
  host.state.hud = ''; host.openGame(k); paintGame();
}
const leaveGame = () => { if (!game) return; host.state.view = ''; game = null; };
// ---------- shell ----------
function render() {
  const nav = NAV.filter(([r]) => !S.hidden.includes(r));
  $('#side').innerHTML = `<a class="brand" href="#home"><span class="mark"><img src="img/emblem.png" alt=""></span><span class="word"><b style="color:#fff">REAL AIRDROP</b><span>INTELLIGENCE</span></span></a><nav aria-label="Main">${nav.map(([r, n]) => `<a href="#${r}" class="${r === route ? 'cur' : ''}">${P(I[r])}${n}</a>`).join('')}</nav>`;
  $('#bottom').innerHTML = [['home', 'Home'], ['tasks', 'Tasks'], ['airdrops', 'AirDrop'], ['games', 'Games'], ['missions', 'Missions'], ['wallet', 'Wallet'], ['profile', 'Profile']].filter(([r]) => !S.hidden.includes(r)).map(([r, n]) => `<a href="#${r}" class="${r === route ? 'cur' : ''}">${P(I[r])}${n}</a>`).join('');
  $('#view').innerHTML = (store.mode === 'preview' ? '<p class="small gold" style="margin:0 0 10px">Private preview · test data stays on this device</p>' : '') + VIEWS[route]();
  window.reveal?.();
}
const menu = (on) => { $('#side').classList.toggle('open', on); $('#shade').classList.toggle('open', on); };
async function go() {
  const r = location.hash.slice(1) || 'home';
  leaveGame(); route = VIEWS[r] && !S.hidden.includes(r) ? r : 'home'; menu(false);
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
    toast((store.mode === 'preview' ? 'Test entry created. ' : 'Payment confirmed. ') + e.slotId + ', entry ' + e.entry + '.'); tab.slot = +n;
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
  play: (k) => { startGame(k); return 'keep'; }, back: () => { leaveGame(); },
  stake: (v) => { if (host.state.phase !== 'run') host.setState({ stake: +v }); return 'keep'; },
  diff: (v) => { host.setState({ diff: +v }); toast(['Easy', 'Medium', 'Hard'][v] + ' speed.'); return 'keep'; },
  g: (a) => { const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[a]; if (d) host['dir_' + game]?.(...d); else if (a === 'pause') host['pause_' + game]?.(); else host['act_' + game](); paintGame(); return 'keep'; },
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
    S = await store.state(); if (route === 'games' && game) return; const y = window.scrollY; render(); window.scrollTo(0, y);
    keep.forEach(([i, v]) => { if ($('#' + i)) $('#' + i).value = v || ''; });
  } catch (e) { toast(e.message); }
});
setInterval(() => document.querySelectorAll('[data-clock]').forEach((n) => (n.textContent = weekLeft())), 1000);
window.addEventListener('hashchange', go);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
go();
})();
