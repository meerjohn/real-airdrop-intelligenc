// Email accounts: register, sign in, confirm, reset, plus notifications. Server mode only.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, head, kv, act, esc, tabs, when } = X;
  const server = () => X.store.mode === 'server' || !!X.store.live;
  const $ = (s) => document.querySelector(s);
  const val = (id) => $('#' + id)?.value || '';
  const field = (id, label, type, auto, extra = '') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" autocomplete="${auto}" ${extra}>`;
  X.needsServer = (title, what) => `${head(title)}${card(`<h2>Available on the live server</h2><p class="mut">${what} This preview has no server, so nothing is uploaded, sent or saved online.</p>`)}`;
  X.signInFirst = (title, what) => `${head(title)}${card(`<p class="mut">${what}</p><a class="btn pri" href="#account">Sign in or create an account</a>`)}`;

  // The anti-bot puzzle: find a number whose hash starts with enough zero bits.
  async function solve({ challenge, bits }) {
    const enc = new TextEncoder();
    for (let i = 0; ; i += 256) {
      const batch = await Promise.all(Array.from({ length: 256 }, (_, k) => crypto.subtle.digest('SHA-256', enc.encode(challenge + ':' + (i + k)))));
      const k = batch.findIndex((b) => { const h = new Uint8Array(b); for (let n = 0; n < bits; n++) if (h[n >> 3] & (128 >> (n & 7))) return false; return true; });
      if (k >= 0) return String(i + k);
    }
  }
  const busy = async (fn) => {
    const buttons = document.querySelectorAll('#view button'); buttons.forEach((b) => (b.disabled = true));
    try { return await fn(); } catch (e) { X.toast(e.message); } finally { buttons.forEach((b) => (b.disabled = false)); }
  };
  const say = (m) => { const n = $('#auth-msg'); if (n) n.textContent = m; };

  VIEWS.account = () => {
    if (!server()) return X.needsServer('Account', 'Email accounts, sign-in and verification run on the server.');
    const a = X.S.account;
    if (a) return `${head('Account', '<span class="pill ok">Signed in</span>')}${card(`${kv([['Email', esc(a.email)], ['Member ID', a.uid], ['Wallet', X.S.user.wallet ? esc(X.S.user.wallet.slice(0, 20)) + '…' : 'Not connected']])}
      <div class="row"><a class="btn pri" href="#profile">My profile</a><a class="btn" href="#wallet">Wallet</a>${a.admin ? '<a class="btn" href="admin.html">Admin panel</a>' : ''}${act('logout', '', 'Sign out')}</div>`)}
      ${card(`<h2>Change password</h2>${field('a-current', 'Current password', 'password', 'current-password')}${field('a-new', 'New password (10 characters or more)', 'password', 'new-password')}<div class="row">${act('changePassword', '', 'Change password', 'pri')}</div><p class="small mut">Changing it signs out your other devices.</p>`)}`;
    const t = X.tab.account || 0;
    const ref = X.ls.get('airdrop-ref');
    return head('Account') + tabs('account', ['Sign in', 'Create account']) + card(t === 0
      ? `<h2>Sign in</h2>${field('a-email', 'Email', 'email', 'email')}${field('a-pass', 'Password', 'password', 'current-password')}<div class="row">${act('login', '', 'Sign in', 'pri cta')}${act('forgot', '', 'Forgot password?')}${act('resend', '', 'Resend confirmation')}</div><p id="auth-msg" role="status" class="small gold"></p>`
      : `<h2>Create your account</h2>${field('a-email', 'Email', 'email', 'email')}${field('a-pass', 'Password (10 characters or more)', 'password', 'new-password')}<input id="a-website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">${ref ? `<p class="small mut">Referral code ${esc(ref)} will be applied.</p>` : ''}<div class="row">${act('register', '', 'Create account', 'pri cta')}</div><p id="auth-msg" role="status" class="small gold"></p><p class="small mut">We email you a confirmation link. We never ask for your wallet recovery words.</p>`);
  };
  A.register = async () => { await busy(async () => { say('Running a quick security check…'); const ch = await X.store.call('/api/auth/challenge'); const solution = await solve(ch);
    const r = await X.store.call('/api/auth/register', { email: val('a-email'), password: val('a-pass'), website: val('a-website'), challenge: ch.challenge, solution, ref: X.ls.get('airdrop-ref') || undefined }); say(r.message); }).catch(() => {}); if ($('#auth-msg')?.textContent.startsWith('Running')) say(''); return 'keep'; };
  A.login = async () => { let ok = false; await busy(async () => { await X.store.call('/api/auth/login', { email: val('a-email'), password: val('a-pass') }); ok = true; }); if (!ok) return 'keep'; X.toast('Signed in.'); };
  A.logout = async () => { await X.store.logout(); X.toast('Signed out.'); };
  A.forgot = async () => { await busy(async () => say((await X.store.call('/api/auth/forgot', { email: val('a-email') })).message)); return 'keep'; };
  A.resend = async () => { await busy(async () => say((await X.store.call('/api/auth/resend', { email: val('a-email') })).message)); return 'keep'; };
  A.changePassword = async () => { await busy(async () => { await X.store.call('/api/auth/password', { current: val('a-current'), password: val('a-new') }); X.toast('Password changed.'); $('#a-current').value = $('#a-new').value = ''; }); return 'keep'; };

  VIEWS.confirm = () => (server() ? head('Confirm your email') + card(`<p class="mut">Press the button to finish confirming your address.</p>${act('confirmEmail', '', 'Confirm my email', 'pri cta')}<p id="auth-msg" role="status" class="small gold"></p>`) : X.needsServer('Confirm your email', 'Email confirmation runs on the server.'));
  A.confirmEmail = async () => { await busy(async () => { say((await X.store.call('/api/auth/confirm', { token: X.query.token })).message); $('#view .card').insertAdjacentHTML('beforeend', '<a class="btn pri" href="#account">Sign in</a>'); }); return 'keep'; };
  VIEWS.reset = () => (server() ? head('New password') + card(`${field('a-new', 'New password (10 characters or more)', 'password', 'new-password')}<div class="row">${act('resetPassword', '', 'Save password', 'pri')}</div><p id="auth-msg" role="status" class="small gold"></p>`) : X.needsServer('New password', 'Password reset runs on the server.'));
  A.resetPassword = async () => { await busy(async () => { say((await X.store.call('/api/auth/reset', { token: X.query.token, password: val('a-new') })).message); $('#view .card').insertAdjacentHTML('beforeend', '<a class="btn pri" href="#account">Sign in</a>'); }); return 'keep'; };

  VIEWS.notifications = () => {
    if (!server()) return X.needsServer('Notifications', 'Notifications come from activity on the server.');
    if (!X.S.account) return X.signInFirst('Notifications', 'Sign in to see your notifications.');
    queueMicrotask(async () => {
      try {
        const r = await X.store.call('/api/notifications'), box = $('#notes'); if (!box) return;
        box.innerHTML = r.items.length ? r.items.map((n) => `<div class="note ${n.readAt ? '' : 'new'}">${n.uid ? `<a href="#member?uid=${esc(n.uid)}">${esc(n.name)}</a> ` : ''}<span>${esc(n.text)}</span><small>${when(n.at)}</small></div>`).join('') : '<p class="mut">No notifications yet.</p>';
        if (r.unread) { await X.store.call('/api/notifications/read', {}); const b = $('#bell b'); if (b) b.textContent = ''; }
      } catch (e) { X.toast(e.message); }
    });
    return head('Notifications') + card('<div id="notes"><p class="mut">Loading…</p></div>');
  };
});
