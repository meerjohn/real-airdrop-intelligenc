// Profile, referrals, badges and missions.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, head, kv, act, esc, num, when, tabs, R, I, P } = X;
  const F = window.AirdropReferral, tab = X.tab;
  const METAL = { bronze: ['#ffd9b0', '#c9773b', '#6b3410'], silver: ['#ffffff', '#aebbd0', '#56627a'], gold: ['#fff3bd', '#eeb733', '#8a5a00'], platinum: ['#f1ffff', '#8fd6dc', '#2d6f7c'], diamond: ['#e8f7ff', '#4fc3ff', '#1d46b8'], master: ['#f3dcff', '#a45cff', '#3d128c'], conqueror: ['#fff0c2', '#ff5a4d', '#7a0a2a'] };
  // Bevelled metal medal with a crown that grows with the level.
  function badge(id, on = true, size = 74) {
    const [hi, mid, lo] = METAL[id], i = F.LEVELS.findIndex((l) => l.id === id), u = id + (on ? 1 : 0) + size;
    const star = (x, y, r) => `<path d="M${x} ${y - r}l${r * .29} ${r * .68} ${r * .71} ${r * .06}-${r * .54} ${r * .48} ${r * .16} ${r * .72}-${r * .62}-${r * .38}-${r * .62} ${r * .38} ${r * .16}-${r * .72}-${r * .54}-${r * .48} ${r * .71}-${r * .06}z"/>`;
    const crown = i > 4 ? '<path d="M30 33l9 8 11-17 11 17 9-8-4 22H34z"/>' : i === 4 ? '<path d="M37 30h26l10 13-23 27-23-27z"/>' : star(50, 47, 17 + i);
    const pips = Array.from({ length: Math.min(i + 1, 5) }, (_, k) => star(50 + (k - (Math.min(i + 1, 5) - 1) / 2) * 9, 73, 3.6)).join('');
    return `<svg class="medal ${on ? '' : 'off'}" width="${size}" height="${size * 1.1}" viewBox="0 0 100 110" role="img" aria-label="${id} badge${on ? '' : ', locked'}">
      <defs><linearGradient id="a${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset=".62" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient><linearGradient id="b${u}" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient><clipPath id="c${u}"><path d="M50 3l43 22v45L50 107 7 70V25z"/></clipPath></defs>
      <path d="M50 3l43 22v45L50 107 7 70V25z" fill="url(#a${u})"/><path d="M50 14l33 17v35L50 95 17 66V31z" fill="url(#b${u})" stroke="${lo}" stroke-width="1.5"/>
      <g fill="url(#a${u})" stroke="${lo}" stroke-width="1.6">${crown}</g><g fill="${hi}">${pips}</g>
      <g clip-path="url(#c${u})">${on ? '<rect class="shine" x="-50" y="-10" width="16" height="140" fill="#fff" opacity=".45" transform="skewX(-20)"/>' : ''}</g></svg>`;
  }
  const bar = (v, max) => `<div class="bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></div>`;
  const link = (code) => (X.store.mode === 'server' ? location.origin + '/?ref=' + code : null);
  const GAME = { forge: 'Block Forge', merge: 'Core Merge', sort: 'Energy Sort', rush: 'Neon Rush', survivor: 'Nova Survivor' };
  const MEANING = { bronze: 'First signal', silver: 'Circle builder', gold: 'Community anchor', platinum: 'Network maker', diamond: 'Movement leader', master: 'Ecosystem champion', conqueror: 'Legend of the network' };
  const ring = (pct, inner, label, cls = '') => `<div class="ring ${cls}" style="--p:${Math.max(0, Math.min(100, pct))}" role="img" aria-label="${label}"><div>${inner}</div></div>`;
  const panel = (kicker, title, body, cls = '') => `<section class="panel ${cls}"><span class="eb">${kicker}</span><h2>${title}</h2>${body}</section>`;
  const empty = (text, href, cta) => `<div class="empty"><p>${text}</p>${href ? `<a class="btn" href="#${href}">${cta}</a>` : ''}</div>`;
  const titleOf = (S, id) => S.tasks.find((k) => k.id === id)?.title || id;
  const missionsDone = (S) => S.completions.filter((c) => c.status === 'done' && S.tasks.find((k) => k.id === c.task)?.group !== 'daily').length;

  // ---------- overview ----------
  function week(S) {
    const day = 864e5, now = Date.now();
    const days = Array.from({ length: 7 }, (_, i) => { const k = new Date(now - (6 - i) * day).toISOString().slice(0, 10); return { k, v: S.ledger.filter((l) => l.points > 0 && new Date(l.at).toISOString().slice(0, 10) === k).reduce((a, l) => a + l.points, 0) }; });
    const max = Math.max(10, ...days.map((d) => d.v)), sum = days.reduce((a, d) => a + d.v, 0);
    return panel('LAST 7 DAYS', 'Points momentum', `<div class="chart" role="img" aria-label="${sum} task points in the last seven days">${days.map((d) => `<div><b>${d.v || ''}</b><i style="height:${Math.max(3, (d.v / max) * 100)}%"></i><span>${new Date(d.k).toLocaleDateString('en-GB', { weekday: 'narrow', timeZone: 'UTC' })}</span></div>`).join('')}</div><p class="small mut">${sum ? num(sum) + ' task points earned this week.' : 'Your task points will appear here day by day.'}</p>`);
  }
  function overview(S) {
    const w = S.user?.wallet, v = S.user?.verified, preview = X.store.mode === 'preview';
    const steps = [['Connect wallet', !!w, 'wallet'], ['Verify yourself', !!v, 'verify'], ['Join a slot', S.entries.length > 0, 'slots'], ['Finish a mission', missionsDone(S) > 0, 'missions'], ['Invite a friend', S.referral.dates.length > 0, 'profile']];
    const done = steps.filter((s) => s[1]).length, next = steps.findIndex((s) => !s[1]);
    const drafts = X.drafts();
    return panel('YOUR JOURNEY', done === steps.length ? 'Journey complete' : `${done} of ${steps.length} milestones`, `<ol class="journey">${steps.map(([n, ok, href], i) => `<li class="${ok ? 'ok' : i === next ? 'now' : ''}"><i>${ok ? '✓' : i + 1}</i><span>${n}</span>${i === next ? `<a href="#${href}" ${href === 'profile' ? 'data-act="tab" data-arg="profile:1"' : ''}>Start →</a>` : ''}</li>`).join('')}</ol>`)
      + week(S)
      + panel('ACCOUNT', 'At a glance', `<div class="glance">${[['Wallet', w ? `<span class="small">${esc(w.slice(0, 22))}</span>` : 'Not connected'], ['Wallet type', !w ? '—' : preview ? 'Test wallet' : 'Verified by signature'], ['Verification', v === 'test' ? 'Test only' : v ? 'Verified' : '<a href="#verify">Verify yourself</a>'], ['Coin exchange', 'Not open yet']].map(([k, val]) => `<div><span>${k}</span><b>${val}</b></div>`).join('')}</div>`)
      + panel('SEATS', 'Joined slots', S.entries.length ? S.entries.map((e) => `<div class="stubline"><div><b>${e.slotId} · entry ${e.entry}</b><span>${esc(e.campaign)}</span></div>${act('ticket', e.code, 'Ticket')}</div>`).join('') : empty('Your numbered seats will live here.', 'slots', 'See open slots'))
      + panel('GALLERY', 'NFT collection', drafts.length ? `<div class="minis">${drafts.slice(0, 6).map((d) => `<figure>${X.art(0, d.hue, d.rot)}<figcaption>${esc(d.title || 'Untitled')}<br><span>${esc(d.status || 'Saved')} · not minted</span></figcaption></figure>`).join('')}</div>` : empty('Nothing on the walls yet. Saved artwork appears here.', 'studio', 'Open NFT Studio'));
  }
  // ---------- referrals ----------
  function referrals(S) {
    const r = S.referral, n = r.dates.length, nx = F.next(n), lv = F.level(n), p = S.profile || {}, preview = X.store.mode === 'preview';
    const sum = (status) => X.gram(r.commissions.filter((c) => c.status === status).reduce((a, c) => a + BigInt(c.amountNano), 0n));
    const how = `<section class="rf-hero">${window.Illus.refer('Two members connected by an invitation')}<span class="eb">REFERRAL JOURNEY</span><h2 class="ed-title">Bring people in. <em>Rise</em> together.</h2><p>Invite someone who will genuinely take part. When they qualify, it counts towards your next badge.</p></section>
      <ol class="rf-steps">${[['Share your code', 'Send your personal code or link to someone you know.'], ['They join', 'Your friend enters your code once. It cannot be changed afterwards.'], ['They qualify', r.rule === 'verified' ? 'The referral counts when they pass face verification.' : 'The referral counts when they hold a confirmed, paid slot.'], ['You level up', 'Your count rises, new badges unlock and you climb the leaderboard.']].map(([h, d], i) => `<li><i>${i + 1}</i><div><h3>${h}</h3><p>${d}</p></div></li>`).join('')}</ol>
      <div class="benefits">${[['Achievement badges', 'Seven levels, from Bronze to Conqueror.'], ['Public standing', 'Successful referrers appear on the leaderboard.'], ['Commission', r.percent ? r.percent + '% of the joining fee, shown below as pending or confirmed.' : 'No rate has been published, so nothing is earned yet.']].map(([h, d]) => `<div><h4>${h}</h4><p>${d}</p></div>`).join('')}</div>`;
    if (!p.code) return how + panel('YOUR INVITATION', 'Get your referral code', preview ? '<p class="mut">Connect your wallet to receive your referral code.</p><a class="btn pri" href="#wallet">Open wallet</a>' : '<p class="mut">Sign in to receive your referral code.</p><a class="btn pri" href="#account">Sign in</a>', 'invite');
    return how
      + panel('YOUR INVITATION', 'Your referral code', `<div class="code">${esc(p.code)}</div><p class="small mut">${link(p.code) ? esc(link(p.code)) : 'Your referral link is created when the site has a public web address.'}</p>${act('copy', link(p.code) || p.code, link(p.code) ? 'Copy link' : 'Copy code', 'pri')}`, 'invite')
      + panel('PROGRESS', nx ? 'Next: ' + nx.name : 'Highest level reached', `<div class="rf-prog">${ring(nx ? (n / nx.need) * 100 : 100, `<b>${num(n)}</b><span>${nx ? 'of ' + num(nx.need) : 'referrals'}</span>`, num(n) + ' successful referrals')}<div class="rf-stats">${[['Invited', r.invited], ['Successful', n], ['Level', lv?.name || 'None']].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div></div><p class="small mut">Own codes, repeat accounts and members referring each other are refused.</p>`)
      + panel('COMMISSION', 'Commission', `${r.percent ? kv([['Rate', r.percent + '% of the joining fee'], ['Pending', sum('pending')], ['Confirmed', sum('confirmed')]]) : '<p class="small mut">No commission rate has been set. Nothing is earned until the team publishes one.</p>'}${r.commissions.length ? kv(r.commissions.map((c) => [when(c.at) + ' · ' + esc(c.status), X.gram(c.amountNano)])) : ''}`)
      + panel('STANDINGS', 'Leaderboard', r.leaderboard.length ? `<ol class="board">${r.leaderboard.map((l, i) => `<li class="p${i + 1}"><i>${i + 1}</i><span>${esc(l.name)}</span><b>${num(l.count)}</b></li>`).join('')}</ol>` : empty('No successful referrals yet. The first name on the board could be yours.'))
      + (r.referred ? panel('INVITED BY', 'Code recorded', '<p class="small mut">A referral code is recorded for your account.</p>') : panel('JOINING SOMEONE?', 'Have a referral code?', `<input id="refcode" placeholder="R-XXXXXXXX" aria-label="Referral code" value="${esc(X.ls.get('airdrop-ref') || '')}"><div style="margin-top:8px">${act('refer', '', 'Apply code')}</div>`))
      + (preview && X.store.testing ? panel('PREVIEW ONLY', 'Preview test control', `<p class="small mut">Adds made-up referrals so you can see badges unlock. These are not real members.</p><div class="row">${act('testRef', 1, '+1')}${act('testRef', 10, '+10')}${act('testRef', 100, '+100')}${act('testRef', 0, 'Clear')}</div>`, 'testbox') : '');
  }
  // ---------- badges ----------
  function badges(S) {
    const d = S.referral.dates, n = d.length, nx = F.next(n), lv = F.level(n), show = nx || lv;
    const earned = F.LEVELS.filter((l) => n >= l.need).length;
    return `<section class="hall"><span class="eb">HALL OF ACHIEVEMENT</span><h2 class="ed-title">${earned ? `<em>${earned}</em> of ${F.LEVELS.length} earned` : 'Seven honours <em>await</em>'}</h2>
        <div class="spot">${badge(show.id, !nx, 132)}</div><h3>${nx ? 'Next: ' + nx.name : lv.name}</h3><p>${MEANING[show.id]}${nx ? ` · ${num(nx.need - n)} more successful referral${nx.need - n > 1 ? 's' : ''} to unlock` : ''}</p>${nx ? bar(n, nx.need) : ''}</section>
      <div class="badges">${F.LEVELS.map((l) => { const on = n >= l.need; return `<div class="bd ${on ? 'on' : ''}" style="--m:${METAL[l.id][1]}">${badge(l.id, on, 70)}<div><small>${MEANING[l.id]}</small><b>${l.name}</b><span>${num(l.need)} referral${l.need > 1 ? 's' : ''}</span><span class="${on ? 'gold' : ''}">${on ? 'Earned ' + new Date(d[l.need - 1]).toLocaleDateString('en-GB') : num(n) + ' / ' + num(l.need)}</span>${on ? '' : bar(n, l.need)}</div></div>`; }).join('')}</div>`;
  }
  // ---------- history: one timeline ----------
  const KINDS = [['all', 'Everything'], ['points', 'Points'], ['mission', 'Missions'], ['money', 'Rewards & payments'], ['game', 'Games']];
  function history(S) {
    const preview = X.store.mode === 'preview', f = tab.hist || 'all';
    const items = [
      ...S.ledger.map((l) => ({ k: 'points', at: l.at, title: esc(l.reason), sub: 'Points', value: (l.points > 0 ? '+' : '') + l.points })),
      ...S.completions.filter((c) => c.status === 'done' && ['mission', 'special'].includes(S.tasks.find((k) => k.id === c.task)?.group)).map((c) => ({ k: 'mission', at: c.at, title: esc(titleOf(S, c.task)), sub: 'Completed', value: '✓' })),
      ...S.rewards.map((r) => ({ k: 'money', at: r.at || r.createdAt, title: esc(r.asset) + ' reward · slot ' + r.slot, sub: esc(r.status), value: esc(r.units) })),
      ...(S.payments || []).map((q) => ({ k: 'money', at: q.createdAt, title: 'Joining fee · slot ' + q.slot, sub: esc(q.status) + ' · ' + esc(q.txHash || 'no transaction'), value: X.gram(q.nano) })),
      ...(S.arcade?.runs || []).slice(0, 30).map((r) => ({ k: 'game', at: r.at || r.createdAt, title: GAME[r.game] + ' · ' + (r.mode === 'daily' ? 'daily' : 'level ' + r.level), sub: r.won ? 'Victory' : 'Defeat', value: num(r.score) })),
    ].filter((x) => f === 'all' || x.k === f).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).slice(0, 80);
    let last = '';
    const rows = items.map((x) => {
      const day = x.at ? new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Earlier';
      const head = day !== last ? `<li class="day">${(last = day)}</li>` : '';
      return head + `<li class="ev ${x.k}"><i>${P({ points: I.points, mission: I.missions, money: I.wallet, game: I.games }[x.k])}</i><div><b>${x.title}</b><span>${x.sub}${x.at ? ' · ' + new Date(x.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span></div><em>${x.value}</em></li>`;
    }).join('');
    return `<section class="tl-head"><span class="eb">ACTIVITY</span><h2 class="ed-title">Your <em>story</em> so far.</h2><p>Points, missions, rewards, payments and games in one timeline.${preview ? ' Preview joins move no money.' : ''}</p></section>
      <div class="chips" role="group" aria-label="Filter history">${KINDS.map(([k, n]) => act('hist', k, n, k === f ? 'on' : '')).join('')}</div>
      ${items.length ? `<ol class="timeline">${rows}</ol>` : `<div class="empty big">${window.Illus.route('')}<p>Nothing here yet. Your first check-in, mission or game will start the timeline.</p><a class="btn pri" href="#tasks">Start with a task</a></div>`}`;
  }
  A.hist = (k) => { tab.hist = k; };
  // ---------- settings ----------
  function settings(S) {
    const p = S.profile || {}, w = S.user?.wallet, preview = X.store.mode === 'preview';
    const group = (title, note, body) => `<section class="setg"><header><h2>${title}</h2><p>${note}</p></header><div class="setb">${body}</div></section>`;
    const row = (title, note, control) => `<div class="setr"><div><b>${title}</b><span>${note}</span></div>${control}</div>`;
    return group('Identity', 'How you appear inside the platform.', `<div class="idrow"><div class="ava">${p.avatar ? `<img src="${p.avatar}" alt="">` : P(I.profile)}</div><div><label for="p-pic">Profile picture</label><input id="p-pic" type="file" accept="image/*"></div></div><label for="p-name">Username</label><input id="p-name" maxlength="20" value="${esc(p.username || '')}" placeholder="Choose a username"><label for="p-full">Full name</label><input id="p-full" maxlength="60" value="${esc(p.fullName || '')}" placeholder="Optional"><div style="margin-top:14px">${act('saveProfile', '', 'Save profile', 'pri', !p.uid)}</div>${p.uid ? '' : '<p class="small mut">Connect your wallet to save a profile.</p>'}`)
      + group('Wallet and security', 'Your keys never leave your wallet.', row('Tonkeeper', w ? esc(w.slice(0, 26)) + '…' : 'Not connected', w ? act('disconnect', '', 'Disconnect') : act('connect', '', preview ? 'Connect a test wallet' : 'Connect Tonkeeper', 'pri')) + row('Verification', S.user?.verified === 'test' ? 'Test status only' : S.user?.verified ? 'Verified' : 'Not verified', '<a class="btn" href="#verify">Manage</a>') + '<p class="small gold">We never ask for your seed phrase, private key, wallet password or one-time code.</p>')
      + group('App and help', 'Install the app, or get in touch.', row('Install on this device', 'Open it like any other app', '<a class="btn" href="#install">Install</a>') + row('Questions', 'Fees, slots and points', '<a class="btn" href="#faq">FAQ</a>') + row('Support, terms and privacy', 'Contact and draft policies', '<a class="btn" href="#support">Open</a>') + (preview ? row('Admin preview', 'Try the management controls on this device', '<a class="btn" href="#admin">Admin preview</a>') : ''));
  }
  VIEWS.profile = () => {
    const S = X.S, p = S.profile || {}, t = tab.profile || 0;
    const n = S.referral.dates.length, lv = F.level(n), nx = F.next(n);
    const earned = F.LEVELS.filter((l) => n >= l.need).length;
    const top = `<section class="passport">${ring(nx ? (n / nx.need) * 100 : 100, `<div class="ava">${p.avatar ? `<img src="${p.avatar}" alt="Profile picture">` : P(I.profile)}</div>`, 'Progress to the next badge', 'ava-ring')}
        <div class="who"><span class="eb">${lv ? lv.name.toUpperCase() + ' MEMBER' : 'MEMBER PASSPORT'}</span><h2>${esc(p.fullName || p.username || 'Member')}</h2><div class="small mut">${p.username ? '@' + esc(p.username) + ' · ' : ''}${p.uid || 'Not signed in'}</div>
        <span class="pill ${S.user?.verified ? 'ok' : 'wait'}">${S.user?.verified === 'test' ? 'Test status' : S.user?.verified ? 'Verified' : 'Not verified'}</span></div>${lv ? badge(lv.id, true, 52) : ''}</section>
      <div class="vitals">${[['Points', num(X.points()), I.points, '#ffc857'], ['Badges', earned + '/' + F.LEVELS.length, I.profile, '#ff7ac8'], ['Missions', missionsDone(S), I.missions, '#43f5a8'], ['Slots', S.entries.length, I.slots, '#38e1ff']].map(([k, v, ic, c]) => `<div style="--c:${c}">${P(ic)}<b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
    const panes = [overview, referrals, badges, history, settings];
    return `<div class="profile">` + head('Profile') + top + tabs('profile', ['Overview', 'Referrals', 'Badges', 'History', 'Settings']) + `<div class="stack pane p${t}">${panes[t](S)}</div></div>`;
  };
  A.copy = async (v) => { try { await navigator.clipboard.writeText(v); X.toast('Copied.'); } catch { X.toast('Copy is blocked here. Select the text instead.'); } return 'keep'; };
  A.refer = async () => X.toast(await X.store.refer(document.querySelector('#refcode').value));
  A.saveProfile = async () => X.toast(await X.store.saveProfile({ username: document.querySelector('#p-name').value, fullName: document.querySelector('#p-full').value, avatar: picked ?? X.S.profile.avatar }));
  let picked;
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'p-pic' || !e.target.files[0]) return;
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'), s = Math.min(img.width, img.height); c.width = c.height = 96; c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96); picked = c.toDataURL('image/jpeg', .8); URL.revokeObjectURL(img.src); X.toast('Picture ready. Press Save profile.'); };
    img.onerror = () => X.toast('That file is not a picture.');
    img.src = URL.createObjectURL(e.target.files[0]);
  });
  // Celebrate a newly reached level.
  function unlock(lv) {
    const o = document.createElement('div'); o.className = 'unlock'; o.setAttribute('role', 'dialog');
    o.innerHTML = `<div>${'<i></i>'.repeat(18)}${badge(lv.id, true, 150)}<h2>${lv.name} unlocked</h2><p class="mut small">${X.store.mode === 'preview' ? 'Shown with test referrals.' : num(lv.need) + ' successful referrals.'}</p><button type="button" class="btn pri">Continue</button></div>`;
    o.querySelectorAll('i').forEach((s, i) => { s.style.cssText = `--a:${i * 20}deg;--d:${(i % 5) * 60}ms`; });
    o.querySelector('button').onclick = () => o.remove(); document.body.appendChild(o);
  }
  A.testRef = async (n) => {
    const before = F.level(X.S.referral.dates.length); X.store.admin.testReferrals(+n);
    const after = F.level((await X.store.state()).referral.dates.length); if (after && after.id !== before?.id) unlock(after);
  };
  // ---------- missions ----------
  const ART = { 'm-verify': ['security', '#38e1ff', I.profile], 'm-slot': ['chain', '#7b5cff', I.slots], 'm-streak': ['p3', '#43f5a8', I.tasks], 'm-invite': ['p2', '#ff7ac8', I.community || I.profile], weekly: ['mission', '#ffc857', I.missions], challenge: ['vision', '#ff8a5b', I.points], promo: ['future', '#b18cff', I.airdrops] };
  VIEWS.missions = () => {
    const S = X.S, now = Date.now(), t = tab.missions || 0;
    const all = S.tasks.filter((k) => k.group === 'mission' || k.group === 'special');
    const claimed = S.completions.filter((c) => c.status === 'done' && all.some((k) => k.id === c.task));
    const one = (k) => {
      const [img, col, icon] = ART[k.id] || ['tech', '#38e1ff', I.missions], st = R.status(k, S.completions, now), live = R.live(k, now);
      const v = k.verify === 'auto' ? Math.min(S.progress?.[k.metric] || 0, k.goal) : st === 'done' ? 1 : 0, goal = k.goal || 1;
      const btn = st === 'done' ? '<span class="pill ok">Claimed ✓</span>' : st === 'pending' ? '<span class="pill wait">In review</span>' : !live ? '<span class="pill">Not open yet</span>'
        : k.verify === 'auto' ? act('claim', k.id, 'Claim Reward', v >= goal ? 'gold cta' : '', v < goal || !S.signed) : act('proof', k.id, 'Submit proof', 'pri', !S.signed);
      return `<article class="card mission" style="--c:${col}"><div class="mimg" style="background-image:url(img/${img}.jpg)"><i>${P(icon)}</i><b>+${k.points} points</b></div><h3>${esc(k.title)}</h3><p class="mut small">${esc(k.description)}</p>${bar(v, goal)}<div class="row between" style="margin-top:8px"><span class="small mut">${v} / ${goal}</span>${btn}</div>${X.proofOpen === k.id && st !== 'done' && st !== 'pending' ? `<div class="proof"><input id="proof" placeholder="Username or link as proof" aria-label="Proof">${act('submit', k.id, 'Send', 'gold')}</div>` : ''}</article>`;
    };
    const panes = [
      () => (S.signed ? '' : card(X.store.mode === 'server' ? '<p class="small mut">Sign in to track progress and claim rewards.</p><a class="btn pri" href="#account">Sign in</a>' : '<p class="small mut">Connect your wallet to track progress and claim rewards.</p><a class="btn pri" href="#wallet">Open wallet</a>')) + `<div class="missions">${all.map(one).join('')}</div>`,
      () => card(`<h2>Mission history</h2>${claimed.length ? kv(claimed.map((c) => { const k = all.find((x) => x.id === c.task); return [esc(k.title) + '<br><span class="small">' + when(c.at) + '</span>', '+' + k.points]; })) : '<p class="mut small">No missions completed yet.</p>'}`),
      () => `<div class="steps">${[['Pick a mission', 'Each card shows its goal and its points.'], ['Make progress', 'Progress is counted from your recorded activity. Proof missions are reviewed by the team.'], ['Claim the reward', 'When the goal is reached, press Claim Reward. Each mission pays once.']].map(([h, d], i) => card(`<div class="n">${i + 1}</div><h3>${h}</h3><p class="mut small">${d}</p>`, 'step')).join('')}</div>`,
    ];
    const open = all.length - claimed.length;
    return `<header class="mast m-mission"><div class="mast-copy"><span class="eb">MISSIONS</span><h1>Missions</h1><p>Clear goals, visible progress and a reward you claim yourself. Each mission pays once.</p><div class="countline"><b>${claimed.length}</b> claimed · <b>${open}</b> to go · <span class="pill wait">${num(X.points())} points</span></div></div><div class="mast-art">${window.Illus.route('A route with waypoints')}</div></header>` + tabs('missions', ['Missions', 'History', 'How it works']) + `<div class="stack" style="margin-top:12px">${panes[t]()}</div>`;
  };
  A.claim = async (id) => X.toast(await X.store.submit(id, ''));
});
