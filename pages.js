// Page layouts. Each section has its own composition; the actions are the ones app.js already provides.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, act, esc, num, when, kv, tabs, coins, E, R, I, P } = X;
  const Q = window.Illus;
  const masthead = (cls, kicker, title, deck, art, extra = '') => `<header class="mast ${cls}"><div class="mast-copy"><span class="eb">${kicker}</span><h1>${title}</h1><p>${deck}</p>${extra}</div>${art ? `<div class="mast-art">${art}</div>` : ''}</header>`;
  const sh = (kicker, title, right = '') => `<div class="sh"><div><span class="eb">${kicker}</span><h2>${title}</h2></div>${right}</div>`;
  const link = (href, label, cls = '') => `<a class="btn ${cls}" href="#${href}">${label}</a>`;
  const empty = (text, href, cta) => `<div class="empty"><p>${text}</p>${href ? link(href, cta) : ''}</div>`;
  const ring = (pct, inner, label, cls = '') => `<div class="ring ${cls}" style="--p:${Math.max(0, Math.min(100, pct))}" role="img" aria-label="${label}"><div>${inner}</div></div>`;
  const current = () => X.S.visible.find((s) => s.status === 'open');
  const ASSET = { GRAM: ['gram', '#38e1ff', 'Coin of The Open Network'], NOT: ['not', '#e8ecff', 'Notcoin'], DOGS: ['dogs', '#ffc857', 'DOGS community token'] };

  // ---------- AirDrop ----------
  VIEWS.airdrops = () => {
    const S = X.S, s = current();
    return masthead('m-air', 'WEEKLY CAMPAIGN · ' + s.campaign, 'One week. Ten open doors.', 'Choose a slot, connect your wallet and take a numbered seat. The rules are published before you join.', Q.drop('A parachute delivering tokens'),
      `<div class="countline"><span class="live"></span>Week closes in <b data-clock>${X.weekLeft()}</b></div><div class="row">${link('slots', 'View / Join slots', 'pri cta')}</div>`)
      + `<div class="ticker">${[[S.visible.length, 'slots open'], [num(s.capacity), 'seats per slot'], [X.feeText(), 'joining fee']].map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`
      + sh('HOW IT FLOWS', 'From joining to distribution')
      + `<ol class="pipeline">${[['Join', 'Pick an open slot and confirm the fee in your wallet.'], ['Review', 'Eligibility is checked against the published rules.'], ['Approve', 'An administrator approves the distribution.'], ['Record', 'The transaction hash is stored beside your reward.']].map(([h, d], i) => `<li><i>${i + 1}</i><b>${h}</b><span>${d}</span></li>`).join('')}</ol>`
      + sh('CAMPAIGN ASSETS', 'Reward quantities')
      + `<div class="vaults">${E.ASSETS.map((a) => { const q = S.quantities.find((x) => x.asset === a), [img, c, d] = ASSET[a]; return `<div class="vaultc" style="--c:${c}"><img src="img/${img}.png" alt=""><b>${a}</b><small>${d}</small><span>${q ? `${q.units} base units purchased` : 'Published after verified purchase'}</span></div>`; }).join('')}</div>`
      + sh('RULES', 'Eligibility, distribution and disqualification')
      + `<div class="rulebook">${[['Who is eligible', 'A verified Tonkeeper wallet, a confirmed joining fee and acceptance of the published campaign rules.'], ['One seat per wallet', 'In each slot. The same wallet may join other slots where the campaign rules allow.'], ['What participants receive', 'Every eligible participant receives the reward stated in the rules published for their slot. Quantities are published only after the coins have been purchased and verified.'], ['How distribution works', 'It follows eligibility review and administrator approval, with the transaction hash recorded.'], ['Disqualification', 'Duplicate or automated accounts, false information or failed verification, with the reason recorded.']].map(([h, d], i) => `<details ${i ? '' : 'open'}><summary><i>§${i + 1}</i>${h}</summary><p>${d}</p></details>`).join('')}<p class="small mut">Draft rules, subject to legal approval before any public campaign. No market value or price is guaranteed.</p></div>`
      + sh('YOUR RECORD', 'Your entries')
      + (S.entries.length ? S.entries.map((e) => `<div class="stubline"><div><b>${e.slotId}</b><span>Entry ${e.entry}</span></div>${act('ticket', e.code, 'Ticket')}</div>`).join('') : empty('No entries yet. Your first ticket will appear here.', 'slots', 'Find a seat'))
      + sh('TRANSPARENCY', 'Reward distribution history')
      + (S.rewards.length ? kv(S.rewards.map((r) => [r.asset + ' · ' + E.slotId(r.slot), r.status + (r.txHash ? ' · ' + esc(r.txHash) : '')])) : empty('Nothing has been distributed.'));
  };

  // ---------- Tasks ----------
  const GROUPS = ['daily', 'social', 'special'];
  const TONE = { daily: '#38e1ff', social: '#ff7ac8', special: '#ffc857' };
  function quest(t) {
    const S = X.S, now = Date.now(), st = R.status(t, S.completions, now), live = R.live(t, now);
    const href = t.link && S.links?.[t.link];
    const right = st === 'done' ? '<span class="pill ok">Completed</span>' : st === 'pending' ? '<span class="pill wait">In review</span>' : !live ? '<span class="pill off">Not open</span>'
      : act(t.verify === 'review' ? 'proof' : 'submit', t.id, t.verify === 'checkin' ? 'Complete' : 'Verify', 'pri');
    return `<article class="quest ${st}" style="--c:${TONE[t.group] || '#8b6cff'}"><div class="q-pts"><b>+${t.points}</b><span>pts</span></div><div class="q-body"><h3>${esc(t.title)}</h3><p>${esc(t.description)}</p><small>${t.verify === 'checkin' ? 'Instant' : 'Reviewed by the team'}${t.start || t.end ? ` · ${esc(t.start || 'now')} to ${esc(t.end || 'open')}` : ''}${/^https:\/\//.test(href || '') ? ` · <a href="${esc(href)}" target="_blank" rel="noopener">Open</a>` : ''}${st === 'rejected' ? ' · Not accepted, try again' : ''}</small></div><div class="q-act">${right}</div>
      ${X.proofOpen === t.id && st !== 'done' && st !== 'pending' ? `<div class="proof"><input id="proof" placeholder="Username or link as proof" aria-label="Proof">${act('submit', t.id, 'Send', 'gold')}</div>` : ''}</article>`;
  }
  VIEWS.tasks = () => {
    const S = X.S, i = X.tab.tasks || 0, g = GROUPS[i];
    const list = S.tasks.filter((t) => t.group === g && (t.active || t.id === 'promo'));
    const daily = S.tasks.filter((t) => t.group === 'daily' && t.active), done = daily.filter((t) => R.status(t, S.completions, Date.now()) === 'done').length;
    const intro = [['Today’s rhythm', 'Small actions, refreshed each day.'], ['Spread the word', 'Follow and share, then send proof for review.'], ['Bigger moments', 'Weekly and limited campaigns with larger point awards.']][i];
    return `<div class="quests"><div class="head"><h1>Tasks Center</h1><span class="pill wait">${num(X.points())} points</span></div>
      <section class="today">${ring(daily.length ? (done / daily.length) * 100 : 0, `<b>${done}/${daily.length}</b><span>today</span>`, `${done} of ${daily.length} daily tasks done`)}<div><span class="eb">DAILY PROGRESS</span><h2>${done === daily.length && done ? 'All done for today.' : 'Keep your streak moving.'}</h2><p>Points are counted only after a task is verified.</p></div></section>
      ${tabs('tasks', ['Daily', 'Social', 'Special campaigns'])}
      ${sh(intro[1], intro[0])}<div class="stack">${list.map(quest).join('')}</div>
      <p class="small mut">Points are not money. They have no cash value. You can convert them to in-app coins.</p></div>`;
  };

  // ---------- Wallet ----------
  VIEWS.wallet = () => {
    const S = X.S, w = S.user?.wallet, preview = X.store.mode === 'preview' && !X.store.live;
    const state = w ? (preview ? 'Test wallet' : 'Verified') : 'Not connected';
    const records = [...S.payments.map((x) => [E.slotId(x.slot) + ' fee · ' + X.gram(x.nano), x.status + (x.txHash ? '<br><span class="small">' + esc(x.txHash) + '</span>' : '')]), ...S.rewards.map((r) => [r.asset, r.status + ' ' + esc(r.txHash || '')])];
    return `<div class="walletpg"><div class="head"><h1>Wallet</h1><span class="pill ${w ? 'ok' : 'off'}">${state}</span></div>
      <section class="wcard ${w ? 'on' : ''}"><div class="wc-top"><span>TONKEEPER · TON</span><img src="img/emblem.png" alt=""></div><div class="wc-chip"></div><p class="wc-addr">${w ? esc(w) : '•••• •••• •••• ••••'}</p><div class="wc-bot"><span>${state}</span><img src="img/gram.png" alt="GRAM"></div></section>
      <div class="row wc-actions">${w ? act('disconnect', '', 'Disconnect') : act('connect', '', preview ? 'Connect a test wallet' : 'Connect Tonkeeper', 'pri cta')}<a class="btn" href="https://tonkeeper.com" target="_blank" rel="noopener">Get Tonkeeper ↗</a></div>
      <p class="mut">Connecting uses TON Connect and a free signed message. You never need to send any coin to prove ownership.</p>
      ${sh('THREE STEPS', 'How connecting works')}
      <ol class="pipeline three">${[['Open', 'Your Tonkeeper app shows the connection request.'], ['Sign', 'Approve a free message. It cannot move funds.'], ['Done', 'The wallet is linked to your profile.']].map(([h, d], i) => `<li><i>${i + 1}</i><b>${h}</b><span>${d}</span></li>`).join('')}</ol>
      ${sh('LEDGER', 'Transaction and reward records')}${records.length ? kv(records) : empty('No transactions yet.')}
      <section class="guard">${Q.shield('A shield protecting a lock')}<div><h2>Protect your wallet</h2><p>We never ask for your seed phrase, private key, wallet password or one-time code. Anyone who does is not us.</p></div></section></div>`;
  };

  // ---------- Point Center ----------
  VIEWS.points = () => {
    const S = X.S, total = X.points();
    return `<div class="pointpg"><div class="head"><h1>Point Center</h1>${link('tasks', 'Earn points', 'pri')}</div>
      <section class="orb"><div class="orb-core"><b>${num(total)}</b><span>points</span></div><p>Points have no cash value and are separate from your wallet balance. Game entry uses points and wins add them.</p></section>
      ${sh('THREE PATHS', 'Ways to earn')}
      <div class="paths">${[['tasks', 'Daily tasks', 'Check in and complete today’s list.', I.tasks, '#38e1ff'], ['missions', 'Missions', 'Reach a goal and claim it once.', I.missions, '#43f5a8'], ['games', 'Arcade', 'Practice freely; verified wins pay capped points, counted separately.', I.games, '#ff7ac8']].map(([href, h, d, ic, c]) => `<a href="#${href}" style="--c:${c}"><i>${P(ic)}</i><div><b>${h}</b><span>${d}</span></div><em>→</em></a>`).join('')}</div>
      ${sh('STATEMENT', 'History')}
      ${S.ledger.length ? `<ol class="timeline">${S.ledger.slice().reverse().map((l) => `<li class="ev points"><i>${P(I.points)}</i><div><b>${esc(l.reason)}</b><span>${when(l.at)}</span></div><em>${l.points > 0 ? '+' : ''}${l.points}</em></li>`).join('')}</ol>` : empty('No points yet. Your first check-in is waiting.', 'tasks', 'Check in')}</div>`;
  };

  // ---------- NFT Studio ----------
  VIEWS.studio = () => {
    const price = 'Asking price (GRAM)';
    const e = X.draftEdit();
    return `<div class="studiopg">` + masthead('m-studio', 'NFT STUDIO', 'Your idea, on the easel.', 'Describe it, shape it, then save it or send it for review. Nothing is minted or charged here.', Q.studio('A sentence becoming artwork'), `<div class="row">${link('market', 'Marketplace')}</div>`)
      + `<div class="atelier"><section class="bench"><span class="stepno">01</span><h2>Describe your artwork</h2><label for="prompt">Text prompt</label><textarea id="prompt" rows="3" placeholder="A luminous AI guardian above a floating city"></textarea><div class="row" style="margin-top:10px">${act('nogen', '', 'Generate image', 'pri')}</div><p class="small gold">AI generation is not connected yet. No image is generated in this preview.</p></section>
        <section class="easel"><span class="stepno">02</span><h2>Preview and edit sample artwork</h2><div class="canvasframe">${X.art(0, e.hue, e.rot)}</div><div class="toolbar">${act('edit', 'rot', '⟳ Rotate')}${act('edit', 'hue', '◐ Change colour')}${act('edit', 'reset', 'Reset')}</div></section>
        <section class="bench"><span class="stepno">03</span><h2>Save and submit</h2><label for="title">Title</label><input id="title" maxlength="60" placeholder="Name your piece"><label for="price">${price}</label><input id="price" inputmode="decimal" placeholder="Optional"><div class="row" style="margin-top:12px">${act('draft', 'Saved', 'Save creation')}${act('draft', 'Submitted for review', 'Submit for listing', 'pri')}</div>${kv([['Listing fee', 'Set by administrator'], ['Fee payment', 'Switched off'], ['Minting', 'Separate step, not active'], ['Blockchain transaction', 'None']])}</section></div></div>`;
  };

  // ---------- Marketplace ----------
  VIEWS.market = () => {
    const t = X.tab.market || 0, cat = X.category(), drafts = X.drafts();
    const frame = (art, title, meta, action, k = '') => `<figure class="frame ${k}"><div class="mat">${art}</div><figcaption><b>${title}</b><span>${meta}</span></figcaption>${action}</figure>`;
    return `<div class="marketpg">` + masthead('m-market', 'MARKETPLACE', 'The gallery floor.', 'Browse sample collections and keep your own creations. Buying and selling are not yet active.', Q.gallery('Three framed artworks'), `<div class="row">${link('studio', 'Create', 'pri')}</div>`)
      + tabs('market', ['Browse', 'My listings'])
      + (t === 0 ? `<div class="chips">${['All', 'Art', 'Collectible', 'Pass artwork'].map((c) => act('cat', c, c, cat === c ? 'on' : '')).join('')}</div><p class="small gold">Sample listings. Buying is not active.</p><div class="gallery">${X.listings().map((l, i) => [l, i]).filter(([l]) => cat === 'All' || l[1] === cat).map(([l, i]) => frame(X.art(l[2]), l[0], l[1] + ' · Sample', act('item', i, 'Details'))).join('')}</div>`
        : (drafts.length ? `<div class="gallery">${drafts.map((d, i) => frame(X.art(0, d.hue, d.rot), esc(d.title), esc(d.price || 'No price') + ' GRAM · ' + esc(d.status), act('remove', i, 'Remove'))).join('')}</div>` : `<div class="empty big">${Q.studio('')}<p>Nothing saved yet. Create artwork in the NFT Studio.</p>${link('studio', 'Start creating', 'pri')}</div>`)) + '</div>';
  };
  VIEWS.item = () => {
    const l = X.listings()[X.tab.item || 0];
    return `<div class="marketpg"><div class="head"><h1>${l[0]}</h1>${link('market', '← Marketplace')}</div><figure class="frame solo"><div class="mat">${X.art(l[2])}</div></figure>
      <div class="placard"><span class="eb">COLLECTION CARD</span>${kv([['Category', l[1]], ['Status', 'Sample listing'], ['Minted', 'No'], ['Price', 'Not for sale']])}</div></div>`;
  };

  // ---------- Roadmap ----------
  const PHASES = [['p1', 'Phase 1', 'Weekly Airdrop Launch and Community Building', 'Open the doors and earn trust.', ['Weekly airdrop campaigns for GRAM, NOT and DOGS', 'Community growth on Instagram, Facebook and other platforms', 'NFT passes for early participants']], ['p2', 'Phase 2', 'NFT Pass Benefits', 'Give loyalty something to hold.', ['Extra campaign benefits for pass holders', 'VIP community features']], ['p3', 'Phase 3', 'Ecosystem Features', 'More ways to take part.', ['Community challenges and missions', 'Digital collectibles']], ['p4', 'Phase 4', 'Scaling and Ecosystem Expansion', 'Widen the horizon carefully.', ['Wider platform features', 'Partnerships to be explored']]];
  VIEWS.roadmap = () => masthead('m-road', 'ROADMAP', 'The route ahead.', 'Four phases, each marked as planned until it has been delivered and tested.', Q.route('A route with four waypoints'))
    + `<ol class="road">${PHASES.map(([img, n, t, motto, l], i) => `<li class="rv"><i>${i + 1}</i><div class="road-card"><div class="road-img" style="background-image:url(img/${img}.jpg)"><span>${n} · PLANNED</span></div><h2>${t}</h2><p class="motto">${motto}</p><ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul></div></li>`).join('')}</ol>`;

  // ---------- Community ----------
  VIEWS.community = () => masthead('m-comm', 'COMMUNITY', 'Built with the people in it.', 'Follow announcements, ask questions and help shape what comes next.', Q.network('A connected community'))
    + sh('WHERE TO FIND US', 'Follow us') + X.socials()
    + sh('HOUSE RULES', 'How we treat each other')
    + `<div class="creed">${[['Be genuine', 'One person, one account. Contribution matters more than noise.'], ['Stay safe', 'No one from the team will ask for wallet secrets or send surprise payment requests.'], ['Speak up', 'Ideas and problems are welcome. New features arrive only after review and approval.']].map(([h, d], i) => `<div><b>0${i + 1}</b><h3>${h}</h3><p>${d}</p></div>`).join('')}</div>`;

  // ---------- FAQ and support ----------
  const FAQ = [['Joining', [['How do I take part?', 'Open a slot, connect Tonkeeper and pay the joining fee. Your seat is assigned after the payment is confirmed on the blockchain. Payments are not open yet.'], ['What is the joining fee?', 'The proposed fee is 5 GRAM for each slot seat, plus the network fee. No fee is being collected yet.'], ['Can I join more than one slot?', 'One seat per wallet in each slot.'], ['What happens when a slot is full?', 'It closes and a new slot opens, so ten are always open.']]], ['Points and rewards', [['Are points money?', 'No. Points have no cash value and no conversion is offered.'], ['When are reward quantities shown?', 'After the coins have been purchased and verified.']]]];
  VIEWS.faq = () => masthead('m-faq', 'HELP CENTRE', 'Good questions, straight answers.', 'The essentials about seats, fees and points.', Q.talk('Speech bubbles'))
    + FAQ.map(([g, list]) => sh('TOPIC', g) + `<div class="rulebook">${list.map(([q, a], i) => `<details><summary><i>Q${i + 1}</i>${q}</summary><p>${a}</p></details>`).join('')}</div>`).join('')
    + `<section class="closer"><h3>Still unsure?</h3><p>Read the campaign rules or contact the team.</p><div class="row">${link('airdrops', 'Campaign rules')}${link('support', 'Support', 'pri')}</div></section>`;
  VIEWS.support = () => {
    const u = X.S.links?.support;
    return masthead('m-support', 'SUPPORT', 'We are here to help.', 'Never share wallet secrets with anyone, including people claiming to be support.', Q.talk('A support conversation'),
      `<div class="row">${/^https:\/\//.test(u || '') ? `<a class="btn pri" href="${esc(u)}" target="_blank" rel="noopener">Contact support</a>` : act('nolink', 'Support', 'Contact support', 'pri')}${link('faq', 'Read the FAQ')}</div>`)
      + sh('PLAIN TERMS', 'Terms, privacy and risk')
      + `<div class="terms">${[['Fair use', 'One account per wallet. Automated or duplicate accounts are not permitted.'], ['Refunds', 'The joining fee refund policy must be published before payments open.'], ['Privacy', 'Only the information needed for verification and campaigns is collected.'], ['Risk', 'Digital-asset values can rise or fall sharply, and blockchain transfers cannot normally be reversed.'], ['Availability', 'It depends on the laws that apply where you live.']].map(([h, d]) => `<div><h3>${h}</h3><p>${d}</p></div>`).join('')}<p class="small mut">Draft outline, subject to legal review.</p></div>`;
  };

  // ---------- Coming soon and install ----------
  VIEWS.coin = () => `<div class="coinpg"><h1 class="sr">Coming Soon</h1><section class="teaser"><div class="mystery"><i></i></div><span class="eb">COMING SOON</span><h2 class="ed-title">Something <em>new</em> is taking shape.</h2><p>Our own ecosystem coin is planned. Its name and design remain confidential. It has not been issued and is not on sale.</p></section>
    ${sh('UNDER CONSIDERATION', 'Planned purpose and utility')}<div class="creed">${[['Access', 'Selected platform features.'], ['Fees', 'Use within the ecosystem.'], ['Participation', 'Staking and governance, subject to legal and technical review.']].map(([h, d], i) => `<div><b>0${i + 1}</b><h3>${h}</h3><p>${d}</p></div>`).join('')}</div><p class="small mut">No supply, price, listing or release date has been decided.</p></div>`;
  VIEWS.install = () => masthead('m-install', 'INSTALL', 'Keep it one tap away.', 'Add the app to your home screen. It opens full screen, like any other app.', Q.phone('A phone adding the app'))
    + `<div class="guides">${[['Android (Chrome)', ['Open this app’s web address in Chrome', 'Tap the ⋮ menu', 'Tap <b>Add to Home screen</b>, then <b>Install</b>'], act('install', '', 'Install now', 'pri')], ['iPhone and iPad (Safari)', ['Open this app’s web address in Safari', 'Tap Share', 'Tap <b>Add to Home Screen</b>'], '']].map(([h, steps, b]) => `<section><h2>${h}</h2><ol>${steps.map((s, i) => `<li><i>${i + 1}</i><span>${s}</span></li>`).join('')}</ol>${b}</section>`).join('')}</div><p class="small mut">Installing works from the app’s own web address over HTTPS.</p>`;
});
