// One interface, two sources: the server when it is there, otherwise a clearly labelled on-device preview.
const E = window.AirdropEngine, R = window.AirdropTasks, F = window.AirdropReferral, G = window.AirdropArcade;
// A referral link opens the app with ?ref=CODE; it is kept until the visitor signs in.
const incoming = new URLSearchParams(location.search).get('ref')?.toUpperCase();
const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } } };
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
let rateCache = null;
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
  // Carry test data over from the previous version.
  E.migrate(d.st, Date.now()); d.tasks = d.tasks.filter((t) => ['checkin', 'review', 'auto'].includes(t.verify));
  R.DEFAULTS.forEach((t) => { if (t.verify === 'auto' && !d.tasks.some((x) => x.id === t.id)) d.tasks.push(structuredClone(t)); });
  d.uid ||= 'U-' + E.codeFrom(rand(16)).slice(-9).replace('-', ''); d.code ||= 'R-' + E.codeFrom(rand(16)).replace(/-/g, '').slice(-8);
  d.profile ||= { username: '', fullName: '', avatar: '' }; d.refDates ||= [];
  const metric = { verified: () => (d.testVerified ? 1 : 0), seats: () => d.st.entries.filter((e) => e.wallet === d.wallet).length, checkins: () => d.completions.filter((c) => c.task === 'checkin' && c.status === 'done').length, referrals: () => d.refDates.length }; for (const k in d.links) if (/^tele/.test(k)) delete d.links[k];
  const save = () => ls.set('airdrop-app', d);
  const award = (t) => d.ledger.push({ points: t.points, reason: t.title, at: Date.now() });
  return {
    mode: 'preview',
    async state() {
      const progress = Object.fromEntries(Object.entries(metric).map(([k, f]) => [k, f()]));
      d.runs ||= []; d.gp ||= { paid: {}, progress: {}, total: 0, day: '', today: 0 };
      const today = new Date().toISOString().slice(0, 10);
      const boards = {};
      for (const g in G.LEVELS) { boards[g] = {}; for (const [k, p] of Object.entries(d.gp.progress[g] || {})) boards[g][k] = [{ name: d.profile.username || 'You', score: p.best }]; }
      return { arcade: { runs: d.runs, boards, progress: d.gp.progress, points: d.gp.total, today: d.gp.day === today ? d.gp.today : 0 }, progress, profile: { uid: d.uid, code: d.code, ...d.profile }, referral: { rule: 'joined', percent: 0, invited: d.refDates.length, dates: d.refDates, commissions: [], referred: !!d.referredBy, leaderboard: d.refDates.length ? [{ name: d.profile.username || 'You', count: d.refDates.length }] : [] }, user: { wallet: d.wallet, verified: d.wallet ? d.testVerified || null : null }, visible: E.visible(d.st), history: E.history(d.st), entries: d.st.entries.filter((e) => e.wallet === d.wallet), payments: [], rewards: [], quantities: [],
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
      if (r.won && !gp.paid[id]) { points = Math.min(mode === 'daily' ? G.DAILY_POINTS : G.REWARD[opts.level - 1], G.DAILY_CAP - gp.today); if (points > 0) { gp.paid[id] = points; gp.today += points; gp.total += points; } else capped = true; }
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
function serverStore(config) {
  let token = ls.get('airdrop-token'), ton = null; // the session survives restarts until it expires
  const call = async (path, body) => {
    const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: token ? { authorization: 'Bearer ' + token } : {}, body: body && JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
  };
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('The wallet library could not be loaded.')); document.head.appendChild(s); });
  async function wallet() {
    if (!config.tonConnect) throw new Error('Wallet connection needs the application domain to be configured.');
    if (!ton) { await script('https://cdn.jsdelivr.net/npm/@tonconnect/ui@2/dist/tonconnect-ui.min.js'); ton = new window.TON_CONNECT_UI.TonConnectUI({ manifestUrl: location.origin + '/tonconnect-manifest.json' }); await ton.connectionRestored; }
    return ton;
  }
  return {
    mode: 'server',
    async state() { const s = await call('/api/state'); if (s.user.wallet) s.progress = { verified: s.user.verified ? 1 : 0, seats: s.entries.filter((e) => e.walletVerified).length, checkins: s.completions.filter((c) => c.task === 'checkin' && c.status === 'done').length, referrals: s.referral.dates.length };
      else s.progress = {}; if (token && !s.user.wallet) { token = null; ls.set('airdrop-token', null); } return { ...s, links: s.settings.links || {}, hidden: s.settings.hidden || [], payment: (await call('/api/config')).payment }; },
    async connect() {
      const t = await wallet(); if (t.connected) await t.disconnect();
      const { payload } = await call('/api/auth/challenge');
      t.setConnectRequestParameters({ state: 'ready', value: { tonProof: payload } });
      return new Promise((ok, no) => {
        const stop = t.onStatusChange(async (w) => {
          const p = w?.connectItems?.tonProof?.proof; if (!p) return; stop();
          try { token = (await call('/api/auth/verify', { address: w.account.address, domain: p.domain.value, timestamp: p.timestamp, payload: p.payload, signature: p.signature, ref: ls.get('airdrop-ref') || undefined })).token; ls.set('airdrop-token', token); ok('Wallet verified. No funds were moved.'); } catch (e) { no(e); }
        });
        t.openModal();
      });
    },
    async disconnect() { token = null; ls.set('airdrop-token', null); if (ton?.connected) await ton.disconnect(); },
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
window.makeStore = async () => {
  if (incoming && F.CODE.test(incoming)) ls.set('airdrop-ref', incoming);
  try { const r = await fetch('/api/config'); if (r.ok && r.headers.get('content-type')?.includes('json')) return serverStore(await r.json()); } catch { /* static hosting */ }
  return localStore();
};
window.ls = ls;
