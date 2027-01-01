// Campaign discovery and tracking, help requests, account data controls and the legal drafts.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, head, kv, act, esc, when } = X;
  const server = () => X.store.mode === 'server';
  const $ = (s) => document.querySelector(s);
  const val = (id) => $('#' + id)?.value || '';
  const api = (path, body) => X.store.call(path, body);
  const day = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : 'Not set');
  const outside = (u) => (/^https?:\/\//i.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(u)}</a>` : 'Not given');
  const lines = (t) => esc(t).replace(/\n/g, '<br>') || '<span class="mut">Not stated.</span>';
  const STATE = { pending_review: ['Pending review', 'off'], under_verification: ['Under verification', 'wait'], verified: ['Verified', 'ok'], rejected: ['Rejected', 'off'], active: ['Active', 'ok'], completed: ['Completed', 'off'], suspended: ['Suspended', 'wait'] };
  const badge = (c) => `<span class="pill ${STATE[c.state][1]}">${STATE[c.state][0]}</span>${c.verifiedAt && c.state !== 'verified' ? '<span class="pill ok">Reviewed</span>' : ''}${c.demo ? '<span class="pill wait">DEMONSTRATION</span>' : ''}`;
  const word = (s) => esc(String(s).replace(/_/g, ' '));
  let filter = { q: '', category: '', ecosystem: '', state: '' };
  const fail = (box) => (e) => { const n = $(box); if (n) n.innerHTML = `<p class="mut">${esc(e.message)}</p>`; };

  // Fill the page once the server answers; a later page change makes the answer irrelevant.
  const later = (box, load) => queueMicrotask(() => load().catch(fail(box)));

  async function results() {
    const r = await api('/api/campaigns?' + new URLSearchParams(Object.entries(filter).filter(([, v]) => v)));
    const box = $('#camp-list'); if (!box) return;
    const opts = (id, values) => { const s = $(id); if (s && s.options.length === 1) values.forEach((v) => s.add(new Option(v, v, false, filter[s.dataset.k] === v))); };
    opts('#f-category', r.categories); opts('#f-ecosystem', r.ecosystems);
    box.innerHTML = r.items.length ? r.items.map((c) => `<a class="card camp" href="#campaign?id=${c.id}"><div class="row">${badge(c)}</div><h3>${esc(c.name)}</h3><p class="mut small">${esc(c.project)} · ${esc(c.ecosystem)} · ${esc(c.category)}</p><p>${esc(c.summary.slice(0, 160))}${c.summary.length > 160 ? '…' : ''}</p><small class="mut">Ends: ${day(c.endsAt)}${c.risks.length ? ` · ${c.risks.length} warning${c.risks.length > 1 ? 's' : ''}` : ''}</small></a>`).join('')
      : card(`<p class="mut">${Object.values(filter).some(Boolean) ? 'No campaign matches those filters.' : 'No reviewed campaign has been published yet.'}</p>`);
  }
  VIEWS.campaigns = () => {
    const intro = '<p class="mut">Campaigns appear here only after a person has reviewed them. A review lowers risk; it is not a guarantee.</p>';
    if (!server()) return X.needsServer('Campaigns', 'Reviewed campaigns, participation and reward tracking are kept on the server.');
    later('#camp-list', results);
    const select = (id, k, label, extra = '') => `<select id="${id}" data-k="${k}" aria-label="${label}"><option value="">${label}</option>${extra}</select>`;
    return head('Campaigns', X.S.account ? '<a class="btn" href="#myrewards">My campaigns</a>' : '') + intro
      + card(`<form id="camp-search" class="filters"><input id="f-q" type="search" maxlength="60" placeholder="Search name or project" aria-label="Search" value="${esc(filter.q)}">
        ${select('f-category', 'category', 'All categories')}${select('f-ecosystem', 'ecosystem', 'All blockchains')}
        ${select('f-state', 'state', 'Any status', ['active', 'verified', 'completed'].map((s) => `<option value="${s}" ${filter.state === s ? 'selected' : ''}>${STATE[s][0]}</option>`).join(''))}<button class="btn pri">Search</button></form>`)
      + '<div id="camp-list" class="camp-grid"><p class="mut">Loading…</p></div>';
  };
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'camp-search') return;
    e.preventDefault(); filter = { q: val('f-q').trim(), category: val('f-category'), ecosystem: val('f-ecosystem'), state: val('f-state') };
    results().catch(fail('#camp-list'));
  });

  const tracking = (p) => kv([['Joined', when(p.joinedAt)], ['Your submission', word(p.verification)], ['Eligibility', word(p.eligibility)], ['Reward', p.amount ? esc(p.amount) + ' · ' + word(p.reward) : word(p.reward)],
    ['Distribution', p.distribution === 'sent' ? 'Recorded as sent by the organiser' : 'Not sent'], ['Transaction reference', p.txHash ? `<code class="wrap">${esc(p.txHash)}</code>` : 'None']]) + (p.note ? `<p class="small gold">Reviewer note: ${esc(p.note)}</p>` : '') + (p.txHash ? '<p class="small mut">The reference was entered by the organiser. Check it on a blockchain explorer; this app has not confirmed it.</p>' : '');
  VIEWS.campaign = () => {
    if (!server()) return X.needsServer('Campaign', 'Campaign details are kept on the server.');
    later('#camp', async () => {
      const { campaign: c, mine: p } = await api('/api/campaigns/detail?id=' + encodeURIComponent(X.query.id || ''));
      const box = $('#camp'); if (!box) return;
      const action = !c.open ? '<p class="mut">This campaign is not open for participation.</p>'
        : !X.S.account ? '<a class="btn pri" href="#account">Sign in to take part</a>'
          : !p ? act('campJoin', c.id, 'Join campaign', 'pri')
            : p.verification === 'approved' ? '<p class="mut">Your work was approved.</p>'
              : `<label for="camp-proof">What did you complete? Add a link or your user name.</label><textarea id="camp-proof" maxlength="500">${esc(p.proof)}</textarea>${act('campSubmit', c.id, p.verification === 'submitted' ? 'Update submission' : 'Submit for review', 'pri')}`;
      box.innerHTML = card(`<div class="row">${badge(c)}</div><h2>${esc(c.name)}</h2>${c.state === 'suspended' || c.state === 'rejected' ? `<p class="gold">Do not take further part. ${esc(c.reviewNote)}</p>` : ''}<p>${lines(c.summary)}</p>${kv([['Project', esc(c.project)], ['Blockchain', esc(c.ecosystem)], ['Category', esc(c.category)], ['Starts', day(c.startsAt)], ['Ends', day(c.endsAt)], ['Reviewed', c.verifiedAt ? day(c.verifiedAt) : 'Not currently verified'], ['Website', outside(c.website)], ['Source', outside(c.source)]])}`)
        + card(`<h2>Warning signs</h2>${c.risks.length ? `<ul class="risks">${c.risks.map((r) => `<li class="${r.level}"><b>${r.level === 'high' ? 'High' : 'Caution'}</b> ${esc(r.text)}</li>`).join('')}</ul>` : '<p class="mut">Automated checks found none. That does not prove the campaign is safe.</p>'}<p class="small mut">Never share a recovery phrase or private key, and do not send coins to receive a reward.</p>`)
        + card(`<h2>Who can take part</h2><p>${lines(c.eligibility)}</p><h2>How to take part</h2><p>${lines(c.instructions)}</p><h2>Reward information</h2><p>${lines(c.reward)}</p><p class="small mut">As stated by the project. Rewards are not guaranteed.</p>`)
        + (p ? card(`<h2>Your progress</h2>${tracking(p)}`) : '') + card(`<h2>Take part</h2>${action}`);
    });
    return head('Campaign', '<a class="btn" href="#campaigns">← All campaigns</a>') + '<div id="camp" class="stack"><p class="mut">Loading…</p></div>';
  };
  A.campJoin = async (id) => { await api('/api/campaigns/join', { id: +id }); X.toast('You joined the campaign.'); };
  A.campSubmit = async (id) => { await api('/api/campaigns/submit', { id: +id, proof: val('camp-proof') }); X.toast('Sent for review.'); };

  VIEWS.myrewards = () => {
    if (!server()) return X.needsServer('My campaigns', 'Participation and reward records are kept on the server.');
    if (!X.S.account) return X.signInFirst('My campaigns', 'Sign in to see your participation and rewards.');
    later('#mine', async () => {
      const r = await api('/api/campaigns/mine'), box = $('#mine'); if (!box) return;
      box.innerHTML = r.length ? r.map((p) => card(`<h3><a href="#campaign?id=${p.campaign}">${esc(p.name)}</a></h3><p class="small mut">${esc(p.project)} · campaign ${word(p.campaignState)}</p>${tracking(p)}`)).join('') : card('<p class="mut">You have not joined a campaign yet.</p><a class="btn pri" href="#campaigns">Browse campaigns</a>');
    });
    return head('My campaigns', '<a class="btn" href="#campaigns">Browse</a>') + '<div id="mine" class="stack"><p class="mut">Loading…</p></div>';
  };

  // ---------- help requests ----------
  const support = VIEWS.support;
  VIEWS.support = () => {
    let extra = '';
    if (server()) {
      if (!X.S.account) extra = card('<h2>Send a request</h2><p class="mut">Sign in to write to the team and follow the answer.</p><a class="btn pri" href="#account">Sign in</a>');
      else {
        later('#tickets', async () => {
          const r = await api('/api/support'), box = $('#tickets'); if (!box) return;
          box.innerHTML = r.map((t) => card(`<div class="row between"><h3>${esc(t.subject)}</h3><span class="pill">${word(t.status)}</span></div>${t.messages.map((m) => `<p class="msg ${m.author}"><b>${m.author === 'team' ? 'Support' : 'You'}</b> <small class="mut">${when(m.at)}</small><br>${lines(m.body)}</p>`).join('')}${t.status === 'closed' ? '' : `<textarea id="r-${t.id}" maxlength="2000" aria-label="Reply"></textarea>${act('ticketReply', t.id, 'Reply')}`}`)).join('');
        });
        extra = card(`<h2>Send a request</h2><label for="t-subject">Subject</label><input id="t-subject" maxlength="120"><label for="t-body">Message</label><textarea id="t-body" maxlength="2000"></textarea><p class="small mut">Never include passwords, codes or wallet recovery words.</p>${act('ticketOpen', '', 'Send', 'pri')}`) + '<div id="tickets" class="stack"></div>';
      }
    }
    return support() + extra + card('<h2>Policies</h2><div class="row"><a class="btn" href="#privacy">Privacy</a><a class="btn" href="#terms">Terms</a><a class="btn" href="#risk">Risks</a></div>');
  };
  A.ticketOpen = async () => { await api('/api/support', { subject: val('t-subject'), body: val('t-body') }); X.toast('Request sent.'); };
  A.ticketReply = async (id) => { await api('/api/support/reply', { id: +id, body: val('r-' + id) }); X.toast('Reply sent.'); };

  // ---------- account data ----------
  const account = VIEWS.account;
  VIEWS.account = () => account() + ((server() || X.store.live) && X.S.account ? card(`<h2>Your data</h2><p class="mut small">Download a copy of what is stored about you, or delete the account. Deleting erases your personal details and content. Seat, payment, point and reward records are kept under an anonymous ID. Anything already on a blockchain cannot be removed.</p>
    <div class="row">${act('exportData', '', 'Download my data')}<a class="btn" href="#privacy">Privacy</a></div><label for="del-pass">Password, to delete the account</label><input id="del-pass" type="password" autocomplete="current-password">${act('deleteAccount', '', 'Delete my account')}`)
    : '<p class="small mut">By creating an account you accept the <a href="#terms">terms</a> and <a href="#privacy">privacy notice</a>.</p>');
  A.exportData = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api('/api/account/export'), null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'my-data.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); return 'keep';
  };
  A.deleteAccount = async () => {
    if (!confirm('Delete your account for good? This cannot be undone.')) return 'keep';
    await api('/api/account/delete', { password: val('del-pass') }); X.toast('Your account was deleted.'); location.hash = 'home';
  };

  // ---------- legal drafts ----------
  const legal = (title, parts) => () => head(title, '<a class="btn" href="#support">Support</a>') + card('<p class="gold"><b>Draft for legal review. Not yet in force.</b></p>' + parts.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join(''));
  VIEWS.privacy = legal('Privacy notice', [
    ['What is stored', 'Your email address, a one-way hash of your password, your member ID and profile, a linked public wallet address, your activity (tasks, games, slots, campaigns, rewards), what you upload or write, help requests and notifications. For abuse prevention, a keyed fingerprint of your network address and your browser type are stored with sign-ins.'],
    ['What is never asked for', 'Wallet recovery words or private keys.'],
    ['Why', 'To run your account, check participation, prevent fraud and answer you.'],
    ['Who processes it', 'The hosting, database, file storage and email providers that run the service. If you use the AI studio, your prompt and chosen photo are sent to the AI provider. Wallet connection uses TON Connect and blockchain lookups use TON Center. Fonts and the wallet connection script load from outside providers, which see your network address. Public blockchain records are visible to anyone.'],
    ['How long', 'Until you delete your account. Records of seats, payments, points and rewards are kept without your personal details. Backups expire on their own schedule.'],
    ['Your choices', 'Download or delete your data from the Account page. The operator’s legal name and contact address will be added before launch.']]);
  VIEWS.terms = legal('Terms of use', [
    ['The service', 'A platform to discover campaigns, track participation, play games and use community features. It does not hold your coins and does not promise earnings.'],
    ['Your account', 'One account per person. Keep your password private. Automated, duplicate or deceptive activity can lead to suspension.'],
    ['Campaigns', 'Campaigns are run by their projects. A review by this platform is an assessment and not an endorsement or guarantee. Rewards are decided and sent by the organiser.'],
    ['Points', 'Points have no cash value and cannot be exchanged.'],
    ['Content', 'Post only what you have the right to share. Content can be removed.'],
    ['Fees and refunds', 'No payment is open. Any fee and its refund rule will be published before payments are switched on.'],
    ['Where you live', 'You are responsible for following the law that applies to you. The operator, governing law and minimum age will be added after legal review.']]);
  VIEWS.risk = legal('Risk disclosure', [
    ['Fraud', 'Crypto campaigns are a common target for scams and impersonation. Warning signs and reviews can miss things.'],
    ['Value', 'Digital assets can lose most or all of their value.'],
    ['Irreversible', 'Blockchain transfers normally cannot be reversed. Read every request in your wallet before approving it.'],
    ['No guarantee', 'Eligibility or approval does not guarantee a reward, its value or its timing.'],
    ['Test features', 'Wallet, marketplace and NFT features run on the TON test network until stated otherwise.']]);
});
