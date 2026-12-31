// Administrator panel. The server checks every request; nothing on this page grants access by itself.
(() => {
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const when = (t) => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '—');
let token = sessionStorage.getItem('admin') || '', inside = false, section = 'overview', data = null, editing = null, q = '';
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 4000); };
const call = async (path, body) => {
  const r = await fetch('/api/admin/' + path, { method: body ? 'POST' : 'GET', headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  if (!r.headers.get('content-type')?.includes('json')) throw new Error('This address has no server. The panel works only on the server deployment.');
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
};
const card = (t, b) => `<section class="card" style="margin-top:12px"><h2>${t}</h2>${b}</section>`;
const table = (cols, rows) => (rows.length ? `<div class="scroll"><table><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="mut small">Nothing yet.</p>');
const btn = (a, v, l, c = '') => `<button type="button" class="btn ${c}" data-a="${a}" data-v="${esc(v)}">${l}</button>`;
const field = (id, label, v, type = 'text') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(v)}">`;
const select = (id, label, v, opts) => `<label for="${id}">${label}</label><select id="${id}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
const person = (r) => `${esc(r.name)}<br><span class="mut">${esc(r.email || '')}</span>`;
const LINKS = ['support', 'discord', 'x', 'youtube', 'instagram', 'facebook', 'tiktok', 'reddit', 'telegram'];
const FEATURES = ['discover', 'campaigns', 'about', 'airdrops', 'slots', 'tasks', 'wallet', 'points', 'games', 'studio', 'market', 'missions', 'roadmap', 'community', 'faq', 'coin'];
const SECTIONS = {
  overview: ['Overview', ['stats', 'audit']], users: ['Users', ['users']], points: ['Points', ['points']], tasks: ['Tasks', ['tasks', 'reviews', 'settings']], games: ['Games', ['games', 'settings']],
  campaigns: ['Campaigns', ['campaigns']], support: ['Support', ['tickets']], alerts: ['Alerts', ['alerts']],
  referrals: ['Referrals', ['referrals']], videos: ['Videos', ['videos', 'settings']], community: ['Community', ['content']], nfts: ['NFTs', ['nfts']], rewards: ['Rewards', ['treasury', 'refunds', 'settings']], site: ['Site', ['settings']],
};
const stamp = (t) => (t ? new Date(t).toISOString().slice(0, 10) : '');
const area = (id, label, v) => `<label for="${id}">${label}</label><textarea id="${id}" rows="3">${esc(v)}</textarea>`;
const CAMPAIGN = [['name', 'Name'], ['project', 'Project'], ['ecosystem', 'Blockchain'], ['website', 'Official website'], ['source', 'Where the campaign was announced'], ['rewardPool', 'Reward pool (internal note)']];
const LONG = [['summary', 'Description'], ['eligibility', 'Eligibility'], ['instructions', 'How to take part'], ['reward', 'Reward information']];
let open = null, people = null;
const VIEW = {
  campaigns: ({ campaigns: d }) => {
    const c = d.items.find((x) => x.id === open);
    const e = c || { category: d.categories[0], ecosystem: 'TON' };
    const form = card(c ? 'Edit campaign ' + c.id : 'New campaign', CAMPAIGN.map(([k, l]) => field('c-' + k, l, e[k] || '')).join('') + select('c-category', 'Category', e.category, d.categories) + LONG.map(([k, l]) => area('c-' + k, l, e[k] || '')).join('')
      + field('c-startsAt', 'Start date', stamp(e.startsAt), 'date') + field('c-endsAt', 'End date', stamp(e.endsAt), 'date') + `<label><input type="checkbox" id="c-demo" ${e.demo ? 'checked' : ''}> This is demonstration data</label>` + btn('campSave', '', 'Save', 'pri') + (c ? btn('campOpen', '', 'New campaign') : '')
      + '<p class="small mut">Changing a verified or active campaign sends it back to verification.</p>');
    const review = !c ? '' : card('Review', `<p>Status: <b>${esc(c.state.replace(/_/g, ' '))}</b></p><h3>Automated warnings</h3>${c.risks.length ? `<ul>${c.risks.map((r) => `<li><b>${esc(r.level)}</b> ${esc(r.text)}</li>`).join('')}</ul>` : '<p class="mut small">None found. This is not proof of safety.</p>'}
      ${d.aiReady ? btn('campAI', c.id, 'Ask AI for a second opinion') : '<p class="mut small">AI review is off (no AI key configured).</p>'}${c.ai ? `<p>${esc(c.ai.summary)}</p><ul>${[...c.ai.concerns, ...c.ai.checks.map((x) => 'Check: ' + x)].map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="small mut">An AI assessment, not proof.</p>` : ''}
      <h3>Human checks</h3>${d.checks.map((k) => `<label><input type="checkbox" class="chk" value="${k}"> I checked: ${k}</label>`).join('')}${area('c-note', 'Note (required to reject, suspend, or accept high risk)', '')}
      <div>${d.next[c.state].map((s) => btn('campMove', s, 'Mark ' + s.replace(/_/g, ' '), 'pri')).join('')}</div>
      <h3>History</h3>${table(['When', 'Reviewer', 'Decision', 'Checks', 'Note'], c.records.map((r) => [when(r.at), esc(r.reviewer), esc(r.decision), esc(r.checks.join(', ')), esc(r.note)]))}${btn('campPeople', c.id, `Participants (${c.participants})`)}`);
    const list = people && c ? card('Participants', table(['Member', 'Submission', 'State', 'Reward', 'Decision'], people.map((p) => [person(p), esc(p.proof), esc(`${p.verification.replace('_', ' ')} · ${p.eligibility.replace('_', ' ')}`), esc(`${p.amount} ${p.reward} · ${p.distribution.replace('_', ' ')}`),
      (p.verification === 'submitted' ? btn('part', p.id + '|approve', 'Approve', 'pri') + btn('part', p.id + '|reject', 'Reject') : '') + (p.eligibility === 'eligible' && p.distribution !== 'sent' ? btn('part', p.id + '|allocate', 'Set reward') : '') + (p.reward === 'approved' && p.distribution !== 'sent' ? btn('part', p.id + '|sent', 'Record as sent') : '')])) + '<p class="small mut">Recording does not send coins. Send from your own wallet, then enter the transaction hash.</p>') : '';
    return card('Campaigns', table(['Name', 'Project', 'Status', 'Warnings', 'Participants', ''], d.items.map((x) => [esc(x.name) + (x.demo ? ' (demo)' : ''), esc(x.project), esc(x.state.replace(/_/g, ' ')), x.risks.length, x.participants, btn('campOpen', x.id, 'Open')]))) + review + list + form;
  },
  support: ({ tickets }) => card('Help requests', tickets.length ? tickets.map((t) => `<section class="card" style="margin-top:8px"><h3>${esc(t.subject)} · ${esc(t.status)}</h3><p>${person(t)}</p>${t.messages.map((m) => `<p><b>${esc(m.author)}</b> ${when(m.at)}<br>${esc(m.body)}</p>`).join('')}${t.status === 'closed' ? '' : area('a-' + t.id, 'Reply', '') + btn('answer', t.id, 'Send', 'pri') + btn('closeTicket', t.id, 'Close')}</section>`).join('') : '<p class="mut small">Nothing yet.</p>'),
  alerts: ({ alerts: a }) => '<p class="small mut">Signals to look into. None of them is proof on its own.</p>' + card('Three or more accounts from one network', table(['Accounts', 'Members'], a.sharedNetwork.map((r) => [r.accounts, esc(r.members)])))
    + card('Same submission from different accounts', table(['Campaign', 'Submission', 'Members'], a.sameProof.map((r) => [esc(r.name), esc(r.proof), esc(r.members)])))
    + card('Referrals from the referrer’s network', table(['Referrer', 'Count', 'Members'], a.referrals.map((r) => [esc(r.referrer), r.accounts, esc(r.members)])))
    + card('Repeated failed sign-ins', table(['Member', 'Attempts'], a.lockouts.map((r) => [esc(r.uid), r.failedLogins])))
    + card('Campaigns with high-risk warnings', table(['Campaign', 'Status'], a.highRisk.map((r) => [esc(r.name), esc(r.state.replace(/_/g, ' '))]))),
  overview: ({ stats, audit }) => `<div class="tiles">${Object.entries({ Members: stats.users, 'Email confirmed': stats.confirmed, Wallets: stats.wallets, 'Task reviews waiting': stats.pendingReviews, 'Videos waiting': stats.pendingVideos, 'Open reports': stats.openReports, 'Task points issued': stats.points, Referrals: stats.referrals, NFTs: stats.nfts, 'Games played': stats.games }).map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('')}</div>`
    + card('Recent administrator actions', table(['When', 'Who', 'Action', 'Detail'], audit.map((a) => [when(a.at), esc(a.actor), esc(a.action), esc(a.detail.slice(0, 160))]))),
  users: ({ users }) => card('Users', field('q', 'Search email, username or member ID', q) + btn('search', '', 'Search') + table(['Member', 'Points', 'Wallet', 'Joined / seen', 'Status', 'Actions'], users.map((u) => [
    `${esc(u.username || u.uid)}<br><span class="mut">${esc(u.email)}</span><br><span class="mut">${esc(u.signupIp)}</span>`, `${u.points} task<br>${u.gamePoints} game`, esc(u.wallet || '—'), `${when(u.createdAt)}<br>${when(u.seenAt)}`,
    `${esc(u.status)}${u.role !== 'user' ? ' · ' + esc(u.role) : ''}<br>${u.emailVerifiedAt ? 'email ✓' : 'email ✗'}<br>${u.verifiedAt ? 'identity ✓' : 'identity ✗'}`,
    btn('user', u.id + '|' + (u.status === 'banned' ? 'unban' : 'ban'), u.status === 'banned' ? 'Restore' : 'Suspend') + btn('user', u.id + '|' + (u.verifiedAt ? 'unverify' : 'verify'), u.verifiedAt ? 'Remove identity check' : 'Mark identity verified') + btn('adjust', u.id, 'Adjust points') + btn('role', u.id, 'Set role')]))),
  points: ({ points }) => card('Points history', table(['When', 'Member', 'Reason', 'Points'], points.map((p) => [when(p.at), person(p), esc(p.reason), p.points]))),
  tasks: ({ tasks, reviews, settings }) => {
    const t = editing || { id: '', title: '', description: '', points: 2, tier: 'small', group: 'daily', verify: 'review', start: '', end: '', metric: 'verified', goal: 1 };
    const tiers = settings.rewardTiers;
    return card('Submissions to review', table(['Task', 'Member', 'Proof', 'Points', 'Decision'], reviews.map((c) => [esc(c.task), person(c), esc(c.proof), c.points, btn('ok', c.id, 'Approve', 'pri') + btn('no', c.id, 'Reject')])))
      + card('Tasks and missions', table(['Title', 'Group', 'Difficulty', 'Points', 'Window', 'Actions'], tasks.map((x) => [esc(x.title) + (x.active ? '' : ' (off)'), esc(x.group), esc(x.tier), x.points, esc((x.start || '') + ' – ' + (x.end || '')), btn('toggle', x.id, x.active ? 'Deactivate' : 'Activate') + btn('edit', x.id, 'Edit')])))
      + card(editing ? 'Edit task' : 'New task', field('t-title', 'Title', t.title) + field('t-description', 'Description', t.description) + select('t-tier', 'Difficulty', t.tier, Object.keys(tiers)) + `<p class="small mut">${Object.entries(tiers).map(([k, [a, b]]) => `${k}: ${a}–${b}`).join(' · ')}</p>` + field('t-points', 'Points', t.points, 'number') + select('t-group', 'Group', t.group, ['daily', 'social', 'special', 'mission']) + select('t-verify', 'Verification', t.verify, ['review', 'checkin', 'auto']) + select('t-metric', 'Automatic measure (auto only)', t.metric, ['verified', 'seats', 'checkins', 'referrals']) + field('t-goal', 'Goal (auto only)', t.goal || 1, 'number') + field('t-start', 'Start date', t.start, 'date') + field('t-end', 'End date', t.end, 'date') + btn('save', '', 'Save task', 'pri') + btn('clear', '', 'Clear'))
      + card('Reward limits', Object.entries(tiers).map(([k, [a, b]]) => `<div class="row">${field('tier-' + k + '-lo', k + ' minimum', a, 'number')}${field('tier-' + k + '-hi', k + ' maximum', b, 'number')}</div>`).join('') + field('cap', 'Daily limit for instant task rewards', settings.dailyTaskCap, 'number') + btn('tiers', '', 'Save limits', 'pri'));
  },
  games: ({ games, settings }) => {
    const a = settings.arcade, c = settings.challenges;
    return card('Arcade rewards', field('ar-levels', 'Points for levels 1–10 (comma separated)', a.levels.join(',')) + field('ar-daily', 'Daily challenge points', a.daily, 'number') + field('ar-cap', 'Daily cap', a.cap, 'number') + btn('arcade', '', 'Save', 'pri'))
      + card('Challenge rewards', ['easy', 'medium', 'hard', 'expert', 'cap'].map((k) => field('ch-' + k, k === 'cap' ? 'Daily cap' : k, c[k], 'number')).join('') + btn('challenges', '', 'Save', 'pri'))
      + card('Recent challenge games', table(['When', 'Member', 'Game', 'Level', 'Seconds', 'Score', 'Points'], games.challenges.map((g) => [when(g.at), person(g), esc(g.game), esc(g.difficulty), Math.round(g.ms / 1000), g.won ? g.score : 'lost', g.points])))
      + card('Recent arcade games', table(['When', 'Member', 'Game', 'Mode', 'Score'], games.arcade.map((g) => [when(g.at), person(g), esc(g.game), esc(g.mode + ' ' + g.key), g.won ? g.score : 'lost'])));
  },
  referrals: ({ referrals }) => card('Referral rules', select('ref-rule', 'A referral counts when the new member', referrals.config.rule, ['joined', 'verified']) + field('ref-percent', 'Commission percent of the joining fee (0 = none)', referrals.config.percent, 'number') + btn('refsave', '', 'Save referral rules', 'pri'))
    + card('Referrals', table(['Referrer', 'New member', 'Joined', 'Counted', 'Same network?'], referrals.links.map((l) => [esc(l.referrer), esc(l.referee), when(l.at), when(l.qualifiedAt), l.sameNetwork ? 'YES' : 'no'])))
    + card('Commissions', table(['Referrer', 'Amount (nano)', 'Status', 'Decision'], referrals.commissions.map((c) => [esc(c.referrer), esc(c.amountNano), esc(c.status), c.status === 'pending' ? btn('cok', c.id, 'Confirm', 'pri') + btn('cno', c.id, 'Reject') : ''])) + '<p class="small mut">Records only. Confirming does not send coins.</p>'),
  videos: ({ videos, settings }) => card('Video moderation', (settings ? `<p class="small mut">New videos ${settings.videoReview ? 'wait for approval' : 'go live immediately'}.</p>${btn('videoReview', '', settings.videoReview ? 'Turn review off' : 'Turn review on')}` : '') + table(['Video', 'Member', 'Caption', 'Status', 'Decision'], videos.map((v) => [`<video src="${esc(v.url)}" controls preload="none"></video>`, person(v), esc(v.caption), esc(v.status), (v.status === 'pending' ? btn('video', v.id + '|approve', 'Approve', 'pri') : '') + btn('video', v.id + '|remove', 'Remove')]))),
  community: ({ content }) => card('Open reports', table(['Item', 'Reported by', 'Reason', 'Decision'], content.reports.map((r) => [esc(r.kind + ' #' + r.target), person(r), esc(r.reason), btn('content', `${r.kind}|${r.target}|remove`, 'Remove item') + btn('content', `${r.kind}|${r.target}|keep`, 'Keep')])))
    + card('Latest posts', table(['Member', 'Post', 'Status', ''], content.posts.map((p) => [person(p), esc(p.body.slice(0, 200)), esc(p.status), p.status === 'live' ? btn('content', `post|${p.id}|remove`, 'Remove') : ''])))
    + card('Latest comments', table(['Member', 'Comment', 'Status', ''], content.comments.map((p) => [person(p), esc(p.body), esc(p.status), p.status === 'live' ? btn('content', `comment|${p.id}|remove`, 'Remove') : '']))),
  nfts: ({ nfts }) => card('NFTs', '<p class="small mut">Hiding removes an NFT from this site only. It cannot change anything on the blockchain.</p>' + table(['Picture', 'Title', 'Member', 'Status', 'Address', ''], nfts.map((n) => [`<img src="${esc(n.image)}" alt="" loading="lazy">`, esc(n.title), person(n), esc(n.status), esc(n.address), btn('nft', n.id + '|' + (n.status === 'hidden' ? 'show' : 'hide'), n.status === 'hidden' ? 'Show' : 'Hide')]))),
  rewards: ({ treasury, refunds, settings }) => card('Treasury records (base units)', table(['Asset', 'Purchased', 'Allocated', 'Distributed', 'Remaining'], treasury.map((b) => [b.asset, b.purchased, b.allocated, b.distributed, b.remaining])) + '<p class="small mut">Records only. This panel cannot send coins.</p>')
    + card('Record a purchase', select('p-asset', 'Asset', 'GRAM', ['GRAM', 'NOT', 'DOGS']) + field('p-units', 'Quantity in base units', '') + field('p-tx', 'Transaction hash', '') + btn('purchase', '', 'Record', 'pri'))
    + card('Allocate to a full slot', field('al-slot', 'Slot number', '', 'number') + select('al-asset', 'Asset', 'GRAM', ['GRAM', 'NOT', 'DOGS']) + field('al-per', 'Base units per entry', '') + btn('allocate', '', 'Propose') + field('al-id', 'Allocation number to approve', '', 'number') + btn('approve', '', 'Approve', 'pri'))
    + card('Payments needing a refund', table(['Wallet', 'Slot', 'Amount (nano)', 'Transaction'], refunds.map((r) => [esc(r.wallet), r.slot, esc(r.nano), esc(r.txHash)])))
    + card('AI studio', field('ai-limit', 'Images per member per day', settings.aiDailyLimit, 'number') + btn('ailimit', '', 'Save', 'pri')),
  site: ({ settings }) => card('Links', LINKS.map((k) => field('l-' + k, k, settings.links?.[k] || '')).join('') + btn('links', '', 'Save links', 'pri'))
    + card('Feature visibility', FEATURES.map((f) => btn('hide', f, (settings.hidden.includes(f) ? '○ ' : '● ') + f)).join('')),
};
// Staff see only the sections their role allows; the server enforces the same rule.
let allowed = Object.keys(SECTIONS), role = 'admin';
const NEEDS = { verifier: ['campaigns', 'alerts'], moderator: ['videos', 'community', 'nfts'], support: ['support'] };
async function load() {
  role = (await call('me')).role;
  allowed = role === 'admin' ? Object.keys(SECTIONS) : NEEDS[role] || [];
  if (!allowed.includes(section)) section = allowed[0];
  const names = SECTIONS[section][1].filter((n) => !(role === 'moderator' && n === 'settings'));
  const values = await Promise.all(names.map((n) => call(n === 'users' ? 'users?q=' + encodeURIComponent(q) : n)));
  data = Object.fromEntries(names.map((n, i) => [n, values[i]])); inside = true;
}
function render() {
  if (!inside) { $('#view').innerHTML = `<h1>Admin sign-in</h1>` + card('REAL AIRDROP INTELLIGENCE', `<p class="small mut">Sign in on the app with an administrator account, or enter the owner token.</p>${field('token', 'Owner token', '', 'password')}${btn('login', '', 'Sign in', 'pri')} <a href="/#account">Account sign-in</a>`); return; }
  $('#view').innerHTML = `<div class="head"><h1>Admin</h1><span>${btn('refresh', '', 'Refresh')}${btn('logout', '', 'Leave')}</span></div><nav class="sections">${Object.entries(SECTIONS).filter(([k]) => allowed.includes(k)).map(([k, [n]]) => btn('go', k, n, k === section ? 'pri' : '')).join('')}</nav>` + VIEW[section](data);
}
const v = (id) => $('#' + id).value.trim();
const save = async (path, body, message = 'Saved.') => { await call(path, body); await load(); toast(message); };
const setting = (key, value) => save('settings', { key, value });
const actions = {
  campOpen: (id) => { open = Number(id) || null; people = null; },
  campSave: async () => {
    const b = { id: open, category: v('c-category'), startsAt: v('c-startsAt'), endsAt: v('c-endsAt'), demo: $('#c-demo').checked };
    for (const [k] of [...CAMPAIGN, ...LONG]) b[k] = v('c-' + k);
    const r = await call('campaignSave', b); open = r.id; await load(); toast(r.reverify ? 'Saved. It must be verified again.' : 'Saved.');
  },
  campMove: async (state) => { await save('campaignState', { id: open, state, note: v('c-note'), checks: [...document.querySelectorAll('.chk:checked')].map((x) => x.value) }); },
  campAI: async (id) => { toast('Asking…'); await save('campaignAI', { id: +id }, 'AI notes added.'); },
  campPeople: async (id) => { people = await call('participants?q=' + id); },
  part: async (x) => {
    const [id, action] = x.split('|'), b = { id: +id, action };
    if (action === 'reject') b.note = prompt('Reason (the member will see it)') || '';
    if (action === 'allocate') { b.amount = prompt('Reward for this member, for example 10 TEST'); if (!b.amount) return; }
    if (action === 'sent') { b.txHash = prompt('Transaction hash of the transfer you made'); if (!b.txHash) return; }
    await call('participation', b); people = await call('participants?q=' + open); await load(); toast('Saved.');
  },
  answer: (id) => save('tickets', { id: +id, body: v('a-' + id) }, 'Sent.'), closeTicket: (id) => save('tickets', { id: +id, body: v('a-' + id), close: true }, 'Closed.'),
  login: async () => { token = v('token'); await load(); sessionStorage.setItem('admin', token); },
  logout: () => { token = ''; inside = false; sessionStorage.removeItem('admin'); },
  refresh: load,
  go: async (k) => { section = k; editing = null; await load(); },
  search: async () => { q = v('q'); await load(); },
  role: async (id) => { const role = prompt('Role: user, moderator, verifier, support or admin'); if (role) await save('users', { id, action: 'role', role: role.trim().toLowerCase() }); },
  user: async (x) => { const [id, action] = x.split('|'); if (action === 'ban' && !confirm('Suspend this member and sign them out?')) return; await save('users', { id, action }); },
  adjust: async (userId) => { const points = Number(prompt('Points to add (use a minus sign to remove)')); if (!points) return; const reason = prompt('Reason (the member will see it)'); if (reason) await save('points', { userId, points, reason }); },
  ok: (id) => save('reviews', { id: +id, approve: true }, 'Approved.'), no: (id) => save('reviews', { id: +id, approve: false }, 'Rejected.'),
  toggle: (id) => { const t = data.tasks.find((x) => x.id === id); return save('tasks', { ...t, active: !t.active }); },
  edit: (id) => { editing = data.tasks.find((x) => x.id === id); },
  clear: () => { editing = null; },
  save: async () => {
    const task = { link: '', active: true, ...editing, id: editing?.id || 'task-' + Date.now(), title: v('t-title'), description: v('t-description'), tier: v('t-tier'), points: Number(v('t-points')), group: v('t-group'), verify: v('t-verify'), start: v('t-start'), end: v('t-end'), metric: v('t-metric'), goal: Number(v('t-goal')) };
    await call('tasks', task); editing = null; await load(); toast('Task saved.');
  },
  tiers: async () => { await call('settings', { key: 'rewardTiers', value: Object.fromEntries(Object.keys(data.settings.rewardTiers).map((k) => [k, [Number(v(`tier-${k}-lo`)), Number(v(`tier-${k}-hi`))]])) }); await setting('dailyTaskCap', Number(v('cap'))); },
  arcade: () => setting('arcade', { levels: v('ar-levels').split(',').map(Number), daily: Number(v('ar-daily')), cap: Number(v('ar-cap')) }),
  challenges: () => setting('challenges', Object.fromEntries(['easy', 'medium', 'hard', 'expert', 'cap'].map((k) => [k, Number(v('ch-' + k))]))),
  refsave: () => save('referrals', { rule: v('ref-rule'), percent: Number(v('ref-percent')) }),
  cok: (id) => save('commissions', { id: +id, approve: true }), cno: (id) => save('commissions', { id: +id, approve: false }),
  video: async (x) => { const [id, action] = x.split('|'); if (action === 'remove' && !confirm('Remove this video? The file is deleted and cannot be recovered.')) return; await save('videos', { id: +id, action }); },
  videoReview: () => setting('videoReview', !data.settings.videoReview),
  content: (x) => { const [kind, id, action] = x.split('|'); return save('content', { kind, id: +id, action }); },
  nft: (x) => { const [id, action] = x.split('|'); return save('nfts', { id: +id, action }); },
  purchase: () => save('purchases', { asset: v('p-asset'), units: v('p-units'), txHash: v('p-tx') }, 'Recorded.'),
  allocate: async () => { const r = await call('allocations', { slot: Number(v('al-slot')), asset: v('al-asset'), perEntry: v('al-per') }); await load(); toast('Proposed as allocation ' + r.id + '.'); },
  approve: () => { if (confirm('Approve this allocation?')) return save('approve', { id: Number(v('al-id')) }, 'Approved.'); },
  ailimit: () => setting('aiDailyLimit', Number(v('ai-limit'))),
  links: () => { const value = {}; for (const k of LINKS) { const u = v('l-' + k); if (u) { if (!u.startsWith('https://')) throw new Error('Links must start with https://'); value[k] = u; } } return setting('links', value); },
  hide: (f) => { const h = data.settings.hidden; return setting('hidden', h.includes(f) ? h.filter((x) => x !== f) : [...h, f]); },
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  try { await actions[b.dataset.a](b.dataset.v); render(); } catch (err) { if (b.dataset.a === 'login') { token = ''; inside = false; } toast(err.message); }
});
(async () => { try { await load(); } catch { token = ''; inside = false; } render(); })();
})();
