// Administrator dashboard. The server checks the token on every request; nothing here grants access.
(() => {
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let token = sessionStorage.getItem('admin') || '', data = null, editing = null;
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; setTimeout(() => (t.style.display = 'none'), 3500); };
const call = async (path, body) => {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: token ? { authorization: 'Bearer ' + token } : {}, body: body && JSON.stringify(body) });
  if (!r.headers.get('content-type')?.includes('json')) throw new Error('This address has no server. The dashboard works only on the server deployment.');
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
};
const card = (t, b) => `<section class="card" style="margin-top:12px"><h2>${t}</h2>${b}</section>`;
const table = (cols, rows) => rows.length ? `<div class="scroll"><table><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="mut small">Nothing yet.</p>';
const btn = (a, v, l, c = '') => `<button type="button" class="btn ${c}" data-a="${a}" data-v="${esc(v)}">${l}</button>`;
const field = (id, label, v, type = 'text') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(v)}">`;
const select = (id, label, v, opts) => `<label for="${id}">${label}</label><select id="${id}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
const LINKS = ['telegram', 'support', 'discord', 'x', 'youtube', 'instagram', 'facebook', 'tiktok', 'reddit'];
const FEATURES = ['about', 'airdrops', 'slots', 'tasks', 'wallet', 'points', 'games', 'studio', 'market', 'missions', 'roadmap', 'community', 'faq', 'coin'];
async function load() {
  const [tasks, reviews, users, points, refunds, treasury, referrals, state] = await Promise.all(['tasks', 'reviews', 'users', 'points', 'refunds', 'treasury', 'referrals'].map((p) => call('/api/admin/' + p)).concat(call('/api/state')));
  data = { tasks, reviews, users, points, refunds, treasury, referrals, state };
}
function render() {
  if (!data) { $('#view').innerHTML = `<h1>Admin sign-in</h1>` + card('REAL AIRDROP INTELLIGENCE', field('token', 'Administrator token', '', 'password') + `<div style="margin-top:10px">${btn('login', '', 'Sign in', 'pri')}</div>`); return; }
  const { tasks, reviews, users, points, refunds, treasury, referrals, state } = data;
  const t = editing || { id: '', title: '', description: '', points: 10, group: 'daily', verify: 'review', start: '', end: '' };
  $('#view').innerHTML = `<div class="head"><h1>Admin dashboard</h1><span class="row">${btn('refresh', '', 'Refresh')}${btn('logout', '', 'Sign out')}</span></div>`
    + card('Open slots', table(['Slot', 'Campaign', 'Registered', 'Remaining'], state.visible.map((s) => [esc(s.slotId), esc(s.campaign), s.filled, s.remaining])))
    + card('Task submissions to review', table(['Task', 'Wallet', 'Proof', 'Decision'], reviews.map((c) => [esc(c.task), esc(c.user), esc(c.proof), btn('ok', c.id, 'Approve', 'pri') + btn('no', c.id, 'Reject')])))
    + card('Tasks and missions', table(['Title', 'Group', 'Points', 'Window', 'Actions'], tasks.map((x) => [esc(x.title) + (x.active ? '' : ' (off)'), esc(x.group), x.points, esc((x.start || '') + ' – ' + (x.end || '')), btn('toggle', x.id, x.active ? 'Deactivate' : 'Activate') + btn('edit', x.id, 'Edit')])))
    + card(editing ? 'Edit task' : 'New task', field('t-title', 'Title', t.title) + field('t-description', 'Description', t.description) + field('t-points', 'Points', t.points, 'number') + select('t-group', 'Group', t.group, ['daily', 'social', 'special', 'mission']) + select('t-verify', 'Verification', t.verify, ['review', 'checkin', 'auto']) + field('t-start', 'Start date', t.start, 'date') + field('t-end', 'End date', t.end, 'date') + `<div class="row" style="margin-top:10px">${btn('save', '', 'Save task', 'pri')}${btn('clear', '', 'Clear')}</div>`)
    + card('Users', table(['Wallet', 'Points', 'Last seen'], users.map((u) => [esc(u.id), u.points, new Date(u.seenAt).toLocaleString('en-GB')])))
    + card('Points history', table(['Wallet', 'Reason', 'Points', 'When'], points.map((p) => [esc(p.user), esc(p.reason), p.points, new Date(p.at).toLocaleString('en-GB')])))
    + card('Treasury records (base units)', table(['Asset', 'Purchased', 'Allocated', 'Distributed', 'Remaining'], treasury.map((b) => [b.asset, b.purchased, b.allocated, b.distributed, b.remaining])) + '<p class="small mut">Records only. This dashboard cannot send coins.</p>')
    + card('Payments needing a refund', table(['Wallet', 'Slot', 'Amount (nano)', 'Transaction'], refunds.map((r) => [esc(r.wallet), r.slot, esc(r.nano), esc(r.txHash)])))
    + card('Referral rules', select('ref-rule', 'A referral counts when the new member', referrals.config.rule, ['joined', 'verified']) + field('ref-percent', 'Commission percent of the joining fee (0 = none)', referrals.config.percent, 'number') + `<div style="margin-top:10px">${btn('refsave', '', 'Save referral rules', 'pri')}</div>`)
    + card('Commissions', table(['Referrer', 'Referee', 'Amount (nano)', 'Status', 'Decision'], referrals.commissions.map((c) => [esc(c.referrer), esc(c.referee), esc(c.amountNano), esc(c.status), c.status === 'pending' ? btn('cok', c.id, 'Confirm', 'pri') + btn('cno', c.id, 'Reject') : ''])) + '<p class="small mut">Records only. Confirming does not send coins.</p>')
    + card('Links', LINKS.map((k) => field('l-' + k, k, state.settings.links?.[k] || '')).join('') + `<div style="margin-top:10px">${btn('links', '', 'Save links', 'pri')}</div>`)
    + card('Feature visibility', `<div class="row">${FEATURES.map((f) => btn('hide', f, ((state.settings.hidden || []).includes(f) ? '○ ' : '● ') + f)).join('')}</div>`);
}
const actions = {
  login: async () => { token = $('#token').value.trim(); await load(); sessionStorage.setItem('admin', token); },
  logout: () => { token = ''; data = null; sessionStorage.removeItem('admin'); },
  refresh: load,
  ok: async (id) => { await call('/api/admin/reviews', { id: +id, approve: true }); await load(); },
  no: async (id) => { await call('/api/admin/reviews', { id: +id, approve: false }); await load(); },
  toggle: async (id) => { const t = data.tasks.find((x) => x.id === id); await call('/api/admin/tasks', { ...t, active: !t.active }); await load(); },
  edit: (id) => { editing = data.tasks.find((x) => x.id === id); },
  clear: () => { editing = null; },
  save: async () => {
    const v = (k) => $('#t-' + k).value.trim();
    await call('/api/admin/tasks', { link: '', active: true, ...editing, id: editing?.id || 'task-' + Date.now(), title: v('title'), description: v('description'), points: Number(v('points')), group: v('group'), verify: v('verify'), start: v('start'), end: v('end') });
    editing = null; await load(); toast('Task saved.');
  },
  refsave: async () => { await call('/api/admin/referrals', { rule: $('#ref-rule').value, percent: Number($('#ref-percent').value) }); await load(); toast('Referral rules saved.'); },
  cok: async (id) => { await call('/api/admin/commissions', { id: +id, approve: true }); await load(); },
  cno: async (id) => { await call('/api/admin/commissions', { id: +id, approve: false }); await load(); },
  links: async () => {
    const value = {};
    for (const k of LINKS) { const u = $('#l-' + k).value.trim(); if (!u) continue; if (!u.startsWith('https://')) throw new Error('Links must start with https://'); value[k] = u; }
    await call('/api/admin/settings', { key: 'links', value }); await load(); toast('Links saved.');
  },
  hide: async (f) => { const h = data.state.settings.hidden || []; await call('/api/admin/settings', { key: 'hidden', value: h.includes(f) ? h.filter((x) => x !== f) : [...h, f] }); await load(); },
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  try { await actions[b.dataset.a](b.dataset.v); render(); } catch (err) { if (b.dataset.a === 'login') token = ''; toast(err.message); }
});
(async () => { if (token) { try { await load(); } catch { token = ''; } } render(); })();
})();
