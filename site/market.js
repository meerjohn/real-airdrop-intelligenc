// Live markets and a demo trading account. Prices are live; the dollars are practice money with no cash value.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS } = X, view = document.getElementById('view');
  const REST = 'https://data-api.binance.vision/api/v3', WS = 'wss://data-stream.binance.vision/stream?streams=';
  const CRYPTO = [['GRAM', 'Gram'], ['NOT', 'Notcoin'], ['DOGS', 'Dogs'], ['BTC', 'Bitcoin'], ['ETH', 'Ethereum'], ['BNB', 'BNB'], ['SOL', 'Solana'], ['XRP', 'XRP'], ['DOGE', 'Dogecoin'], ['TRX', 'TRON']];
  const FOREX = [['EUR/USD', 'Euro', 'FX:EURUSD'], ['GBP/USD', 'Pound', 'FX:GBPUSD'], ['USD/JPY', 'Yen', 'FX:USDJPY'], ['USD/CHF', 'Swiss franc', 'FX:USDCHF'], ['AUD/USD', 'Australian dollar', 'FX:AUDUSD'], ['USD/CAD', 'Canadian dollar', 'FX:USDCAD'], ['NZD/USD', 'New Zealand dollar', 'FX:NZDUSD'], ['XAU/USD', 'Gold', 'OANDA:XAUUSD'], ['XAG/USD', 'Silver', 'OANDA:XAGUSD']];
  const isFx = (s) => s.includes('/');
  // Pairs with a real exchange feed (live bid, ask and candles). The rest of forex has a price only.
  const BN = { 'EUR/USD': 'EURUSDT', 'XAU/USD': 'PAXGUSDT' };
  const bsym = (s) => BN[s] || (isFx(s) ? '' : s + 'USDT');
  const name_ = (pair) => Object.keys(BN).find((k) => BN[k] === pair) || pair.slice(0, -4);
  const price = {}, change = {}, seen = {}, book = {};
  const set = (s, p, c) => { if (!(p > 0)) return; price[s] = p; seen[s] = Date.now(); if (c !== undefined) change[s] = c; };
  // Crypto has a real bid and ask. The free forex and metal feeds give one price, so the demo adds a small spread.
  const SPREAD = (s) => (s === 'XAU/USD' ? price[s] * 0.00012 : s === 'XAG/USD' ? price[s] * 0.0006 : price[s] * 0.00008);
  const quote = (s, b, a) => { if (b > 0 && a >= b) { book[s] = { bid: b, ask: a, at: Date.now() }; set(s, (a + b) / 2); } };
  const bid = (s) => (bsym(s) ? book[s]?.bid : price[s] && price[s] - SPREAD(s) / 2);
  const ask = (s) => (bsym(s) ? book[s]?.ask : price[s] && price[s] + SPREAD(s) / 2);
  const live = (s) => bid(s) > 0 && Date.now() - (bsym(s) ? book[s].at : seen[s]) < (isFx(s) ? 200000 : 30000);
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
  let symbol = 'GRAM', frame = 'M1', tabName = 'crypto', list = 'trade', base = [], candles = [], candleKey = '', ws = null, last = 0, timers = [], running = false, vol = 0.1, lev = 100;
  // [name, minutes, exchange interval it is built from]
  const FRAMES = [['M1', 1, '1m'], ['M2', 2, '1m'], ['M3', 3, '3m'], ['M4', 4, '1m'], ['M5', 5, '5m'], ['M6', 6, '3m'], ['M10', 10, '5m'], ['M12', 12, '3m'], ['M15', 15, '15m'], ['M20', 20, '5m'], ['M30', 30, '30m'],
    ['H1', 60, '1h'], ['H2', 120, '2h'], ['H3', 180, '1h'], ['H4', 240, '4h'], ['H6', 360, '6h'], ['H8', 480, '8h'], ['H12', 720, '12h'], ['D1', 1440, '1d'], ['W1', 10080, '1w'], ['MN', 43200, '1M']];
  const tf = () => FRAMES.find((f) => f[0] === frame);
  const BASE_MIN = { '1m': 1, '3m': 3, '5m': 5, '15m': 15, '30m': 30, '1h': 60, '2h': 120, '4h': 240, '6h': 360, '8h': 480, '12h': 720, '1d': 1440, '1w': 10080, '1M': 43200 };
  function build(list_) {
    const [, mins, from] = tf(); if (mins === BASE_MIN[from]) return list_;
    const out = [], size_ = mins * 60000;
    for (const k of list_) { const t = Math.floor(k.t / size_) * size_, end = out.at(-1); if (end && end.t === t) { end.h = Math.max(end.h, k.h); end.l = Math.min(end.l, k.l); end.c = k.c; end.v += k.v; } else out.push({ ...k, t }); }
    return out;
  }
  const kline = (c) => ({ t: c[0], o: +c[1], h: +c[2], l: +c[3], c: +c[4], v: +c[5] });
  async function tickers() {
    try { const q = encodeURIComponent(JSON.stringify([...CRYPTO.map(([s]) => s + 'USDT'), ...Object.values(BN)])); for (const t of await get(`${REST}/ticker/24hr?symbols=${q}`)) { const s = name_(t.symbol); change[s] = +t.priceChangePercent; quote(s, +t.bidPrice, +t.askPrice); } paint(); } catch { /* shown as unavailable */ }
  }
  async function forex() {
    try { const d = await get('https://api.fxratesapi.com/latest?base=USD&currencies=EUR,GBP,JPY,CHF,AUD,CAD,NZD'); for (const [s] of FOREX.slice(0, 7).filter(([x]) => !BN[x])) { const [a, b] = s.split('/'), rate = d.rates[a === 'USD' ? b : a]; if (rate) set(s, a === 'USD' ? rate : 1 / rate); } paint(); } catch { /* shown as unavailable */ }
  }
  async function metals() {
    for (const [s] of FOREX.slice(7).filter(([x]) => !BN[x])) try { set(s, +(await get('https://api.gold-api.com/price/' + s.slice(0, 3))).price); } catch { /* shown as unavailable */ }
    paint();
  }
  async function history() {
    const pair = bsym(symbol); if (!pair || !over) return;
    const key = symbol + frame; candleKey = key;
    try { const k = await get(`${REST}/klines?symbol=${pair}&interval=${tf()[2]}&limit=1000`); if (candleKey === key && symbol + frame === key) { base = k.map(kline); candles = build(base); draw(true); } } catch { const n = over?.querySelector('.mtx-note'); if (n) n.textContent = 'Chart data could not be loaded. Trying again…'; }
  }
  function candle(c) {
    const end = base.at(-1); if (!end || c.t < end.t) return;
    if (end.t === c.t) base[base.length - 1] = c; else base.push(c);
    const before = candles.length; candles = build(base); draw(candles.length - before > 1);
  }
  let dirty = false;
  const soon = () => { if (!dirty) { dirty = true; setTimeout(() => { dirty = false; paint(); }, 250); } };
  function socket() {
    ws?.close(); if (!running) return;
    const streams = [...CRYPTO.map(([s]) => s + 'USDT'), ...Object.values(BN)].flatMap((x) => [`${x.toLowerCase()}@miniTicker`, `${x.toLowerCase()}@bookTicker`]); if (over && bsym(symbol)) streams.push(`${bsym(symbol).toLowerCase()}@kline_${tf()[2]}`);
    const mine = new WebSocket(WS + streams.join('/')); ws = mine;
    mine.onmessage = (e) => {
      const m = JSON.parse(e.data), d = m.data; if (!d) return; last = Date.now();
      if (m.stream.endsWith('@bookTicker')) quote(name_(d.s), +d.b, +d.a);
      else if (d.e === '24hrMiniTicker') change[name_(d.s)] = (d.c / d.o - 1) * 100;
      else if (d.e === 'kline' && candleKey === symbol + frame && d.s === bsym(symbol) && d.k.i === tf()[2]) candle({ t: d.k.t, o: +d.k.o, h: +d.k.h, l: +d.k.l, c: +d.k.c, v: +d.k.v });
      soon();
    };
    mine.onclose = () => { if (running && ws === mine) setTimeout(() => ws === mine && socket(), 3000); };
  }
  // Some networks block or silently stall the stream, so ask again every 2 seconds whenever it has gone quiet.
  async function poll() {
    if (Date.now() - last < 4000) return;
    await tickers();
    if (!over || !bsym(symbol)) return;
    if (candleKey !== symbol + frame || !base.length) return history();
    try { const key = candleKey; const k = await get(`${REST}/klines?symbol=${bsym(symbol)}&interval=${tf()[2]}&limit=2`); if (key === candleKey) for (const c of k) candle(kline(c)); } catch { /* next round */ }
  }
  function start() {
    if (running) return; running = true;
    tickers(); forex(); metals(); socket();
    timers = [setInterval(forex, 150000), setInterval(metals, 30000), setInterval(poll, 2000)];
  }
  function stop() { running = false; timers.forEach(clearInterval); ws?.close(); ws = null; shut(); }

  // ---------- full screen chart ----------
  let over = null, chart = null, series = null, studies = [], lines = [], lineKey = '', shapes = [], tool = '', first = null, outside = false;
  const local = (t) => t / 1000 - new Date(t).getTimezoneOffset() * 60;
  const bar = (k) => ({ time: local(k.t), open: k.o, high: k.h, low: k.l, close: k.c });
  const digits = (p) => (p >= 1000 ? 2 : p >= 20 ? 3 : p >= 0.1 ? 4 : Math.min(10, 3 - Math.floor(Math.log10(p))));
  const stored = (key, other) => { try { return JSON.parse(localStorage.getItem(key)) || other; } catch { return other; } };
  const store_ = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* full */ } };
  let picked = new Set(stored('airdrop-ind', ['MA']));

  // Indicators: each returns one value (or nothing) per candle.
  const sma = (a, n) => a.map((_, i) => (i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n));
  const ema = (a, n) => { let e = null; return a.map((v, i) => { e = e === null ? v : e + (v - e) * (2 / (n + 1)); return i < n - 1 ? null : e; }); };
  const bands = (a, k) => { const m = sma(a, 20); return m.map((v, i) => (v === null ? null : v + k * Math.sqrt(a.slice(i - 19, i + 1).reduce((x, y) => x + (y - v) ** 2, 0) / 20))); };
  const rsi = (a) => { let up = 0, dn = 0; return a.map((v, i) => { if (!i) return null; const d = v - a[i - 1], n = Math.min(i, 14); up += (Math.max(d, 0) - up) / n; dn += (Math.max(-d, 0) - dn) / n; return i < 14 ? null : 100 - 100 / (1 + up / (dn || 1e-12)); }); };
  const macd = (a) => { const f = ema(a, 12), s_ = ema(a, 26), m = a.map((_, i) => (s_[i] === null ? null : f[i] - s_[i])), sig = ema(m.map((v) => v ?? 0), 9).map((v, i) => (i < 33 ? null : v)); return [m, sig, m.map((v, i) => (sig[i] === null ? null : v - sig[i]))]; };
  const INDICATORS = [['MA', 'Moving average (20)'], ['EMA', 'EMA 9 and 50'], ['BOLL', 'Bollinger bands'], ['VOL', 'Volume'], ['RSI', 'RSI (14)'], ['MACD', 'MACD']];
  function study() {
    const L = window.LightweightCharts; if (!chart || !candles.length) return;
    studies.forEach((x) => chart.removeSeries(x)); studies = [];
    const close = candles.map((k) => k.c), d = digits(close.at(-1));
    const put = (values, color, pane = 0, type = L.LineSeries, opts = {}) => {
      const sr = chart.addSeries(type, { color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: { type: 'price', precision: pane ? (opts.p ?? d) : d, minMove: 10 ** -(pane ? (opts.p ?? d) : d) }, ...opts }, pane);
      sr.setData(values.map((v, i) => (v === null ? null : { time: local(candles[i].t), value: v, ...(opts.colors ? { color: opts.colors(v, i) } : {}) })).filter(Boolean)); studies.push(sr); return sr;
    };
    let pane = 1;
    if (picked.has('MA')) put(sma(close, 20), '#ffd66b');
    if (picked.has('EMA')) { put(ema(close, 9), '#38e1ff'); put(ema(close, 50), '#ff7ac8'); }
    if (picked.has('BOLL')) { put(bands(close, 2), '#a98bff'); put(bands(close, -2), '#a98bff'); put(sma(close, 20), 'rgba(169,139,255,.5)'); }
    if (picked.has('VOL')) put(candles.map((k) => k.v), '#5b7cff', pane++, L.HistogramSeries, { p: 2, colors: (v, i) => (candles[i].c >= candles[i].o ? 'rgba(34,217,154,.7)' : 'rgba(255,77,109,.7)') });
    if (picked.has('RSI')) { const sr = put(rsi(close), '#ffd66b', pane++, L.LineSeries, { p: 1 }); for (const level of [70, 30]) sr.createPriceLine({ price: level, color: '#5a66a8', lineStyle: 2, lineWidth: 1, axisLabelVisible: false }); }
    if (picked.has('MACD')) { const [m, sig, hist] = macd(close), p = d + 1; put(hist, '#5b7cff', pane, L.HistogramSeries, { p, colors: (v) => (v >= 0 ? 'rgba(34,217,154,.6)' : 'rgba(255,77,109,.6)') }); put(m, '#38e1ff', pane, L.LineSeries, { p }); put(sig, '#ff9a3d', pane, L.LineSeries, { p }); pane++; }
    chart.panes().forEach((x, i) => x.setStretchFactor(i ? 1 : 3));
  }

  // Lines the trader draws, remembered for each symbol.
  const key_ = () => 'airdrop-draw-' + symbol;
  let trend = [], flat = [];
  function drawings() {
    const L = window.LightweightCharts; if (!series || !candles.length) return;
    trend.forEach((x) => chart.removeSeries(x)); trend = []; flat.forEach((x) => series.removePriceLine(x)); flat = [];
    const at = (t) => { let best = candles[0]; for (const k of candles) if (Math.abs(k.t - t) < Math.abs(best.t - t)) best = k; return local(best.t); };
    const level = (price_, color, title) => flat.push(series.createPriceLine({ price: price_, color, title, lineWidth: 2, lineStyle: 0, axisLabelVisible: true }));
    for (const x of shapes) {
      if (x.k === 'h') level(x.p, x.color, x.title);
      else if (x.k === 'f') for (const f of [0, 0.236, 0.382, 0.5, 0.618, 1]) level(x.b.p - (x.b.p - x.a.p) * f, 'rgba(255,214,107,.75)', (f * 100).toFixed(1) + '%');
      else { const pts = [x.a, x.b].map((q) => ({ time: at(q.t), value: q.p })).sort((a, b) => a.time - b.time); if (pts[0].time === pts[1].time) continue; const sr = chart.addSeries(L.LineSeries, { color: '#fff', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: () => null }); sr.setData(pts); trend.push(sr); }
    }
  }
  const HINT = { h: 'Tap the price for your line', s: 'Tap the support price', r: 'Tap the resistance price', t: 'Tap the start of the trend line', f: 'Tap the swing start' };
  const note = (text) => { const n = over?.querySelector('.mtx-note'); if (n) n.textContent = text; };
  function tapped(param) {
    if (!tool || !param.point || (param.paneIndex ?? 0) !== 0) return;
    const p = series.coordinateToPrice(param.point.y), i = Math.max(0, Math.min(candles.length - 1, Math.round(chart.timeScale().coordinateToLogical(param.point.x) ?? candles.length - 1)));
    if (p === null) return; const q = { t: candles[i].t, p };
    if (tool === 'h' || tool === 's' || tool === 'r') shapes.push({ k: 'h', p, color: tool === 's' ? '#22d99a' : tool === 'r' ? '#ff4d6d' : '#ffffff', title: tool === 's' ? 'Support' : tool === 'r' ? 'Resistance' : '' });
    else if (!first) { first = q; return note('Now tap the second point'); }
    else shapes.push({ k: tool, a: first, b: q });
    tool = ''; first = null; note(''); store_(key_(), shapes); drawings();
  }

  function unchart() { chart?.remove(); chart = series = null; studies = []; trend = []; flat = []; lines = []; lineKey = ''; }
  function makeChart() {
    unchart(); const el = over?.querySelector('.mtx-chart'), L = window.LightweightCharts; if (!el) return;
    const own = bsym(symbol) && !outside && L;
    over.querySelectorAll('[data-menu="frames"],[data-menu="ind"],[data-menu="draw"]').forEach((b) => (b.hidden = !own));
    if (!own) {
      const tv = bsym(symbol) && !isFx(symbol) ? 'BINANCE:' + bsym(symbol) : [...FOREX].find(([s]) => s === symbol)[2], m = tf()[1], iv = m === 43200 ? 'M' : m === 10080 ? 'W' : m === 1440 ? 'D' : m;
      el.innerHTML = `<iframe title="${symbol} chart by TradingView" referrerpolicy="origin" allow="fullscreen" src="https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tv)}&interval=${iv}&theme=dark&style=1&hidesidetoolbar=0&symboledit=0&saveimage=0&withdateranges=1"></iframe>`;
      return note(bsym(symbol) ? 'TradingView: use its own toolbar for tools and indicators.' : 'This pair uses the TradingView chart; its toolbar has the drawing tools and indicators.');
    }
    el.innerHTML = '';
    chart = L.createChart(el, { autoSize: true, layout: { background: { color: '#060a24' }, textColor: '#9fb0e8', attributionLogo: false, panes: { separatorColor: '#26306b' } }, grid: { vertLines: { color: 'rgba(143,170,255,.1)' }, horzLines: { color: 'rgba(143,170,255,.1)' } },
      crosshair: { mode: 0 }, rightPriceScale: { borderColor: '#26306b' }, timeScale: { borderColor: '#26306b', timeVisible: true, secondsVisible: false, rightOffset: 4, barSpacing: 7 } });
    series = chart.addSeries(L.CandlestickSeries, { upColor: '#22d99a', downColor: '#ff4d6d', wickUpColor: '#22d99a', wickDownColor: '#ff4d6d', borderVisible: false });
    chart.subscribeClick(tapped);
    note(BN[symbol] ? `Prices from Binance ${BN[symbol]}${symbol === 'XAU/USD' ? ' (gold token)' : ''}. Charts by TradingView Lightweight Charts.` : 'Live data from Binance. Charts by TradingView Lightweight Charts.');
    draw(true);
  }
  function draw(all) {
    if (!series || candleKey !== symbol + frame || !candles.length) return;
    const n = candles.length - 1;
    if (all) { const d = digits(candles[n].c); series.applyOptions({ priceFormat: { type: 'price', precision: d, minMove: 10 ** -d } }); series.setData(candles.map(bar)); study(); drawings(); lineKey = ''; marks(); }
    else { series.update(bar(candles[n])); if (Date.now() - studied > 2000) { studied = Date.now(); study(); } }
  }
  let studied = 0;
  // Open positions, stops and pending orders drawn across the chart.
  function marks() {
    if (!series) return;
    const want = [];
    for (const p of acc.open.filter((q) => q.s === symbol)) { want.push([p.entry, p.side > 0 ? '#3d7bff' : '#ff4d6d', `${p.side > 0 ? 'BUY' : 'SELL'} ${lots(p.vol)}`]); if (p.sl) want.push([p.sl, '#ff9a3d', 'SL']); if (p.tp) want.push([p.tp, '#22d99a', 'TP']); }
    for (const o of acc.pending.filter((q) => q.s === symbol)) want.push([o.price, '#b69cff', `PENDING ${o.side > 0 ? 'BUY' : 'SELL'}`]);
    const key = JSON.stringify(want); if (key === lineKey) return; lineKey = key;
    lines.forEach((l) => series.removePriceLine(l)); lines = want.map(([price_, color, title]) => series.createPriceLine({ price: price_, color, title, lineWidth: 1, lineStyle: 2, axisLabelVisible: true }));
  }

  const ticket = () => `<div class="mk-one"><button type="button" class="mk-sell" data-side="-1"><small>SELL</small><b class="mk-bidv">—</b></button><label>Lots<span><button type="button" data-step="-1" aria-label="Less volume">−</button><input class="mk-vol" type="number" inputmode="decimal" step="0.01" min="0.01" value="${lots(vol)}"><button type="button" data-step="1" aria-label="More volume">+</button></span></label><button type="button" class="mk-buy" data-side="1"><small>BUY</small><b class="mk-askv">—</b></button></div>`;
  function menu(kind) {
    const box = over.querySelector('.mtx-menu'); if (!kind || box.dataset.kind === kind) { box.hidden = true; box.dataset.kind = ''; return; }
    box.dataset.kind = kind; box.hidden = false;
    box.innerHTML = kind === 'frames' ? `<div class="mtx-grid">${FRAMES.map(([f]) => `<button type="button" data-frame="${f}" class="${f === frame ? 'on' : ''}">${f}</button>`).join('')}</div>`
      : kind === 'ind' ? `<div class="mtx-list">${INDICATORS.map(([k, n]) => `<button type="button" data-ind="${k}" class="${picked.has(k) ? 'on' : ''}">${picked.has(k) ? '✓ ' : ''}${n}</button>`).join('')}</div>`
        : `<div class="mtx-list">${[['s', '🟢 Support line'], ['r', '🔴 Resistance line'], ['t', '📈 Trend line'], ['h', '➖ Horizontal line'], ['f', '🔱 Fibonacci']].map(([k, n]) => `<button type="button" data-tool="${k}">${n}</button>`).join('')}<button type="button" data-undo>↩ Undo</button><button type="button" data-wipe>🗑 Remove all</button></div>`;
  }
  function open_() {
    if (over) return;
    shapes = stored(key_(), []); outside = false; base = []; candles = []; tool = ''; first = null;
    over = document.createElement('div'); over.className = 'mtx'; over.setAttribute('role', 'dialog'); over.setAttribute('aria-label', symbol + ' chart');
    over.innerHTML = `<header><b translate="no">${symbol}</b><span data-px="${symbol}" translate="no">${fmt(symbol)}</span><i data-ch="${symbol}">${pct(change[symbol])}</i><button type="button" data-shut aria-label="Close chart">✕</button></header>
      <nav><button type="button" data-menu="frames" translate="no">${frame} ▾</button><button type="button" data-menu="ind">ƒ Indicators</button><button type="button" data-menu="draw">✎ Draw</button>${bsym(symbol) ? '<button type="button" data-tv>TradingView</button>' : ''}</nav>
      <div class="mtx-menu" hidden></div><div class="mtx-chart"></div><p class="mtx-note"></p>${ticket()}`;
    over.addEventListener('click', tap); document.body.append(over); document.body.classList.add('charting');
    history_.pushState({ chart: 1 }, '');
    makeChart(); socket(); history(); paint();
  }
  function shut(fromBack) {
    if (!over) return; unchart(); over.remove(); over = null; document.body.classList.remove('charting');
    if (fromBack !== true && history_.state?.chart) history_.back();
    if (running) socket();
  }
  const history_ = window.history; // "history" in this file is the candle loader
  window.addEventListener('popstate', () => shut(true));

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
    [...view.querySelectorAll('[data-px]'), ...(over ? over.querySelectorAll('[data-px]') : [])].forEach((n) => (n.textContent = (isFx(n.dataset.px) ? '' : '$') + fmt(n.dataset.px)));
    [...view.querySelectorAll('[data-ch]'), ...(over ? over.querySelectorAll('[data-ch]') : [])].forEach((n) => (n.innerHTML = pct(change[n.dataset.ch])));
    view.querySelectorAll('[data-spark]').forEach(spark);
    if (!view.querySelector('#mk')) return;
    if (rules()) account();
    const st = stats(), all = (sel) => [...view.querySelectorAll(sel), ...(over ? over.querySelectorAll(sel) : [])];
    const put = (sel, v) => all(sel).forEach((n) => (n.textContent = v));
    put('#mk-eq', usd(st.equity)); put('#mk-bal', usd(acc.balance)); put('#mk-margin', usd(st.used)); put('#mk-free', usd(st.free)); put('#mk-level', st.used ? st.level.toFixed(0) + '%' : '—');
    const o = view.querySelector('#mk-pnl'); if (o) { o.textContent = usd(st.profit); o.className = st.profit >= 0 ? 'up' : 'dn'; }
    view.querySelectorAll('[data-pnl]').forEach((n) => { const p = acc.open.find((q) => q.id === +n.dataset.pnl); if (p) { const v = pnl(p); n.textContent = usd(v); n.className = v >= 0 ? 'up' : 'dn'; } });
    view.querySelectorAll('[data-now]').forEach((n) => { const p = acc.open.find((q) => q.id === +n.dataset.now); if (p) n.textContent = fmt(p.s, closing(p)); });
    const b = bid(symbol), a = ask(symbol);
    put('.mk-bidv', fmt(symbol, b)); put('.mk-askv', fmt(symbol, a)); put('#mk-spread', b ? 'Spread ' + fmt(symbol, a - b || 0).replace(/^—$/, '0') : 'Waiting for price…');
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
    const [, name] = [...CRYPTO, ...FOREX].find(([s]) => s === symbol);
    el.innerHTML = `<button type="button" class="mk-title" data-chart><div><b>${symbol}${isFx(symbol) ? '' : '/USDT'}</b><small>${name}</small></div><div><b data-px="${symbol}">${fmt(symbol)}</b><i data-ch="${symbol}">${pct(change[symbol])}</i></div></button>`
      + `<button type="button" class="btn pri mk-open" data-chart>📈 Open chart</button>`
      + ticket() + '<p class="small mut mk-spread" id="mk-spread"></p>'
      + `<details class="mk-adv"><summary>Stop loss, take profit, pending order</summary><div class="mk-order"><label>Stop loss<input id="mk-sl" type="number" inputmode="decimal" step="any" placeholder="price"></label><label>Take profit<input id="mk-tp" type="number" inputmode="decimal" step="any" placeholder="price"></label><label>Pending price<input id="mk-at" type="number" inputmode="decimal" step="any" placeholder="empty = now"></label><label>Leverage<select id="mk-lev">${[1, 10, 50, 100, 500].map((v) => `<option value="${v}" ${v === lev ? 'selected' : ''}>1:${v}</option>`).join('')}</select></label></div></details>`;
    paint();
  }
  VIEWS.markets = () => {
    if (X.query?.s && [...CRYPTO, ...FOREX].some(([s]) => s === X.query.s)) { symbol = X.query.s; tabName = isFx(symbol) ? 'forex' : 'crypto'; }
    return `<div id="mk" data-mk>${X.head('Live Markets', '<span class="pill wait">DEMO TRADING</span>')}<section class="card" id="mk-detail"></section>
      <section class="card"><div class="tabs mk-tabs"><button type="button" class="btn on" data-list="trade">Trade</button><button type="button" class="btn" data-list="history">History</button></div><div id="mk-acc"></div><div id="mk-pos"></div></section>
      <section class="card mk-live"><div class="row between"><h2>Live account</h2><span class="pill wait">Coming soon</span></div><p class="small mut">Real money trading, deposits by P2P or card, and ID checks are not open. The app does not ask for your CNIC or card details.</p><button type="button" class="btn" disabled>Open live account</button></section>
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
    vol = Math.round(vol * 100) / 100; lev = num('#mk-lev') || 100;
    if (!acc.claimed) return X.toast('Claim your demo dollars first.');
    if (!live(symbol)) return X.toast('Live price is not available yet.');
    if (!(vol >= 0.01)) return X.toast('Volume must be at least 0.01 lot.');
    const now = side > 0 ? ask(symbol) : bid(symbol), at = num('#mk-at'), o = { id: Date.now(), s: symbol, side, vol, lev, sl: num('#mk-sl'), tp: num('#mk-tp') };
    const err = badStops(side, at || now, o.sl, o.tp); if (err) return X.toast(err);
    if (at) { acc.pending.unshift({ ...o, price: at, below: at < now }); keep(); view.querySelector('#mk-at').value = ''; X.toast(`Pending ${side > 0 ? 'buy' : 'sell'} placed at ${fmt(symbol, at)}`); }
    else { const e = openPos(o); if (e) return X.toast(e); X.toast(`${side > 0 ? 'Bought' : 'Sold'} ${lots(vol)} ${symbol} at ${fmt(symbol, now)}`); }
    list = 'trade'; account(); paint();
  }
  function tap(e) {
    const b = e.target.closest('[data-sym],[data-tab],[data-list],[data-chart],[data-shut],[data-menu],[data-tv],[data-frame],[data-ind],[data-tool],[data-undo],[data-wipe],[data-step],[data-side],[data-close],[data-close-all],[data-cancel],[data-mk-claim]'); if (!b || !(over || view.querySelector('#mk'))) return;
    const d = b.dataset;
    if (d.sym) { symbol = d.sym; view.querySelectorAll('.mk-row').forEach((n) => n.classList.toggle('on', n === b)); detail(); view.querySelector('#mk-detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (d.tab) { tabName = d.tab; view.querySelectorAll('[data-tab]').forEach((n) => n.classList.toggle('on', n === b)); view.querySelector('.mk-list').innerHTML = (tabName === 'crypto' ? CRYPTO : FOREX).map(row).join(''); view.querySelector('.mk-row').click(); }
    else if (d.list) { list = d.list; account(); paint(); }
    else if (d.chart !== undefined) open_();
    else if (d.shut !== undefined) shut();
    else if (d.menu) menu(d.menu);
    else if (d.tv !== undefined) { outside = !outside; b.classList.toggle('on', outside); menu(''); makeChart(); }
    else if (d.frame) { frame = d.frame; base = []; candles = []; over.querySelector('[data-menu="frames"]').textContent = frame + ' ▾'; menu(''); makeChart(); socket(); history(); }
    else if (d.ind) { picked.has(d.ind) ? picked.delete(d.ind) : picked.add(d.ind); store_('airdrop-ind', [...picked]); menu(''); study(); }
    else if (d.tool) { tool = d.tool; first = null; menu(''); note(HINT[tool]); }
    else if (d.undo !== undefined) { shapes.pop(); store_(key_(), shapes); menu(''); drawings(); }
    else if (d.wipe !== undefined) { shapes = []; store_(key_(), shapes); menu(''); drawings(); }
    else if (d.step) { const v = vol || 0, step = (d.step > 0 ? v >= 1 : v > 1) ? 0.1 : 0.01; vol = Math.max(0.01, Math.round((v + d.step * step) * 100) / 100); document.querySelectorAll('.mk-vol').forEach((n) => (n.value = lots(vol))); }
    else if (d.side) order(+d.side);
    else if (d.close) { if (!closePos(+d.close)) X.toast('Live price is not available yet.'); account(); paint(); }
    else if (d.closeAll !== undefined) { for (const p of [...acc.open]) closePos(p.id); account(); paint(); }
    else if (d.cancel) { acc.pending = acc.pending.filter((o) => o.id !== +d.cancel); keep(); account(); paint(); }
    else { acc = { ...fresh(), balance: 10000, claimed: true, done: acc.done }; keep(); account(); paint(); X.toast('$10,000 demo dollars added.'); }
  }
  view.addEventListener('click', tap);
  document.addEventListener('input', (e) => { if (e.target.classList.contains('mk-vol')) vol = +e.target.value || 0; });
  let mounted = null;
  new MutationObserver(() => {
    const root = view.querySelector('[data-mk]');
    if (root === mounted) return;
    mounted = root; if (!root) return stop();
    const again = running;
    shut();
    if (root.id === 'mk') { account(); detail(); }
    if (again) socket(); else start();
    if (root.classList.contains('mk-home')) for (const [s] of CRYPTO.slice(0, 3)) get(`${REST}/klines?symbol=${s}USDT&interval=15m&limit=96`).then((k) => { sparks[s] = k.map((c) => +c[4]); paint(); }).catch(() => {});
    paint();
  }).observe(view, { childList: true });
});
