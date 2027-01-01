// One interface, two sources: the server when it is there, otherwise a clearly labelled on-device preview.
const E = window.AirdropEngine, R = window.AirdropTasks, F = window.AirdropReferral, G = window.AirdropArcade, C = window.AirdropChallenges;
// A referral link opens the app with ?ref=CODE; it is kept until the visitor signs in.
const incoming = new URLSearchParams(location.search).get('ref')?.toUpperCase();
const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } } };
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
let rateCache = null;
// Preview-only test controls (simulated joins, made-up referrals) appear only with ?test=1.
const session = { get: () => { try { return sessionStorage.getItem('airdrop-test') === '1'; } catch { return false; } }, set: () => { try { sessionStorage.setItem('airdrop-test', '1'); } catch { /* blocked */ } } };
if (new URLSearchParams(location.search).get('test') === '1') session.set();
const testing = session.get() || new URLSearchParams(location.search).get('test') === '1';
// Live rate for display. Where the host blocks outside requests it is shown as unavailable, never guessed.
async function previewPayment() {
  if (!rateCache || Date.now() - rateCache.at > 60000) {
    let usd = null;
    try { const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd', { signal: AbortSignal.timeout(3000) }); usd = (await r.json())['the-open-network']?.usd || null; } catch { /* unavailable */ }
    rateCache = { usd, at: Date.now() };
  }
  const usd = rateCache.usd;
  return { enabled: false, usdPerGram: usd, feeNano: '5000000000' };
}
function localStore() {
  const fresh = () => ({ st: E.create(Date.now()), tasks: structuredClone(R.DEFAULTS), completions: [], ledger: [], wallet: null, links: {}, hidden: [] });
  let d = ls.get('airdrop-app') || fresh();
  // Carry test data over from the previous version. Built-in tasks take the current reward tiers.
  d.tasks = d.tasks.map((t) => { const now = R.DEFAULTS.find((x) => x.id === t.id); return now ? { ...t, points: now.points, tier: now.tier } : t; });
  E.migrate(d.st, Date.now()); d.tasks = d.tasks.filter((t) => ['checkin', 'review', 'auto'].includes(t.verify));
  R.DEFAULTS.forEach((t) => { if (t.verify === 'auto' && !d.tasks.some((x) => x.id === t.id)) d.tasks.push(structuredClone(t)); });
  d.uid ||= 'U-' + E.codeFrom(rand(16)).slice(-9).replace('-', ''); d.code ||= 'R-' + E.codeFrom(rand(16)).replace(/-/g, '').slice(-8);
  d.profile ||= { username: '', fullName: '', avatar: '' }; d.refDates ||= [];
  const metric = { verified: () => (d.testVerified ? 1 : 0), seats: () => d.st.entries.filter((e) => e.wallet === d.wallet).length, checkins: () => d.completions.filter((c) => c.task === 'checkin' && c.status === 'done').length, referrals: () => d.refDates.length }; for (const k in d.links) if (/^tele/.test(k)) delete d.links[k];
  const save = () => ls.set('airdrop-app', d);
  const award = (t) => d.ledger.push({ points: t.points, reason: t.title, at: Date.now() });
  return {
    mode: 'preview', testing,
    // Points in and out (spending is a negative entry), and conversion into coins.
    book(points, reason) { d.ledger.push({ points, reason, at: Date.now(), app: 1 }); save(); },
    coins: () => d.coins || 0,
    convert(points, coins) { d.coins = (d.coins || 0) + coins; this.book(-points, 'Converted to coins'); },
    // Challenge games run on the device in the preview. Points stay on this device.
    async startChallenge(game, difficulty) {
      const seed = 1 + Math.floor(Math.random() * 2 ** 30);
      if (R.total(d.ledger) < 5) throw new Error('You need 5 points to play. Complete a task first.');
      this.book(-5, 'Puzzle entry');
      this.run = { id: seed, game, difficulty, seed, at: Date.now() };
      return { id: seed, puzzle: C.create(game, difficulty, seed).open };
    },
    async finishChallenge(id, answer) {
      const c = this.run; if (!c || c.id !== id) throw new Error('This game has already been recorded.');
      this.run = null;
      const r = C.grade(c.game, c.difficulty, c.seed, answer, Date.now() - c.at), today = new Date().toISOString().slice(0, 10);
      const x = (d.ch ||= { day: '', today: 0, paid: {}, best: {}, total: 0 });
      if (x.day !== today) { x.day = today; x.today = 0; x.paid = {}; }
      let points = 0, capped = false;
      if (r.won) {
        const k = c.game + ':' + c.difficulty; (x.best[c.game] ||= {})[c.difficulty] = Math.max(x.best[c.game]?.[c.difficulty] || 0, r.score);
        if (!x.paid[k]) { points = Math.min(C.POINTS[c.difficulty], C.CAP - x.today); if (points > 0) { x.paid[k] = 1; x.today += points; x.total += points; this.book(points, 'Puzzle win'); } else capped = true; }
      }
      save(); return { ...r, points, capped };
    },
    async state() {
      const progress = Object.fromEntries(Object.entries(metric).map(([k, f]) => [k, f()]));
      d.runs ||= []; d.gp ||= { paid: {}, progress: {}, total: 0, day: '', today: 0 };
      const today = new Date().toISOString().slice(0, 10);
      const boards = {};
      for (const g in G.LEVELS) { boards[g] = {}; for (const [k, p] of Object.entries(d.gp.progress[g] || {})) boards[g][k] = [{ name: d.profile.username || 'You', score: p.best }]; }
      const ch = d.ch || { best: {} }, challengeBoards = {};
      for (const [g, levels] of Object.entries(ch.best)) for (const [k, v] of Object.entries(levels)) (challengeBoards[g] ||= {})[k] = [{ name: d.profile.username || 'You', score: v }];
      return { account: null, signed: !!d.wallet, unread: 0, arcade: { runs: d.runs, boards, progress: d.gp.progress, points: d.gp.total, today: d.gp.day === today ? d.gp.today : 0, challenges: { boards: challengeBoards, best: ch.best, rewards: { ...C.POINTS, cap: C.CAP } } }, progress, profile: { uid: d.uid, code: d.code, ...d.profile }, referral: { rule: 'joined', percent: 0, invited: d.refDates.length, dates: d.refDates, commissions: [], referred: !!d.referredBy, leaderboard: d.refDates.length ? [{ name: d.profile.username || 'You', count: d.refDates.length }] : [] }, user: { wallet: d.wallet, verified: d.wallet ? d.testVerified || null : null }, visible: E.visible(d.st), history: E.history(d.st), entries: d.st.entries.filter((e) => e.wallet === d.wallet), payments: [], rewards: [], quantities: [],
        tasks: d.tasks, completions: d.completions, ledger: d.ledger, links: d.links, hidden: d.hidden, payment: await previewPayment() };
    },
    async connect() { d.wallet = 'TEST-WALLET-' + E.codeFrom(rand(16)).slice(-9); save(); return 'Test wallet connected. It holds no coins and proves no ownership.'; },
    async disconnect() { d.wallet = null; d.testVerified = null; save(); },
    async testVerify() { d.testVerified = d.testVerified ? null : 'test'; save(); },
    // No money moves in the preview; the ticket says so.
    async join(slot) {
      if (!d.testVerified) throw new Error('Verify yourself before joining.'); const e = E.register(d.st, { wallet: d.wallet, slot, verified: false, now: Date.now(), makeCode: () => E.codeFrom(rand(16)) }); save(); return e; },
    async submit(id, proof) {
      const t = d.tasks.find((x) => x.id === id), now = Date.now();
      if (!t || !R.live(t, now)) throw new Error('This task is not open.');
      if (['done', 'pending'].includes(R.status(t, d.completions, now))) throw new Error('Already completed or submitted.');
      if (t.verify === 'auto' && metric[t.metric]() < t.goal) throw new Error('This mission is not complete yet.');
      if (t.verify === 'review' && !proof.trim()) throw new Error('Add your proof before submitting.');
      const done = t.verify === 'checkin' || t.verify === 'auto';
      d.completions.push({ id: d.completions.length + 1, task: id, period: R.period(t, now), status: done ? 'done' : 'pending', proof, at: now });
      if (done) award(t); save();
      return done ? '+' + t.points + ' points.' + (t.verify === 'auto' ? ' Mission reward claimed.' : ' Checked in for today.') : 'Submitted. Points are added only after review.';
    },
    async saveProfile(p) { d.profile = F.cleanProfile(p); save(); return 'Profile saved.'; },
    async refer(code) {
      code = code.trim().toUpperCase();
      if (!F.CODE.test(code)) throw new Error('A referral code looks like R- followed by 8 characters.');
      if (code === d.code) throw new Error('You cannot use your own referral code.');
      if (d.referredBy) throw new Error('A referral code is already recorded for this account.');
      d.referredBy = code; save(); return 'Code saved on this device. A server confirms it once the site is live.';
    },
    // The preview replays the recording exactly as the server does.
    async submitRun({ game, mode, level, key, log }) {
      const opts = G.setup(game, mode, level, Date.now());
      if (opts.key !== key) throw new Error('That challenge has ended.');
      const r = G.replay(game, opts, log);
      if (!r.done) throw new Error('This game was not finished.');
      const gp = (d.gp ||= { paid: {}, progress: {}, total: 0, day: '', today: 0 }), today = new Date().toISOString().slice(0, 10);
      if (gp.day !== today) { gp.day = today; gp.today = 0; }
      if (mode === 'level') { const p = ((gp.progress[game] ||= {})[key] ||= { stars: 0, best: 0 }); p.stars = Math.max(p.stars, r.stars); p.best = Math.max(p.best, r.score); }
      let points = 0, capped = false;
      const id = game + ':' + key;
      if (r.won && !gp.paid[id]) { points = Math.min(mode === 'daily' ? G.DAILY_POINTS : G.REWARD[opts.level - 1], G.DAILY_CAP - gp.today); if (points > 0) { gp.paid[id] = points; gp.today += points; gp.total += points; this.book(points, 'Arcade win'); } else capped = true; }
      (d.runs ||= []).unshift({ game, mode, key, level: opts.level, score: r.score, won: r.won, at: Date.now() }); d.runs = d.runs.slice(0, 60);
      save(); return { score: r.score, won: r.won, points, capped };
    },
    admin: {
      testReferrals(n) { if (!n) d.refDates = []; else for (let i = 0; i < n; i++) d.refDates.push(Date.now()); save(); },
      review(id, ok) { const c = d.completions.find((x) => x.id === id && x.status === 'pending'); if (!c) return; c.status = ok ? 'done' : 'rejected'; if (ok) award(d.tasks.find((t) => t.id === c.task)); save(); },
      saveTask(t) { const i = d.tasks.findIndex((x) => x.id === t.id); if (i < 0) d.tasks.push(t); else d.tasks[i] = t; save(); },
      links(l) { d.links = l; save(); }, hidden(h) { d.hidden = h; save(); },
      fill(slot, n) { E.fill(d.st, slot, n, Date.now()); save(); },
      reset() { d = fresh(); save(); },
    },
  };
}
function serverStore(config, base = '') {
  let ton = null;
  // A server on another address (the app, the web preview) is reached with a sign-in token.
  const auth = () => (base && ls.get('airdrop-token') ? { authorization: 'Bearer ' + ls.get('airdrop-token') } : {});
  // On the server's own address the session is an HttpOnly cookie that scripts cannot read.
  const call = async (path, body, method) => {
    const r = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'), headers: { ...auth(), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'The server is not reachable. Try again.'), { code: j.code });
    if (base && j.token) ls.set('airdrop-token', j.token);
    return j;
  };
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('The wallet library could not be loaded.')); document.head.appendChild(s); });
  async function wallet() {
    if (!config.tonConnect) throw new Error('Wallet connection needs the application domain to be configured.');
    if (!ton) { await script('https://cdn.jsdelivr.net/npm/@tonconnect/ui@2/dist/tonconnect-ui.min.js'); ton = new window.TON_CONNECT_UI.TonConnectUI({ manifestUrl: (base || location.origin) + '/tonconnect-manifest.json' }); await ton.connectionRestored; }
    return ton;
  }
  let signed = false;
  return {
    mode: 'server', testing: false, config, call,
    // Raw file upload (picture or video).
    async upload(path, file, headers = {}) {
      const r = await fetch(base + path, { method: 'POST', headers: { ...auth(), 'content-type': file.type || 'application/octet-stream', ...headers }, body: file });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Upload failed.'); return j;
    },
    // Asks the member to approve a prepared transaction in their own wallet. Nothing is sent without that approval.
    async send(request) {
      const t = await wallet(); if (!t.connected) throw new Error('Reconnect your wallet in the Wallet page, then try again.');
      await t.sendTransaction(request);
    },
    async startChallenge(game, difficulty) { return call('/api/challenge/start', { game, difficulty }); },
    async finishChallenge(id, answer) { return call('/api/challenge/finish', { id, answer }); },
    async state() { const s = await call('/api/state'); signed = !!s.account; s.signed = signed; s.progress = s.account ? { verified: s.user.verified ? 1 : 0, seats: s.entries.filter((e) => e.walletVerified).length, checkins: s.completions.filter((c) => c.task === 'checkin' && c.status === 'done').length, referrals: s.referral.dates.length } : {};
      return { ...s, links: s.settings.links || {}, hidden: s.settings.hidden || [], payment: (await call('/api/config')).payment }; },
    async connect() {
      if (!signed) { location.hash = 'account'; return 'Sign in first, then connect your wallet.'; }
      const t = await wallet(); if (t.connected) await t.disconnect();
      const { payload } = await call('/api/wallet/challenge');
      t.setConnectRequestParameters({ state: 'ready', value: { tonProof: payload } });
      return new Promise((ok, no) => {
        const stop = t.onStatusChange(async (w) => {
          const p = w?.connectItems?.tonProof?.proof; if (!p) return; stop();
          try { await call('/api/wallet/link', { address: w.account.address, domain: p.domain.value, timestamp: p.timestamp, payload: p.payload, signature: p.signature, stateInit: w.account.walletStateInit, network: w.account.chain }); ok('Wallet linked to your account. No funds were moved.'); } catch (e) { await t.disconnect().catch(() => {}); no(e); }
        });
        t.openModal();
      });
    },
    async disconnect() { await call('/api/wallet/unlink', {}); if (ton?.connected) await ton.disconnect(); },
    async logout() { await call('/api/auth/logout', {}); ls.set('airdrop-token', null); if (ton?.connected) await ton.disconnect(); },
    // Quote, approve in the wallet, then wait for the server to find the transfer on chain.
    async join(slot, progress) {
      const t = await wallet(); if (!t.connected) throw new Error('Reconnect your wallet, then try again.');
      const q = await call('/api/join/quote', { slot });
      ls.set('airdrop-pending', q.id);
      progress('Approve the payment in your wallet.');
      await t.sendTransaction({ validUntil: Math.floor(q.expiresAt / 1000), network: config.payment.network === 'testnet' ? '-3' : '-239', messages: [{ address: q.to, amount: q.feeNano, payload: q.payload }] });
      return this.check(q.id, progress);
    },
    async check(id, progress) {
      for (let i = 0; i < 40; i++) {
        const r = await call('/api/join/confirm', { id });
        if (r.status === 'joined') { ls.set('airdrop-pending', null); return { ...r.entry, txHash: r.txHash }; }
        if (r.status === 'refund_due') throw new Error('Your payment arrived but the slot had filled. A refund is recorded for review.');
        if (r.status === 'expired') throw new Error('No payment was found for this request.');
        progress('Waiting for blockchain confirmation…');
        await new Promise((ok) => setTimeout(ok, 5000));
      }
      throw new Error('Not confirmed yet. Use "Check my payment" shortly.');
    },
    async submitRun(run) { return call('/api/game', run); },
    async saveProfile(p) { await call('/api/profile', p); return 'Profile saved.'; },
    async refer(code) { await call('/api/referral', { code }); return 'Referral code recorded.'; },
    async submit(task, proof) { const r = await call('/api/task', { task, proof }); return r.status === 'done' ? 'Verified. Points added.' : 'Submitted. Points are added only after review.'; },
  };
}
// Server on another address: games, tasks and points stay on the device as before, while the
// account, wallet, slots and joining fee come from the live server.
function joined(local, live) {
  const state = local.state;
  // The server's answer is kept for a short while, so moving between pages does not wait for the network.
  let last = null, at = 0;
  const changed = (fn) => async (...args) => { try { return await fn.apply(store, args); } finally { at = 0; } };
  const store = {
    ...local, live, config: live.config, send: live.send,
    call: (path, body, method) => (body || method ? changed(live.call)(path, body, method) : live.call(path)),
    // Signed in: the server records it. Signed out: it stays on this device.
    ...Object.fromEntries(['submit', 'submitRun', 'startChallenge', 'finishChallenge', 'saveProfile', 'refer'].map((name) => [name, (...args) =>
      (last?.account ? changed(live[name]) : local[name]).apply(store, args)])),
    connect: changed(live.connect), disconnect: changed(live.disconnect), logout: changed(live.logout), join: changed(live.join), check: changed(live.check),
    async state() {
      const s = await state.call(this);
      if (Date.now() - at > 20000) {
        try {
          last = await Promise.race([live.state(), new Promise((_, no) => setTimeout(no, 8000))]);
          at = Date.now(); this.offline = false;
        } catch { last = null; this.offline = true; }
      }
      if (last) { for (const k of ['account', 'user', 'visible', 'history', 'entries', 'payments', 'rewards', 'payment']) s[k] = last[k]; s.signed = last.signed; }
      // A signed-in member's tasks, points and game records are the server's. Games that run only on the
      // device (bonuses, entry costs, conversions) still add their own entries on top.
      if (last?.account) {
        for (const k of ['tasks', 'completions', 'progress', 'arcade', 'referral', 'profile']) s[k] = last[k];
        s.ledger = [...last.ledger, ...s.ledger.filter((l) => l.app && l.reason !== 'Welcome points')].sort((a, b) => a.at - b.at);
      }
      else { s.account = null; s.user = { wallet: null, verified: false }; s.entries = []; s.payments = []; s.payment = { ...s.payment, enabled: false }; }
      return s;
    },
  };
  return store;
}
window.makeStore = async () => {
  if (incoming && F.CODE.test(incoming)) ls.set('airdrop-ref', incoming);
  try { const r = await fetch('/api/config'); if (r.ok && r.headers.get('content-type')?.includes('json')) { const c = await r.json(); if (c.server) return serverStore(c); } } catch { /* static hosting */ }
  if (window.API_BASE) {
    const base = window.API_BASE.replace(/\/$/, '');
    return joined(localStore(), serverStore({ server: true, tonConnect: true, payment: { network: 'testnet' } }, base));
  }
  return localStore();
};
window.ls = ls;
