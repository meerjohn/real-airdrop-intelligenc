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
  function referrals(S) {
    const r = S.referral, n = r.dates.length, nx = F.next(n), lv = F.level(n), p = S.profile || {}, preview = X.store.mode === 'preview';
    if (!p.code) return card('<p class="mut">Connect your wallet to receive your referral code.</p><a class="btn pri" href="#wallet">Open wallet</a>');
    const sum = (status) => X.gram(r.commissions.filter((c) => c.status === status).reduce((a, c) => a + BigInt(c.amountNano), 0n));
    return card(`<div class="row between"><div><div class="mut small">Your referral code</div><div class="code">${esc(p.code)}</div></div>${lv ? badge(lv.id, true, 56) : ''}</div>
        <p class="small mut">${link(p.code) ? esc(link(p.code)) : 'Your referral link is created when the site has a public web address.'}</p>
        <div class="row">${act('copy', link(p.code) || p.code, link(p.code) ? 'Copy link' : 'Copy code', 'pri')}</div>`)
      + card(`<div class="row between"><h3>${nx ? 'Next: ' + nx.name : 'Highest level reached'}</h3><span class="small">${num(n)}${nx ? ' / ' + num(nx.need) : ''}</span></div>${bar(n, nx?.need || n)}
        <div class="stats">${[['Invited', r.invited], ['Successful', n], ['Level', lv?.name || 'None']].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
        <p class="small mut">A referral is successful once the new member ${r.rule === 'verified' ? 'passes face verification' : 'holds a confirmed, paid slot'}. Own codes, repeat accounts and members referring each other are refused.</p>`)
      + card(`<h3>Commission</h3>${r.percent ? kv([['Rate', r.percent + '% of the joining fee'], ['Pending', sum('pending')], ['Confirmed', sum('confirmed')]]) : '<p class="small mut">No commission rate has been set. Nothing is earned until the team publishes one.</p>'}${r.commissions.length ? kv(r.commissions.map((c) => [when(c.at) + ' · ' + esc(c.status), X.gram(c.amountNano)])) : ''}`)
      + card(`<h3>Leaderboard</h3>${r.leaderboard.length ? kv(r.leaderboard.map((l, i) => [(i + 1) + '. ' + esc(l.name), num(l.count)])) : '<p class="small mut">No successful referrals yet.</p>'}`)
      + (r.referred ? card('<p class="small mut">A referral code is recorded for your account.</p>') : card(`<h3>Have a referral code?</h3><input id="refcode" placeholder="R-XXXXXXXX" aria-label="Referral code" value="${esc(X.ls.get('airdrop-ref') || '')}"><div style="margin-top:8px">${act('refer', '', 'Apply code')}</div>`))
      + (preview ? card(`<h3 class="gold">Preview test control</h3><p class="small mut">Adds made-up referrals so you can see badges unlock. These are not real members.</p><div class="row">${act('testRef', 1, '+1')}${act('testRef', 10, '+10')}${act('testRef', 100, '+100')}${act('testRef', 0, 'Clear')}</div>`) : '');
  }
  function badges(S) {
    const d = S.referral.dates, n = d.length;
    return card(`<h2>Referral badges</h2><div class="badges">${F.LEVELS.map((l) => { const on = n >= l.need; return `<div class="bd ${on ? 'on' : ''}">${badge(l.id, on)}<b>${l.name}</b><span>${num(l.need)} referral${l.need > 1 ? 's' : ''}</span><span class="${on ? 'gold' : ''}">${on ? 'Earned ' + new Date(d[l.need - 1]).toLocaleDateString('en-GB') : num(n) + ' / ' + num(l.need)}</span>${on ? '' : bar(n, l.need)}</div>`; }).join('')}</div>`);
  }
  VIEWS.profile = () => {
    const S = X.S, p = S.profile || {}, w = S.user?.wallet, preview = X.store.mode === 'preview', t = tab.profile || 0;
    const done = S.completions.filter((c) => c.status === 'done'), n = S.referral.dates.length, lv = F.level(n);
    const hist = (S.arcade?.runs || []).slice(0, 20).map((r) => [{ forge: 'Block Forge', merge: 'Core Merge', sort: 'Energy Sort', rush: 'Neon Rush', survivor: 'Nova Survivor' }[r.game] + ' · ' + (r.mode === 'daily' ? 'daily' : 'level ' + r.level), (r.won ? 'Won · ' : 'Lost · ') + r.score]);
    const list = (title, rows, empty) => card(`<h2>${title}</h2>${rows.length ? kv(rows) : `<p class="mut small">${empty}</p>`}`);
    const top = `<section class="card phead"><div class="ava">${p.avatar ? `<img src="${p.avatar}" alt="Profile picture">` : P(I.profile)}</div><div><h2>${esc(p.fullName || p.username || 'Member')}</h2><div class="small mut">${p.username ? '@' + esc(p.username) + ' · ' : ''}${p.uid || 'Not signed in'}</div>
      <span class="pill ${S.user?.verified ? 'ok' : 'wait'}">${S.user?.verified === 'test' ? 'Test status' : S.user?.verified ? 'Verified' : 'Not verified'}</span></div>${lv ? badge(lv.id, true, 52) : ''}</section>
      <div class="stats big">${[['Points', num(X.points())], ['Coins', '0'], ['Missions', done.filter((c) => S.tasks.find((k) => k.id === c.task)?.group !== 'daily').length], ['Slots', S.entries.length]].map(([k, v]) => `<div class="card"><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
    const panes = [
      () => card(`<h2>Account</h2>${kv([['Wallet', w ? `<span class="small">${esc(w.slice(0, 22))}</span>` : 'Not connected'], ['Wallet type', !w ? '–' : preview ? 'Test wallet' : 'Verified by signature'], ['Verification', S.user?.verified === 'test' ? 'Test only' : S.user?.verified ? 'Verified' : '<a href="#verify">Verify yourself</a>'], ['Coin exchange', 'Not open yet']])}`)
        + list('Joined slots', S.entries.map((e) => [e.slotId + ' · entry ' + e.entry, act('ticket', e.code, 'Ticket')]), 'No registrations yet.')
        + list('NFT collection', X.drafts().map((d) => [esc(d.title || 'Untitled'), esc(d.status || 'Saved') + ' · not minted']), 'No creations yet.'),
      () => referrals(S),
      () => badges(S),
      () => list('Points history', S.ledger.slice().reverse().map((l) => [esc(l.reason) + '<br><span class="small">' + when(l.at) + '</span>', '+' + l.points]), 'No points yet.')
        + list('Missions completed', done.map((c) => [esc(S.tasks.find((k) => k.id === c.task)?.title || c.task), when(c.at)]), 'None yet.')
        + list('Rewards', S.rewards.map((r) => [esc(r.asset) + ' · slot ' + r.slot, esc(r.units) + ' · ' + esc(r.status)]), 'No rewards have been distributed.')
        + list('Transactions', (S.payments || []).map((q) => [when(q.createdAt) + ' · slot ' + q.slot + '<br><span class="small">' + esc(q.txHash || 'no transaction') + '</span>', X.gram(q.nano) + ' · ' + esc(q.status)]), preview ? 'No transactions. Preview joins move no money.' : 'No transactions yet.')
        + list('Game history', hist, 'No games played yet.'),
      () => card(`<h2>Account settings</h2><label for="p-name">Username</label><input id="p-name" maxlength="20" value="${esc(p.username || '')}"><label for="p-full">Full name</label><input id="p-full" maxlength="60" value="${esc(p.fullName || '')}"><label for="p-pic">Profile picture</label><input id="p-pic" type="file" accept="image/*"><div class="row" style="margin-top:12px">${act('saveProfile', '', 'Save profile', 'pri', !p.uid)}${w ? act('disconnect', '', 'Disconnect wallet') : act('connect', '', preview ? 'Connect a test wallet' : 'Connect Tonkeeper')}</div>`) + (preview ? card('<a class="btn" href="#admin">Admin preview</a>') : ''),
    ];
    return head('Profile') + top + tabs('profile', ['Overview', 'Referrals', 'Badges', 'History', 'Settings']) + `<div class="stack" style="margin-top:12px">${panes[t]()}</div>`;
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
        : k.verify === 'auto' ? act('claim', k.id, 'Claim Reward', v >= goal ? 'gold cta' : '', v < goal || !S.user?.wallet) : act('proof', k.id, 'Submit proof', 'pri', !S.user?.wallet);
      return `<article class="card mission" style="--c:${col}"><div class="mimg" style="background-image:url(img/${img}.jpg)"><i>${P(icon)}</i><b>+${k.points} points</b></div><h3>${esc(k.title)}</h3><p class="mut small">${esc(k.description)}</p>${bar(v, goal)}<div class="row between" style="margin-top:8px"><span class="small mut">${v} / ${goal}</span>${btn}</div>${X.proofOpen === k.id && st !== 'done' && st !== 'pending' ? `<div class="proof"><input id="proof" placeholder="Username or link as proof" aria-label="Proof">${act('submit', k.id, 'Send', 'gold')}</div>` : ''}</article>`;
    };
    const panes = [
      () => (S.user?.wallet ? '' : card('<p class="small mut">Connect your wallet to track progress and claim rewards.</p><a class="btn pri" href="#wallet">Open wallet</a>')) + `<div class="missions">${all.map(one).join('')}</div>`,
      () => card(`<h2>Mission history</h2>${claimed.length ? kv(claimed.map((c) => { const k = all.find((x) => x.id === c.task); return [esc(k.title) + '<br><span class="small">' + when(c.at) + '</span>', '+' + k.points]; })) : '<p class="mut small">No missions completed yet.</p>'}`),
      () => `<div class="steps">${[['Pick a mission', 'Each card shows its goal and its points.'], ['Make progress', 'Progress is counted from your recorded activity. Proof missions are reviewed by the team.'], ['Claim the reward', 'When the goal is reached, press Claim Reward. Each mission pays once.']].map(([h, d], i) => card(`<div class="n">${i + 1}</div><h3>${h}</h3><p class="mut small">${d}</p>`, 'step')).join('')}</div>`,
    ];
    return head('Missions', `<span class="pill wait">${num(X.points())} points</span>`) + tabs('missions', ['Missions', 'History', 'How it works']) + `<div class="stack" style="margin-top:12px">${panes[t]()}</div>`;
  };
  A.claim = async (id) => X.toast(await X.store.submit(id, ''));
});
