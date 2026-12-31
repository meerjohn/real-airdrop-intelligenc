// Online play between two phones, and the free game coins used for stakes.
// Moves travel through a public MQTT broker until the app has its own server. Coins have no cash value.
(() => {
  const BROKER = window.ARENA_BROKER || 'wss://broker.emqx.io:8084/mqtt', ROOT = 'rai-arena-v1';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); return new Uint8Array([head, ...len, ...body]); };
  // Just enough MQTT 3.1.1: connect, subscribe, publish (at most once) and keep alive.
  function connect(onMessage, onDown) {
    return new Promise((resolve, reject) => {
      let ws; try { ws = new WebSocket(BROKER, 'mqtt'); } catch (e) { return reject(e); }
      ws.binaryType = 'arraybuffer';
      let buf = new Uint8Array(0), ping = 0, ready = false, closed = false, mid = 1;
      const fail = setTimeout(() => { if (!ready) { ws.close(); reject(new Error('timeout')); } }, 9000);
      const link = {
        sub: (topic) => ws.readyState === 1 && ws.send(packet(0x82, [0, mid++ & 255, ...str(topic), 0])),
        pub: (topic, data) => ws.readyState === 1 && ws.send(packet(0x30, [...str(topic), ...enc.encode(JSON.stringify(data))])),
        close: () => { closed = true; clearInterval(ping); ws.close(); },
      };
      ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('rai' + Math.random().toString(36).slice(2, 12))]));
      ws.onmessage = (e) => {
        const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
        for (;;) {
          if (buf.length < 2) return;
          let len = 0, mul = 1, i = 1; for (;;) { if (i >= buf.length) return; const d = buf[i++]; len += (d & 127) * mul; mul *= 128; if (!(d & 128)) break; }
          if (len > 20000) return ws.close();
          if (buf.length < i + len) return;
          const type = buf[0] >> 4, body = buf.slice(i, i + len); buf = buf.slice(i + len);
          if (type === 2) { ready = true; clearTimeout(fail); ping = setInterval(() => ws.readyState === 1 && ws.send(new Uint8Array([0xc0, 0])), 20000); resolve(link); }
          if (type === 3) { const n = (body[0] << 8) | body[1]; try { onMessage(dec.decode(body.slice(2, 2 + n)), JSON.parse(dec.decode(body.slice(2 + n)))); } catch { /* not ours */ } }
        }
      };
      ws.onclose = () => { clearInterval(ping); clearTimeout(fail); if (!ready) reject(new Error('offline')); else if (!closed) onDown?.(); };
    });
  }

  // ---------- coins ----------
  const read = () => { try { const c = JSON.parse(localStorage.getItem('airdrop-coins')); if (c && Number.isFinite(c.bal)) return c; } catch { /* first visit */ } return { bal: 1000, day: '' }; };
  let wallet = read();
  const save = () => { try { localStorage.setItem('airdrop-coins', JSON.stringify(wallet)); } catch { /* private mode */ } };
  const today = () => new Date().toISOString().slice(0, 10);
  const coins = {
    get: () => wallet.bal,
    add: (n) => { wallet.bal = Math.max(0, Math.round(wallet.bal + n)); save(); },
    canClaim: () => wallet.day !== today(),
    claim: () => { if (wallet.day === today()) return false; wallet.day = today(); coins.add(500); return true; },
  };

  // ---------- matches ----------
  const clean = (s) => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 14) || 'Player';
  const id = () => Math.random().toString(36).slice(2, 10);
  /**
   * Finds an opponent. how: { quick: true } | { host: code } | { join: code }.
   * onStart receives the match; onFail a short message. Returns cancel().
   */
  function find({ game, stake, name, how }, onStart, onFail) {
    const me = id(), code = how.host || how.join;
    const lobby = how.quick ? `${ROOT}/${game}/q${stake}` : `${ROOT}/${game}/r${code}`;
    let link = null, timer = 0, done = false, offered = null, offeredAt = 0, match = null;
    const cancel = () => { done = true; clearInterval(timer); if (!match) link?.close(); };
    const begin = (m) => {
      clearInterval(timer); done = true;
      match = session(link, `${ROOT}/m/${m.match}`, { me, side: m.side, seed: m.seed, stake: m.stake, opp: clean(m.opp) });
      onStart(match);
    };
    let waited = 0;
    connect((topic, d) => {
      if (match) return match.receive(topic, d);
      if (done || d.id === me || topic !== lobby) return;
      if (how.quick && d.t === 'seek' && me < d.id && (!offered || Date.now() - offeredAt > 4000)) {
        offered = { to: d.id, opp: d.name, match: id() + id(), seed: 1 + Math.floor(Math.random() * 2 ** 31) }; offeredAt = Date.now(); link.sub(`${ROOT}/m/${offered.match}`);
        link.pub(lobby, { t: 'offer', id: me, to: d.id, name, match: offered.match, seed: offered.seed, stake });
      } else if (how.quick && d.t === 'offer' && d.to === me && !offered) {
        link.sub(`${ROOT}/m/${d.match}`); link.pub(lobby, { t: 'accept', id: me, to: d.id, name, match: d.match });
        begin({ match: d.match, seed: d.seed, side: 1, stake, opp: d.name });
      } else if (how.quick && d.t === 'accept' && d.to === me && offered && d.match === offered.match) {
        begin({ match: offered.match, seed: offered.seed, side: 0, stake, opp: d.name });
      } else if (how.host && d.t === 'join') {
        const m = id() + id(), seed = 1 + Math.floor(Math.random() * 2 ** 31);
        link.sub(`${ROOT}/m/${m}`); link.pub(lobby, { t: 'start', id: me, to: d.id, name, match: m, seed, stake });
        begin({ match: m, seed, side: 0, stake, opp: d.name });
      } else if (how.join && d.t === 'start' && d.to === me) {
        if (coins.get() < d.stake) { cancel(); return onFail(`This room needs ${d.stake} points.`); }
        link.sub(`${ROOT}/m/${d.match}`);
        begin({ match: d.match, seed: d.seed, side: 1, stake: d.stake, opp: d.name });
      }
    }, () => { if (match) match.drop(); else if (!done) { cancel(); onFail('Connection lost. Please try again.'); } })
      .then((l) => {
        link = l; if (done) return l.close();
        l.sub(lobby);
        const tick = () => {
          waited++;
          if (how.quick) l.pub(lobby, { t: 'seek', id: me, name });
          if (how.join) { l.pub(lobby, { t: 'join', id: me, name }); if (waited > 8) { cancel(); onFail('No room with that code.'); } }
        };
        timer = setInterval(tick, 1500); tick();
      })
      .catch(() => { if (!done) { cancel(); onFail('Could not connect. Check your internet.'); } });
    return cancel;
  }
  function session(link, topic, info) {
    const inbox = [], early = new Map(); let sent = 0, next = 1, heard = Date.now(), over = false, onGone = null;
    const beat = setInterval(() => {
      link.pub(topic, { t: 'hb', id: info.me });
      if (!over && Date.now() - heard > 25000) gone();
    }, 3000);
    const gone = () => { if (over) return; over = true; onGone?.('left'); };
    return {
      ...info, inbox,
      send: (d) => link.pub(topic, { t: 'mv', id: info.me, n: ++sent, d }),
      receive: (tp, m) => {
        if (tp !== topic || m.id === info.me) return;
        heard = Date.now();
        if (m.t === 'bye') return gone();
        if (m.t !== 'mv') return;
        early.set(m.n, m.d); while (early.has(next)) { inbox.push(early.get(next)); early.delete(next); next++; }
      },
      drop: () => { if (over) return; over = true; onGone?.('lost'); },
      watch: (f) => { onGone = f; },
      end: (quit) => { over = true; clearInterval(beat); if (quit) link.pub(topic, { t: 'bye', id: info.me }); setTimeout(link.close, 300); },
    };
  }
  window.Arena = { find, coins, clean };
})();
