// Live markets and a demo trading account. Prices are live; the dollars are practice money with no cash value.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS } = X, view = document.getElementById('view');
  const REST = 'https://data-api.binance.vision/api/v3', WS = 'wss://data-stream.binance.vision/stream?streams=';
  const CRYPTO = [['GRAM', 'Gram'], ['NOT', 'Notcoin'], ['DOGS', 'Dogs'], ['BTC', 'Bitcoin'], ['ETH', 'Ethereum'], ['BNB', 'BNB'], ['SOL', 'Solana'], ['XRP', 'XRP'], ['DOGE', 'Dogecoin'], ['TRX', 'TRON']];
  const FOREX = [['EUR/USD', 'Euro', 'FX:EURUSD'], ['GBP/USD', 'Pound', 'FX:GBPUSD'], ['USD/JPY', 'Yen', 'FX:USDJPY'], ['USD/CHF', 'Swiss franc', 'FX:USDCHF'], ['AUD/USD', 'Australian dollar', 'FX:AUDUSD'], ['USD/CAD', 'Canadian dollar', 'FX:USDCAD'], ['NZD/USD', 'New Zealand dollar', 'FX:NZDUSD'], ['XAU/USD', 'Gold', 'OANDA:XAUUSD'], ['XAG/USD', 'Silver', 'OANDA:XAGUSD']];
  const isFx = (s) => s.includes('/');
  const price = {}, change = {}, seen = {};
  const set = (s, p, c) => { if (!(p > 0)) return; price[s] = p; seen[s] = Date.now(); if (c !== undefined) change[s] = c; };
  const live = (s) => price[s] && Date.now() - seen[s] < 180000;
  const fmt = (s, p = price[s]) => (!p ? '—' : p >= 1000 ? p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : p >= 20 ? p.toFixed(3) : p >= 0.1 ? p.toFixed(isFx(s) ? 5 : 4) : p.toPrecision(4));
  const usd = (v) => (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (c) => (c === undefined ? '' : `<em class="${c >= 0 ? 'up' : 'dn'}">${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(2)}%</em>`);
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json(); };

  // ---------- demo account ----------
  const load = () => { try { const a = JSON.parse(localStorage.getItem('airdrop-trade')); if (a && Array.isArray(a.open)) return a; } catch { /* first visit */ } return { cash: 0, claimed: false, open: [], done: [] }; };
  let acc = load();
  const keep = () => { try { localStorage.setItem('airdrop-trade', JSON.stringify(acc)); } catch { /* private mode */ } };
  const pnl = (p) => (price[p.s] ? Math.max(-p.amount, p.side * (price[p.s] / p.entry - 1) * p.amount * p.lev) : 0);
  const equity = () => acc.cash + acc.open.reduce((a, p) => a + p.amount + pnl(p), 0);
  const closePos = (id, why = '') => {
    const i = acc.open.findIndex((p) => p.id === id), p = acc.open[i]; if (!p || !price[p.s]) return;
    const gain = pnl(p); acc.cash += p.amount + gain; acc.open.splice(i, 1); acc.done.unshift({ s: p.s, side: p.side, gain, entry: p.entry, exit: price[p.s], why }); acc.done.length = Math.min(acc.done.length, 20); keep();
  };

  // ---------- feeds ----------
  let symbol = 'GRAM', frame = '1m', tabName = 'crypto', candles = [], candleKey = '', ws = null, timers = [], running = false, amount = 100, lev = 10;
  async function tickers() {
    try { const list = await get(`${REST}/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(CRYPTO.map(([s]) => s + 'USDT')))}`); for (const t of list) set(t.symbol.slice(0, -4), +t.lastPrice, +t.priceChangePercent); paint(); } catch { /* shown as unavailable */ }
  }
  async function forex() {
    try { const d = await get('https://api.fxratesapi.com/latest?base=USD&currencies=EUR,GBP,JPY,CHF,AUD,CAD,NZD'); for (const [s] of FOREX.slice(0, 7)) { const [a, b] = s.split('/'), rate = d.rates[a === 'USD' ? b : a]; if (rate) set(s, a === 'USD' ? rate : 1 / rate); } paint(); } catch { /* shown as unavailable */ }
  }
  async function metals() {
    for (const [s] of FOREX.slice(7)) try { set(s, +(await get('https://api.gold-api.com/price/' + s.slice(0, 3))).price); } catch { /* shown as unavailable */ }
    paint();
  }
  async function history() {
    if (isFx(symbol)) return;
    const key = symbol + frame; candleKey = key;
    try { const k = await get(`${REST}/klines?symbol=${symbol}USDT&interval=${frame}&limit=90`); if (candleKey === key) { candles = k.map((c) => ({ t: c[0], o: +c[1], h: +c[2], l: +c[3], c: +c[4] })); paint(); } } catch { /* chart says unavailable */ }
  }
  function socket() {
    ws?.close(); if (!running) return;
    const streams = CRYPTO.map(([s]) => s.toLowerCase() + 'usdt@miniTicker'); if (!isFx(symbol)) streams.push(`${symbol.toLowerCase()}usdt@kline_${frame}`);
    const mine = new WebSocket(WS + streams.join('/')); ws = mine;
    let dirty = false;
    mine.onmessage = (e) => {
      const d = JSON.parse(e.data).data; if (!d) return;
      if (d.e === '24hrMiniTicker') set(d.s.slice(0, -4), +d.c, (d.c / d.o - 1) * 100);
      if (d.e === 'kline' && candleKey === d.s.slice(0, -4) + d.k.i && candles.length) { const k = d.k, c = { t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c }; if (candles.at(-1).t === c.t) candles[candles.length - 1] = c; else { candles.push(c); candles.shift(); } }
      if (!dirty) { dirty = true; setTimeout(() => { dirty = false; paint(); }, 400); }
    };
    mine.onclose = () => { if (running && ws === mine) setTimeout(() => ws === mine && socket(), 3000); };
  }
  function start() {
    if (running) return; running = true;
    tickers(); forex(); metals(); socket(); history();
    timers = [setInterval(forex, 60000), setInterval(metals, 30000), setInterval(() => { if (!ws || ws.readyState !== 1) tickers(); }, 8000)];
  }
  function stop() { running = false; timers.forEach(clearInterval); ws?.close(); ws = null; }

  // ---------- drawing ----------
  function canvasOf(c, h) { const w = c.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!w) return null; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h }; }
  function chart() {
    const el = view.querySelector('#mk-chart'); if (!el || isFx(symbol)) return;
    const c = canvasOf(el, 300); if (!c) return; const { g, w, h } = c;
    if (!candles.length || candleKey !== symbol + frame) { g.fillStyle = '#9fb0e8'; g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillText('Loading live chart…', w / 2, h / 2); return; }
    const pad = 64, lo = Math.min(...candles.map((k) => k.l)), hi = Math.max(...candles.map((k) => k.h)), span = hi - lo || hi * 0.001;
    const Y = (v) => 10 + (1 - (v - lo) / span) * (h - 34), step = (w - pad) / candles.length;
    g.font = '10px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) { const v = lo + (span * i) / 4, y = Y(v); g.strokeStyle = 'rgba(143,170,255,.13)'; g.beginPath(); g.moveTo(0, y); g.lineTo(w - pad, y); g.stroke(); g.fillStyle = '#8796c8'; g.fillText(fmt(symbol, v), w - pad + 6, y); }
    candles.forEach((k, i) => { const x = i * step + step / 2, up = k.c >= k.o; g.strokeStyle = g.fillStyle = up ? '#22d99a' : '#ff4d6d'; g.beginPath(); g.moveTo(x, Y(k.h)); g.lineTo(x, Y(k.l)); g.stroke(); g.fillRect(x - step * 0.33, Y(Math.max(k.o, k.c)), step * 0.66, Math.max(1, Math.abs(Y(k.o) - Y(k.c)))); });
    const line = (v, color, label) => { if (v < lo || v > hi) return; const y = Y(v); g.setLineDash([4, 4]); g.strokeStyle = color; g.beginPath(); g.moveTo(0, y); g.lineTo(w - pad, y); g.stroke(); g.setLineDash([]); g.fillStyle = color; g.fillRect(w - pad, y - 8, pad, 16); g.fillStyle = '#04102c'; g.fillText(label, w - pad + 6, y); };
    acc.open.filter((p) => p.s === symbol).forEach((p) => line(p.entry, p.side > 0 ? '#7dffc8' : '#ff9db0', fmt(symbol, p.entry)));
    line(candles.at(-1).c, '#ffd66b', fmt(symbol, candles.at(-1).c));
    g.fillStyle = '#8796c8'; g.textAlign = 'center'; for (const i of [8, 34, 60, 84]) if (candles[i]) g.fillText(new Date(candles[i].t).toLocaleTimeString('en-GB', frame === '1d' ? { day: '2-digit', month: 'short' } : { hour: '2-digit', minute: '2-digit' }), i * step, h - 8);
  }
  const sparks = {};
  function spark(el) {
    const s = el.dataset.spark, data = sparks[s]; const c = canvasOf(el, 54); if (!c || !data) return; const { g, w, h } = c;
    const all = price[s] ? [...data, price[s]] : data, lo = Math.min(...all), hi = Math.max(...all), up = all.at(-1) >= all[0], color = up ? '#22d99a' : '#ff4d6d';
    const path = () => { g.beginPath(); all.forEach((v, i) => g[i ? 'lineTo' : 'moveTo']((i / (all.length - 1)) * w, 4 + (1 - (v - lo) / (hi - lo || 1)) * (h - 8))); };
    path(); g.lineTo(w, h); g.lineTo(0, h); const fill = g.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, color + '55'); fill.addColorStop(1, color + '00'); g.fillStyle = fill; g.fill(); path(); g.strokeStyle = color; g.lineWidth = 1.8; g.stroke();
  }
  function paint() {
    if (!view.querySelector('[data-mk]')) return;
    view.querySelectorAll('[data-px]').forEach((n) => (n.textContent = (isFx(n.dataset.px) ? '' : '$') + fmt(n.dataset.px)));
    view.querySelectorAll('[data-ch]').forEach((n) => (n.innerHTML = pct(change[n.dataset.ch])));
    view.querySelectorAll('[data-spark]').forEach(spark);
    if (!view.querySelector('#mk')) return;
    for (const p of [...acc.open]) if (price[p.s] && pnl(p) <= -p.amount) { closePos(p.id, 'stopped out'); account(); }
    const e = equity(), open = e - acc.cash - acc.open.reduce((a, p) => a + p.amount, 0);
    const put = (id, v) => { const n = view.querySelector(id); if (n) n.textContent = v; };
    put('#mk-eq', usd(e)); put('#mk-cash', usd(acc.cash)); const o = view.querySelector('#mk-pnl'); if (o) { o.textContent = usd(open); o.className = open >= 0 ? 'up' : 'dn'; }
    view.querySelectorAll('[data-pnl]').forEach((n) => { const p = acc.open.find((q) => q.id === +n.dataset.pnl); if (p) { const v = pnl(p); n.textContent = usd(v); n.className = v >= 0 ? 'up' : 'dn'; } });
    chart();
  }

  // ---------- screens ----------
  const row = ([s, name]) => `<button type="button" class="mk-row ${s === symbol ? 'on' : ''}" data-sym="${s}"><span><b>${s}</b><small>${name}</small></span><span><b data-px="${s}">${fmt(s)}</b><i data-ch="${s}">${pct(change[s])}</i></span></button>`;
  function account() {
    const el = view.querySelector('#mk-acc'); if (!el) return;
    const canClaim = !acc.claimed || equity() < 100;
    el.innerHTML = `<div class="mk-bank"><div><small>Demo equity</small><b id="mk-eq">${usd(equity())}</b></div><div><small>Free cash</small><span id="mk-cash">${usd(acc.cash)}</span></div><div><small>Open profit</small><span id="mk-pnl">$0.00</span></div></div>
      ${canClaim ? '<button type="button" class="btn gold mk-claim" data-mk-claim>🎁 Claim $10,000 demo</button>' : ''}<p class="small mut">Practice money only. It cannot be withdrawn and has no cash value.</p>`;
    const list = view.querySelector('#mk-pos');
    if (list) list.innerHTML = (acc.open.length ? acc.open.map((p) => `<div class="mk-pos"><span><b class="${p.side > 0 ? 'up' : 'dn'}">${p.side > 0 ? 'BUY' : 'SELL'}</b> ${p.s}<small>${usd(p.amount)} × ${p.lev} at ${fmt(p.s, p.entry)}</small></span><b data-pnl="${p.id}">$0.00</b><button type="button" class="btn" data-close="${p.id}">Close</button></div>`).join('') : '<p class="mut small">No open trades.</p>')
      + (acc.done.length ? `<h3>History</h3>${acc.done.slice(0, 8).map((p) => `<div class="mk-pos"><span>${p.side > 0 ? 'Buy' : 'Sell'} ${p.s}<small>${fmt(p.s, p.entry)} → ${fmt(p.s, p.exit)}${p.why ? ' · ' + p.why : ''}</small></span><b class="${p.gain >= 0 ? 'up' : 'dn'}">${usd(p.gain)}</b></div>`).join('')}` : '');
  }
  function detail() {
    const el = view.querySelector('#mk-detail'); if (!el) return;
    const [, name, tv] = [...CRYPTO, ...FOREX].find(([s]) => s === symbol);
    el.innerHTML = `<div class="mk-title"><div><b>${symbol}${isFx(symbol) ? '' : '/USDT'}</b><small>${name}</small></div><div><b data-px="${symbol}">${fmt(symbol)}</b><i data-ch="${symbol}">${pct(change[symbol])}</i></div></div>`
      + (isFx(symbol) ? `<iframe title="${symbol} live chart" loading="lazy" referrerpolicy="origin" src="https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tv)}&interval=1&theme=dark&style=1&hidesidetoolbar=1&saveimage=0&withdateranges=0"></iframe><p class="small mut">Chart by TradingView. Forex and metals close at weekends and holidays.</p>`
        : `<div class="mk-frames">${['1m', '5m', '15m', '1h', '1d'].map((f) => `<button type="button" class="${f === frame ? 'on' : ''}" data-frame="${f}">${f}</button>`).join('')}<span><span class="live"></span> LIVE</span></div><canvas id="mk-chart" aria-label="${symbol} candlestick chart"></canvas>`)
      + `<div class="mk-order"><label>Amount $<input id="mk-amt" type="number" inputmode="decimal" min="1" value="${amount}"></label><label>Leverage<select id="mk-lev">${[1, 5, 10, 50, 100].map((v) => `<option value="${v}" ${v === lev ? 'selected' : ''}>${v}×</option>`).join('')}</select></label>
        <button type="button" class="btn mk-buy" data-side="1">▲ BUY</button><button type="button" class="btn mk-sell" data-side="-1">▼ SELL</button></div>`;
    paint();
  }
  VIEWS.markets = () => {
    if (X.query?.s && [...CRYPTO, ...FOREX].some(([s]) => s === X.query.s)) { symbol = X.query.s; tabName = isFx(symbol) ? 'forex' : 'crypto'; }
    return `<div id="mk" data-mk>${X.head('Live Markets', '<span class="pill wait">DEMO TRADING</span>')}<section class="card" id="mk-acc"></section>
      <div class="tabs mk-tabs"><button type="button" class="btn ${tabName === 'crypto' ? 'on' : ''}" data-tab="crypto">Crypto</button><button type="button" class="btn ${tabName === 'forex' ? 'on' : ''}" data-tab="forex">Forex &amp; metals</button></div>
      <div class="mk-list">${(tabName === 'crypto' ? CRYPTO : FOREX).map(row).join('')}</div><section class="card" id="mk-detail"></section><section class="card"><h2>Your trades</h2><div id="mk-pos"></div></section></div>`;
  };
  const home = VIEWS.home;
  VIEWS.home = () => {
    const strip = `<div class="mk-home" data-mk><div class="sh"><div><span class="eb">LIVE PRICES</span><h2>GRAM · NOT · DOGS</h2></div><a class="btn" href="#markets">Trade demo →</a></div><div class="mk-three">${CRYPTO.slice(0, 3).map(([s, n]) => `<a class="card mk-mini" href="#markets?s=${s}"><div><img src="img/${s.toLowerCase()}.png" alt=""><b>${s}</b><i data-ch="${s}">${pct(change[s])}</i></div><span data-px="${s}">${price[s] ? '$' + fmt(s) : '—'}</span><canvas data-spark="${s}"></canvas></a>`).join('')}</div></div>`;
    const page = home(), at = page.indexOf('<div class="sh rv">');
    return at < 0 ? page + strip : page.slice(0, at) + strip + page.slice(at);
  };

  view.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sym],[data-tab],[data-frame],[data-side],[data-close],[data-mk-claim]'); if (!b || !view.querySelector('#mk')) return;
    const d = b.dataset;
    if (d.sym) { symbol = d.sym; candles = []; view.querySelectorAll('.mk-row').forEach((n) => n.classList.toggle('on', n === b)); detail(); socket(); history(); view.querySelector('#mk-detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (d.tab) { tabName = d.tab; view.querySelectorAll('[data-tab]').forEach((n) => n.classList.toggle('on', n === b)); view.querySelector('.mk-list').innerHTML = (tabName === 'crypto' ? CRYPTO : FOREX).map(row).join(''); view.querySelector(`.mk-row`).click(); }
    else if (d.frame) { frame = d.frame; candles = []; detail(); socket(); history(); }
    else if (d.side) {
      amount = +view.querySelector('#mk-amt').value; lev = +view.querySelector('#mk-lev').value;
      if (!live(symbol)) return X.toast('Live price is not available yet.');
      if (!(amount >= 1)) return X.toast('Enter an amount of at least $1.');
      if (amount > acc.cash + 1e-9) return X.toast(acc.claimed ? 'Not enough free demo cash.' : 'Claim your demo dollars first.');
      acc.cash -= amount; acc.open.unshift({ id: Date.now(), s: symbol, side: +d.side, amount, lev, entry: price[symbol] }); keep(); account(); paint(); X.toast(`${d.side > 0 ? 'Bought' : 'Sold'} ${symbol} at ${fmt(symbol)}`);
    } else if (d.close) { closePos(+d.close); account(); paint(); }
    else { acc.cash = 10000; acc.open = []; acc.claimed = true; keep(); account(); paint(); X.toast('$10,000 demo dollars added.'); }
  });
  let mounted = null;
  new MutationObserver(() => {
    const root = view.querySelector('[data-mk]');
    if (root === mounted) return;
    mounted = root; if (!root) return stop();
    if (root.id === 'mk') { candles = []; account(); detail(); }
    if (running) { socket(); history(); } else start();
    if (root.classList.contains('mk-home')) for (const [s] of CRYPTO.slice(0, 3)) get(`${REST}/klines?symbol=${s}USDT&interval=15m&limit=96`).then((k) => { sparks[s] = k.map((c) => +c[4]); paint(); }).catch(() => {});
    paint();
  }).observe(view, { childList: true });
});
