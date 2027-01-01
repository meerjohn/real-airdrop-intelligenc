// Live markets and a demo trading account. Prices are live; the dollars are practice money with no cash value.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS } = X, view = document.getElementById('view');
  const REST = 'https://data-api.binance.vision/api/v3', WS = 'wss://data-stream.binance.vision/stream?streams=';
  const CRYPTO = [['GRAM', 'Gram'], ['NOT', 'Notcoin'], ['DOGS', 'Dogs'], ['BTC', 'Bitcoin'], ['ETH', 'Ethereum'], ['BNB', 'BNB'], ['SOL', 'Solana'], ['XRP', 'XRP'], ['DOGE', 'Dogecoin'], ['TRX', 'TRON']];
  const FOREX = [['EUR/USD', 'Euro', 'FX:EURUSD'], ['GBP/USD', 'Pound', 'FX:GBPUSD'], ['USD/JPY', 'Yen', 'FX:USDJPY'], ['USD/CHF', 'Swiss franc', 'FX:USDCHF'], ['AUD/USD', 'Australian dollar', 'FX:AUDUSD'], ['USD/CAD', 'Canadian dollar', 'FX:USDCAD'], ['NZD/USD', 'New Zealand dollar', 'FX:NZDUSD'], ['XAU/USD', 'Gold', 'OANDA:XAUUSD'], ['XAG/USD', 'Silver', 'OANDA:XAGUSD']];
  const isFx = (s) => s.includes('/');
  const price = {}, change = {}, seen = {}, book = {};
  const set = (s, p, c) => { if (!(p > 0)) return; price[s] = p; seen[s] = Date.now(); if (c !== undefined) change[s] = c; };
  // Crypto has a real bid and ask. The free forex and metal feeds give one price, so the demo adds a small spread.
  const SPREAD = (s) => (s === 'XAU/USD' ? price[s] * 0.00012 : s === 'XAG/USD' ? price[s] * 0.0006 : price[s] * 0.00008);
  const quote = (s, b, a) => { if (b > 0 && a >= b) { book[s] = { bid: b, ask: a, at: Date.now() }; set(s, (a + b) / 2); } };
  const bid = (s) => (isFx(s) ? price[s] && price[s] - SPREAD(s) / 2 : book[s]?.bid);
  const ask = (s) => (isFx(s) ? price[s] && price[s] + SPREAD(s) / 2 : book[s]?.ask);
  const live = (s) => bid(s) > 0 && Date.now() - (isFx(s) ? seen[s] : book[s].at) < (isFx(s) ? 180000 : 30000);
  const fmt = (s, p = price[s]) => (!p ? '—' : p >= 1000 ? p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : p >= 20 ? p.toFixed(3) : p >= 0.1 ? p.toFixed(isFx(s) ? 5 : 4) : p.toPrecision(4));
  const usd = (v) => (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (c) => (c === undefined ? '' : `<em class="${c >= 0 ? 'up' : 'dn'}">${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(2)}%</em>`);
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return r.json(); };

  // ---------- demo account, MetaTrader style: lots, margin, stop loss, take profit, pending orders ----------
  const SIZE = { 'XAU/USD': 100, 'XAG/USD': 5000, GRAM: 10000, NOT: 10000000, DOGS: 100000000, BTC: 1, ETH: 10, BNB: 10, SOL: 100, XRP: 10000, DOGE: 100000, TRX: 100000 };
  const size = (s) => SIZE[s] || 100000;
  const fresh = () => ({ balance: 0, claimed: false, open: [], pending: [], done: [] });
  const load = () => { try { const a = JSON.parse(localStorage.getItem('airdrop-mt')); if (a && Array.isArray(a.open) && Array.isArray(a.pending)) return a; } catch { /* first visit */ } return fresh(); };
  let acc = load();
  const keep = () => { try { localStorage.setItem('airdrop-mt', JSON.stringify(acc)); } catch { /* private mode */ } };
  // Value in dollars of one unit of price movement per unit held: pairs quoted in another currency are converted back.
  const toUsd = (s) => (s.startsWith('USD/') ? 1 / (price[s] || 1) : 1);
  const closing = (p) => (p.side > 0 ? bid(p.s) : ask(p.s));
  const pnl = (p) => { const c = closing(p); return c ? p.side * (c - p.entry) * p.vol * size(p.s) * toUsd(p.s) : 0; };
  const margin = (p) => (p.vol * size(p.s) * (p.s.startsWith('USD/') ? 1 : p.entry)) / p.lev;
  const stats = () => { const profit = acc.open.reduce((a, p) => a + pnl(p), 0), used = acc.open.reduce((a, p) => a + margin(p), 0), equity = acc.balance + profit; return { profit, used, equity, free: equity - used, level: used ? (equity / used) * 100 : 0 }; };
  const lots = (v) => (+v).toFixed(2);
  function closePos(id, why = '') {
    const i = acc.open.findIndex((p) => p.id === id), p = acc.open[i]; if (!p || !closing(p)) return false;
    const gain = pnl(p); acc.balance = Math.max(0, acc.balance + gain); acc.open.splice(i, 1);
    acc.done.unshift({ s: p.s, side: p.side, vol: p.vol, gain, entry: p.entry, exit: closing(p), why }); acc.done.length = Math.min(acc.done.length, 40); keep(); return true;
  }
  const badStops = (side, at, sl, tp) => (sl && (at - sl) * side <= 0 ? 'Stop loss is on the wrong side of the price.' : tp && (tp - at) * side <= 0 ? 'Take profit is on the wrong side of the price.' : '');
  function openPos(o) {
    const at = o.side > 0 ? ask(o.s) : bid(o.s), p = { id: Date.now() + Math.random(), s: o.s, side: o.side, vol: o.vol, lev: o.lev, entry: at, sl: o.sl || 0, tp: o.tp || 0 };
    if (margin(p) > stats().free + 1e-9) return 'Not enough free margin. Lower the volume or raise the leverage.';
    acc.open.unshift(p); keep(); return '';
  }
  // Pending orders, stop loss, take profit and stop out are checked on every price update while this screen is open.
  function rules() {
    let changed = false;
    for (const o of [...acc.pending]) {
      if (!live(o.s)) continue; const now = o.side > 0 ? ask(o.s) : bid(o.s);
      if (o.below ? now <= o.price : now >= o.price) { acc.pending.splice(acc.pending.indexOf(o), 1); const err = openPos(o); keep(); changed = true; X.toast(err || `Pending order filled: ${o.s}`); }
    }
    for (const p of [...acc.open]) {
      if (!live(p.s)) continue; const c = closing(p);
      const why = p.sl && (c - p.sl) * p.side <= 0 ? 'stop loss' : p.tp && (c - p.tp) * p.side >= 0 ? 'take profit' : '';
      if (why && closePos(p.id, why)) { changed = true; X.toast(`${p.s} closed by ${why}`); }
    }
    const st = stats();
    if (st.used && st.level < 50 && acc.open.every((p) => live(p.s))) { const worst = [...acc.open].sort((a, b) => pnl(a) - pnl(b))[0]; if (closePos(worst.id, 'stop out')) { changed = true; X.toast(`Stop out: ${worst.s} closed`); } }
    return changed;
  }

  // ---------- feeds ----------
  let symbol = 'GRAM', frame = '1m', tabName = 'crypto', list = 'trade', candles = [], candleKey = '', ws = null, last = 0, timers = [], running = false, vol = 0.1, lev = 100, showMa = true;
  async function tickers() {
    try { const q = encodeURIComponent(JSON.stringify(CRYPTO.map(([s]) => s + 'USDT'))); for (const t of await get(`${REST}/ticker/24hr?symbols=${q}`)) { const s = t.symbol.slice(0, -4); change[s] = +t.priceChangePercent; quote(s, +t.bidPrice, +t.askPrice); } paint(); } catch { /* shown as unavailable */ }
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
    try { const k = await get(`${REST}/klines?symbol=${symbol}USDT&interval=${frame}&limit=500`); if (candleKey === key) { candles = k.map((c) => ({ t: c[0], o: +c[1], h: +c[2], l: +c[3], c: +c[4] })); draw(true); } } catch { /* retried by the poll below */ }
  }
  function candle(c) {
    const end = candles.at(-1); if (!end || c.t < end.t) return;
    if (end.t === c.t) candles[candles.length - 1] = c; else candles.push(c);
    draw(false);
  }
  let dirty = false;
  const soon = () => { if (!dirty) { dirty = true; setTimeout(() => { dirty = false; paint(); }, 250); } };
  function socket() {
    ws?.close(); if (!running) return;
    const streams = CRYPTO.flatMap(([s]) => [`${s.toLowerCase()}usdt@miniTicker`, `${s.toLowerCase()}usdt@bookTicker`]); if (!isFx(symbol)) streams.push(`${symbol.toLowerCase()}usdt@kline_${frame}`);
    const mine = new WebSocket(WS + streams.join('/')); ws = mine;
    mine.onmessage = (e) => {
      const m = JSON.parse(e.data), d = m.data; if (!d) return; last = Date.now();
      if (m.stream.endsWith('@bookTicker')) quote(d.s.slice(0, -4), +d.b, +d.a);
      else if (d.e === '24hrMiniTicker') change[d.s.slice(0, -4)] = (d.c / d.o - 1) * 100;
      else if (d.e === 'kline' && candleKey === d.s.slice(0, -4) + d.k.i) candle({ t: d.k.t, o: +d.k.o, h: +d.k.h, l: +d.k.l, c: +d.k.c });
      soon();
    };
    mine.onclose = () => { if (running && ws === mine) setTimeout(() => ws === mine && socket(), 3000); };
  }
  // Some networks block or silently stall the stream, so ask again every 2 seconds whenever it has gone quiet.
  async function poll() {
    if (Date.now() - last < 4000) return;
    await tickers();
    if (isFx(symbol) || !view.querySelector('#mk-chart')) return;
    if (!candles.length) return history();
    try { const key = candleKey; const k = await get(`${REST}/klines?symbol=${symbol}USDT&interval=${frame}&limit=2`); if (key === candleKey) for (const c of k) candle({ t: c[0], o: +c[1], h: +c[2], l: +c[3], c: +c[4] }); } catch { /* next round */ }
  }
  function start() {
    if (running) return; running = true;
    tickers(); forex(); metals(); socket(); history();
    timers = [setInterval(forex, 60000), setInterval(metals, 30000), setInterval(poll, 2000)];
  }
  function stop() { running = false; timers.forEach(clearInterval); ws?.close(); ws = null; unchart(); }

  // ---------- chart ----------
  let chart = null, series = null, ma = null, lines = [], lineKey = '';
  const local = (t) => t / 1000 - new Date(t).getTimezoneOffset() * 60;
  const bar = (k) => ({ time: local(k.t), open: k.o, high: k.h, low: k.l, close: k.c });
  const avg = (i) => ({ time: local(candles[i].t), value: candles.slice(i - 19, i + 1).reduce((a, k) => a + k.c, 0) / 20 });
  const digits = (p) => (p >= 1000 ? 2 : p >= 20 ? 3 : p >= 0.1 ? 4 : Math.min(10, 3 - Math.floor(Math.log10(p))));
  function unchart() { chart?.remove(); chart = series = ma = null; lines = []; lineKey = ''; }
  function makeChart() {
    unchart(); const el = view.querySelector('#mk-chart'), L = window.LightweightCharts; if (!el || !L) return;
    chart = L.createChart(el, { autoSize: true, layout: { background: { color: '#060a24' }, textColor: '#9fb0e8', attributionLogo: false }, grid: { vertLines: { color: 'rgba(143,170,255,.1)' }, horzLines: { color: 'rgba(143,170,255,.1)' } },
      crosshair: { mode: 0 }, rightPriceScale: { borderColor: '#26306b' }, timeScale: { borderColor: '#26306b', timeVisible: true, secondsVisible: false, rightOffset: 4, barSpacing: 7 }, handleScroll: { vertTouchDrag: false } });
    series = chart.addSeries(L.CandlestickSeries, { upColor: '#22d99a', downColor: '#ff4d6d', wickUpColor: '#22d99a', wickDownColor: '#ff4d6d', borderVisible: false });
    ma = chart.addSeries(L.LineSeries, { color: '#ffd66b', lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, visible: showMa });
    draw(true);
  }
  function draw(all) {
    if (!series || candleKey !== symbol + frame || !candles.length) return;
    const n = candles.length - 1;
    if (all) {
      const d = digits(candles[n].c); for (const sr of [series, ma]) sr.applyOptions({ priceFormat: { type: 'price', precision: d, minMove: 10 ** -d } });
      series.setData(candles.map(bar)); ma.setData(candles.map((_, i) => i).filter((i) => i >= 19).map(avg)); marks();
    } else { series.update(bar(candles[n])); if (n >= 19) ma.update(avg(n)); }
  }
  // Open positions, stops and pending orders drawn across the chart.
  function marks() {
    if (!series) return;
    const want = [];
    for (const p of acc.open.filter((q) => q.s === symbol)) { want.push([p.entry, p.side > 0 ? '#3d7bff' : '#ff4d6d', `${p.side > 0 ? 'BUY' : 'SELL'} ${lots(p.vol)}`]); if (p.sl) want.push([p.sl, '#ff9a3d', 'SL']); if (p.tp) want.push([p.tp, '#22d99a', 'TP']); }
    for (const o of acc.pending.filter((q) => q.s === symbol)) want.push([o.price, '#b69cff', `PENDING ${o.side > 0 ? 'BUY' : 'SELL'}`]);
    const key = JSON.stringify(want); if (key === lineKey) return; lineKey = key;
    lines.forEach((l) => series.removePriceLine(l)); lines = want.map(([price_, color, title]) => series.createPriceLine({ price: price_, color, title, lineWidth: 1, lineStyle: 2, axisLabelVisible: true }));
  }

  function canvasOf(c, h) { const w = c.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!w) return null; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h }; }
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
    if (rules()) account();
    const st = stats(), put = (id, v) => { const n = view.querySelector(id); if (n) n.textContent = v; };
    put('#mk-eq', usd(st.equity)); put('#mk-bal', usd(acc.balance)); put('#mk-margin', usd(st.used)); put('#mk-free', usd(st.free)); put('#mk-level', st.used ? st.level.toFixed(0) + '%' : '—');
    const o = view.querySelector('#mk-pnl'); if (o) { o.textContent = usd(st.profit); o.className = st.profit >= 0 ? 'up' : 'dn'; }
    view.querySelectorAll('[data-pnl]').forEach((n) => { const p = acc.open.find((q) => q.id === +n.dataset.pnl); if (p) { const v = pnl(p); n.textContent = usd(v); n.className = v >= 0 ? 'up' : 'dn'; } });
    view.querySelectorAll('[data-now]').forEach((n) => { const p = acc.open.find((q) => q.id === +n.dataset.now); if (p) n.textContent = fmt(p.s, closing(p)); });
    const b = bid(symbol), a = ask(symbol);
    put('#mk-bid', fmt(symbol, b)); put('#mk-ask', fmt(symbol, a)); put('#mk-spread', b ? 'Spread ' + fmt(symbol, a - b || 0).replace(/^—$/, '0') : 'Waiting for price…');
    view.querySelectorAll('[data-q]').forEach((n) => { const q = n.dataset.q; n.innerHTML = `<s>${fmt(q, bid(q))}</s><s>${fmt(q, ask(q))}</s>`; });
    marks();
  }

  // ---------- screens ----------
  const row = ([s, name]) => `<button type="button" class="mk-row ${s === symbol ? 'on' : ''}" data-sym="${s}"><span><b>${s}</b><small>${name}</small></span><span class="mk-q" data-q="${s}"><s>—</s><s>—</s></span></button>`;
  function account() {
    const el = view.querySelector('#mk-acc'); if (!el) return;
    const canClaim = !acc.claimed || (!acc.open.length && acc.balance < 100);
    el.innerHTML = `<div class="mk-stats">${[['Balance', 'bal'], ['Equity', 'eq'], ['Profit', 'pnl'], ['Margin', 'margin'], ['Free margin', 'free'], ['Margin level', 'level']].map(([n, id]) => `<div><small>${n}</small><b id="mk-${id}">—</b></div>`).join('')}</div>
      ${canClaim ? '<button type="button" class="btn gold mk-claim" data-mk-claim>🎁 Claim $10,000 demo</button>' : ''}<p class="small mut">Practice money only. It cannot be withdrawn and has no cash value.</p>`;
    const box = view.querySelector('#mk-pos'); if (!box) return;
    view.querySelectorAll('[data-list]').forEach((n) => n.classList.toggle('on', n.dataset.list === list));
    const side = (p) => `<b class="${p.side > 0 ? 'buy' : 'dn'}">${p.side > 0 ? 'buy' : 'sell'} ${lots(p.vol)}</b>`;
    box.innerHTML = list === 'history'
      ? (acc.done.length ? acc.done.map((p) => `<div class="mk-pos"><span>${p.s} ${side(p)}<small>${fmt(p.s, p.entry)} → ${fmt(p.s, p.exit)}${p.why ? ' · ' + p.why : ''}</small></span><b class="${p.gain >= 0 ? 'up' : 'dn'}">${usd(p.gain)}</b></div>`).join('') : '<p class="mut small">No closed trades yet.</p>')
      : (acc.open.length ? `<button type="button" class="btn mk-all" data-close-all>Close all (${acc.open.length})</button>` : '')
        + acc.open.map((p) => `<div class="mk-pos"><span>${p.s} ${side(p)}<small>${fmt(p.s, p.entry)} → <i data-now="${p.id}">—</i>${p.sl ? ' · SL ' + fmt(p.s, p.sl) : ''}${p.tp ? ' · TP ' + fmt(p.s, p.tp) : ''}</small></span><b data-pnl="${p.id}">$0.00</b><button type="button" class="btn" data-close="${p.id}" aria-label="Close ${p.s}">✕</button></div>`).join('')
        + acc.pending.map((o) => `<div class="mk-pos"><span>${o.s} ${side(o)}<small>pending at ${fmt(o.s, o.price)}</small></span><button type="button" class="btn" data-cancel="${o.id}" aria-label="Cancel order">✕</button></div>`).join('')
        || '<p class="mut small">No open trades.</p>';
  }
  function detail() {
    const el = view.querySelector('#mk-detail'); if (!el) return;
    const [, name, tv] = [...CRYPTO, ...FOREX].find(([s]) => s === symbol);
    unchart();
    el.innerHTML = `<div class="mk-title"><div><b>${symbol}${isFx(symbol) ? '' : '/USDT'}</b><small>${name}</small></div><div><b data-px="${symbol}">${fmt(symbol)}</b><i data-ch="${symbol}">${pct(change[symbol])}</i></div></div>`
      + (isFx(symbol) ? ''
        : `<div class="mk-frames">${[['1m', 'M1'], ['5m', 'M5'], ['15m', 'M15'], ['30m', 'M30'], ['1h', 'H1'], ['4h', 'H4'], ['1d', 'D1']].map(([f, n]) => `<button type="button" class="${f === frame ? 'on' : ''}" data-frame="${f}">${n}</button>`).join('')}<button type="button" class="${showMa ? 'on' : ''}" data-ma>MA</button></div>`)
      + `<div class="mk-one"><button type="button" class="mk-sell" data-side="-1"><small>SELL</small><b id="mk-bid">—</b></button><label>Lots<span><button type="button" data-step="-1" aria-label="Less volume">−</button><input id="mk-vol" type="number" inputmode="decimal" step="0.01" min="0.01" value="${lots(vol)}"><button type="button" data-step="1" aria-label="More volume">+</button></span></label><button type="button" class="mk-buy" data-side="1"><small>BUY</small><b id="mk-ask">—</b></button></div><p class="small mut mk-spread" id="mk-spread"></p>`
      + (isFx(symbol) ? `<iframe title="${symbol} live chart" loading="lazy" referrerpolicy="origin" src="https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tv)}&interval=1&theme=dark&style=1&hidesidetoolbar=1&saveimage=0&withdateranges=0"></iframe><p class="small mut">Chart by TradingView. The demo trade price updates about once a minute and can differ from the chart. Forex closes at weekends and holidays.</p>`
        : `<div id="mk-chart" aria-label="${symbol} candlestick chart"></div><p class="small mut">Live data from Binance. Charts by <a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView</a> Lightweight Charts.</p>`)
      + `<details class="mk-adv"><summary>Stop loss, take profit, pending order</summary><div class="mk-order"><label>Stop loss<input id="mk-sl" type="number" inputmode="decimal" step="any" placeholder="price"></label><label>Take profit<input id="mk-tp" type="number" inputmode="decimal" step="any" placeholder="price"></label><label>Pending price<input id="mk-at" type="number" inputmode="decimal" step="any" placeholder="empty = now"></label><label>Leverage<select id="mk-lev">${[1, 10, 50, 100, 500].map((v) => `<option value="${v}" ${v === lev ? 'selected' : ''}>1:${v}</option>`).join('')}</select></label></div></details>`;
    if (!isFx(symbol)) makeChart();
    paint();
  }
  VIEWS.markets = () => {
    if (X.query?.s && [...CRYPTO, ...FOREX].some(([s]) => s === X.query.s)) { symbol = X.query.s; tabName = isFx(symbol) ? 'forex' : 'crypto'; }
    return `<div id="mk" data-mk>${X.head('Live Markets', '<span class="pill wait">DEMO TRADING</span>')}<section class="card" id="mk-detail"></section>
      <section class="card"><div class="tabs mk-tabs"><button type="button" class="btn on" data-list="trade">Trade</button><button type="button" class="btn" data-list="history">History</button></div><div id="mk-acc"></div><div id="mk-pos"></div></section>
      <div class="tabs mk-tabs"><button type="button" class="btn ${tabName === 'crypto' ? 'on' : ''}" data-tab="crypto">Crypto</button><button type="button" class="btn ${tabName === 'forex' ? 'on' : ''}" data-tab="forex">Forex &amp; metals</button></div>
      <div class="mk-cols"><span>Symbol</span><span>Bid</span><span>Ask</span></div><div class="mk-list">${(tabName === 'crypto' ? CRYPTO : FOREX).map(row).join('')}</div></div>`;
  };
  const home = VIEWS.home;
  VIEWS.home = () => {
    const strip = `<div class="mk-home" data-mk><div class="sh"><div><span class="eb">LIVE PRICES</span><h2>GRAM · NOT · DOGS</h2></div><a class="btn" href="#markets">Trade demo →</a></div><div class="mk-three">${CRYPTO.slice(0, 3).map(([s, n]) => `<a class="card mk-mini" href="#markets?s=${s}"><div><img src="img/${s.toLowerCase()}.png" alt=""><b>${s}</b><i data-ch="${s}">${pct(change[s])}</i></div><span data-px="${s}">${price[s] ? '$' + fmt(s) : '—'}</span><canvas data-spark="${s}"></canvas></a>`).join('')}</div></div>`;
    const page = home(), at = page.indexOf('<div class="sh rv">');
    return at < 0 ? page + strip : page.slice(0, at) + strip + page.slice(at);
  };

  const num = (id) => +view.querySelector(id)?.value || 0;
  function order(side) {
    vol = Math.round(num('#mk-vol') * 100) / 100; lev = num('#mk-lev') || 100;
    if (!acc.claimed) return X.toast('Claim your demo dollars first.');
    if (!live(symbol)) return X.toast('Live price is not available yet.');
    if (!(vol >= 0.01)) return X.toast('Volume must be at least 0.01 lot.');
    const now = side > 0 ? ask(symbol) : bid(symbol), at = num('#mk-at'), o = { id: Date.now(), s: symbol, side, vol, lev, sl: num('#mk-sl'), tp: num('#mk-tp') };
    const err = badStops(side, at || now, o.sl, o.tp); if (err) return X.toast(err);
    if (at) { acc.pending.unshift({ ...o, price: at, below: at < now }); keep(); view.querySelector('#mk-at').value = ''; X.toast(`Pending ${side > 0 ? 'buy' : 'sell'} placed at ${fmt(symbol, at)}`); }
    else { const e = openPos(o); if (e) return X.toast(e); X.toast(`${side > 0 ? 'Bought' : 'Sold'} ${lots(vol)} ${symbol} at ${fmt(symbol, now)}`); }
    list = 'trade'; account(); paint();
  }
  view.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sym],[data-tab],[data-list],[data-frame],[data-ma],[data-step],[data-side],[data-close],[data-close-all],[data-cancel],[data-mk-claim]'); if (!b || !view.querySelector('#mk')) return;
    const d = b.dataset;
    if (d.sym) { symbol = d.sym; candles = []; view.querySelectorAll('.mk-row').forEach((n) => n.classList.toggle('on', n === b)); detail(); socket(); history(); view.querySelector('#mk-detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (d.tab) { tabName = d.tab; view.querySelectorAll('[data-tab]').forEach((n) => n.classList.toggle('on', n === b)); view.querySelector('.mk-list').innerHTML = (tabName === 'crypto' ? CRYPTO : FOREX).map(row).join(''); view.querySelector('.mk-row').click(); }
    else if (d.list) { list = d.list; account(); paint(); }
    else if (d.frame) { frame = d.frame; candles = []; detail(); socket(); history(); }
    else if (d.ma !== undefined) { showMa = !showMa; b.classList.toggle('on', showMa); ma?.applyOptions({ visible: showMa }); }
    else if (d.step) { const el = view.querySelector('#mk-vol'), v = +el.value || 0, step = (d.step > 0 ? v >= 1 : v > 1) ? 0.1 : 0.01; vol = Math.max(0.01, Math.round((v + d.step * step) * 100) / 100); el.value = lots(vol); }
    else if (d.side) order(+d.side);
    else if (d.close) { if (!closePos(+d.close)) X.toast('Live price is not available yet.'); account(); paint(); }
    else if (d.closeAll !== undefined) { for (const p of [...acc.open]) closePos(p.id); account(); paint(); }
    else if (d.cancel) { acc.pending = acc.pending.filter((o) => o.id !== +d.cancel); keep(); account(); paint(); }
    else { acc = { ...fresh(), balance: 10000, claimed: true, done: acc.done }; keep(); account(); paint(); X.toast('$10,000 demo dollars added.'); }
  });
  let mounted = null;
  new MutationObserver(() => {
    const root = view.querySelector('[data-mk]');
    if (root === mounted) return;
    mounted = root; if (!root) return stop();
    const again = running;
    if (root.id === 'mk') { candles = []; account(); detail(); } else unchart();
    if (again) { socket(); history(); } else start();
    if (root.classList.contains('mk-home')) for (const [s] of CRYPTO.slice(0, 3)) get(`${REST}/klines?symbol=${s}USDT&interval=15m&limit=96`).then((k) => { sparks[s] = k.map((c) => +c[4]); paint(); }).catch(() => {});
    paint();
  }).observe(view, { childList: true });
});
