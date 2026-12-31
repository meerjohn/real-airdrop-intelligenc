// The six challenge games: difficulty choice, play area and leaderboards.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, esc, num, act } = X;
  const C = window.AirdropChallenges;
  const ICON = { memory: '🧠', logic: '🧩', number: '🔢', reaction: '⚡', strategy: '♟️', brain: '💡' };
  const COLOR = { memory: '#7b5cff', logic: '#38e1ff', number: '#43f5a8', reaction: '#ffc857', strategy: '#ff7ac8', brain: '#4fd8ff' };
  const info = () => X.S.arcade?.challenges || { boards: {}, best: {}, rewards: C.POINTS };
  let game = 'memory', level = 'easy', timers = [], run = 0;
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const stop = () => { run++; timers.forEach(clearTimeout); timers = []; };
  const stage = () => document.getElementById('stage');
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  // Added under the five arcade games.
  const arcade = VIEWS.games;
  VIEWS.games = () => arcade() + `<div class="sh"><div><span class="eb">CHALLENGE MODE</span><h2>Challenge games</h2></div></div>
    <p class="small mut">Four difficulty levels each. Points are paid once a day per game and level, up to ${info().rewards.cap ?? C.CAP} a day.</p>
    <div class="ch-grid">${Object.entries(C.GAMES).map(([id, g]) => `<a class="ch-card" href="#challenge?game=${id}" style="--c:${COLOR[id]}"><i aria-hidden="true">${ICON[id]}</i><b>${g.name}</b><span>${g.about}</span></a>`).join('')}</div>`;

  VIEWS.challenge = () => {
    stop(); window.leaving = stop;
    if (C.GAMES[X.query?.game]) game = X.query.game;
    const g = C.GAMES[game], board = info().boards[game]?.[level] || [], best = info().best[game]?.[level];
    return `<div class="head"><h1>${g.name}</h1><a class="btn" href="#games">← Games</a></div><p class="mut">${g.about}</p>
      <div class="chips" role="group" aria-label="Difficulty">${C.DIFFICULTIES.map((d) => act('chLevel', d, cap(d) + (g.practice ? '' : ` · ${info().rewards[d]} pts`), d === level ? 'on' : '')).join('')}</div>
      ${card(`<div id="stage" class="ch-stage" style="--c:${COLOR[game]}"><p class="ch-big" aria-hidden="true">${ICON[game]}</p>${act('chStart', '', 'Start ' + cap(level), 'pri cta')}</div>`)}
      ${g.practice ? '' : card(`<h2>Leaderboard · ${cap(level)}</h2>${best ? `<p class="small gold">Your best: ${num(best)}</p>` : ''}${board.length ? `<ol class="board">${board.map((r, i) => `<li class="p${i + 1}"><i>${i + 1}</i><span>${esc(r.name)}</span><b>${num(r.score)}</b></li>`).join('')}</ol>` : '<p class="mut small">No scores yet at this level.</p>'}${X.store.mode === 'preview' ? '<p class="small mut">Preview shows scores from this device only.</p>' : ''}`)}`;
  };
  A.chLevel = (d) => { level = d; };

  const button = (label, cls = 'btn') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; return b; };
  function frame(title, note = '') { const el = stage(); el.innerHTML = `<p class="ch-title"></p><div class="ch-area"></div><p class="small mut ch-note"></p>`; el.querySelector('.ch-title').textContent = title; el.querySelector('.ch-note').textContent = note; return el.querySelector('.ch-area'); }
  async function end(id, answer, mine) {
    if (mine !== run) return;
    stop(); const el = stage(); if (!el) return;
    el.innerHTML = '<p class="mut">Checking your result…</p>';
    try {
      const r = await X.store.finishChallenge(id, answer);
      if (!stage()) return;
      el.innerHTML = `<p class="ch-big">${r.won ? '🏆' : '🔁'}</p><h2>${r.won ? 'Solved' : 'Not this time'}</h2><p>${r.won ? 'Score ' + num(r.score) + (r.points ? ` · +${r.points} points` : r.capped ? ' · daily point limit reached' : ' · already rewarded today') : r.tooFast ? 'That was faster than a person can play, so it does not count.' : 'Try again when you are ready.'}</p>${act('chStart', '', 'Play again', 'pri')} ${act('chRefresh', '', 'Show leaderboard')}`;
    } catch (e) { el.innerHTML = `<p class="gold">${esc(e.message)}</p>${act('chStart', '', 'Try again', 'pri')}`; }
  }
  A.chRefresh = () => {};
  A.chStart = async () => {
    stop(); const mine = run;
    if (game === 'reaction') { reaction(mine); return 'keep'; }
    let started;
    try { started = await X.store.startChallenge(game, level); } catch (e) { X.toast(e.message); return 'keep'; }
    if (mine !== run || !stage()) return 'keep';
    PLAY[game](started.id, started.puzzle, mine);
    return 'keep';
  };
  function clock(limit, id, answer, mine) {
    const note = stage().querySelector('.ch-note'); let left = limit;
    const tick = () => { if (mine !== run || !note.isConnected) return; note.textContent = `Time left ${left}s`; if (left-- <= 0) return end(id, answer(), mine); later(tick, 1000); };
    tick();
  }
  const PLAY = {
    memory(id, p, mine) {
      const area = frame('Watch carefully…'), picks = [];
      area.className = 'ch-area tiles'; area.style.setProperty('--n', p.grid);
      const tiles = Array.from({ length: p.grid * p.grid }, (_, i) => { const b = button('', 'tile'); b.setAttribute('aria-label', 'Tile ' + (i + 1)); b.disabled = true; area.appendChild(b); return b; });
      p.steps.forEach((s, i) => { later(() => tiles[s].classList.add('lit'), 500 + i * (p.showMs + 200)); later(() => tiles[s].classList.remove('lit'), 500 + i * (p.showMs + 200) + p.showMs); });
      later(() => {
        stage().querySelector('.ch-title').textContent = `Repeat the ${p.steps.length} tiles in order`;
        tiles.forEach((b, i) => { b.disabled = false; b.onclick = () => { picks.push(i); b.classList.add('lit'); later(() => b.classList.remove('lit'), 180); if (picks.length === p.steps.length || i !== p.steps[picks.length - 1]) end(id, picks, mine); }; });
      }, 500 + p.steps.length * (p.showMs + 200));
    },
    logic: (id, p, mine) => quiz(id, p, mine, (q) => q.show.join(',  ') + ',  ?', 'What comes next?'),
    brain: (id, p, mine) => quiz(id, p, mine, (q) => q.text + ' = ?', 'Calculate'),
    number(id, p, mine) {
      const area = frame('Put the tiles in order, gap last'), board = p.board.slice(), moves = [];
      area.className = 'ch-area tiles'; area.style.setProperty('--n', p.size);
      const draw = () => {
        area.textContent = '';
        board.forEach((v) => { const b = button(v ? String(v) : '', 'tile' + (v ? ' num' : ' gap')); b.disabled = !v; b.onclick = () => { if (C.slide(board, p.size, v)) { moves.push(v); draw(); if (C.solved(board)) end(id, moves, mine); } }; area.appendChild(b); });
      };
      draw(); clock({ easy: 180, medium: 300, hard: 480, expert: 720 }[level], id, () => moves, mine);
    },
    strategy(id, p, mine) {
      const area = frame('Your turn: tap a stone to take it and every stone after it', 'Whoever takes the very last stone wins.'), heaps = p.heaps.slice(), moves = [];
      area.className = 'ch-area heaps'; let turn = 0, busy = false;
      const draw = () => {
        area.textContent = '';
        heaps.forEach((h, i) => { const row = document.createElement('div'); row.className = 'heap'; row.append(Object.assign(document.createElement('span'), { textContent: 'Row ' + (i + 1) }));
          for (let k = 0; k < h; k++) { const b = button('', 'stone'); b.setAttribute('aria-label', `Take ${h - k} from row ${i + 1}`); b.onclick = () => move(i, h - k); row.appendChild(b); }
          area.appendChild(row); });
      };
      const done = () => heaps.every((h) => !h);
      const move = (i, take) => {
        if (busy) return; heaps[i] -= take; moves.push([i, take]); draw();
        if (done()) return end(id, moves, mine);
        busy = true;
        later(() => {
          const [j, t] = C.reply(heaps, p.skill, p.ai, turn++); heaps[j] -= t; draw(); busy = false;
          stage().querySelector('.ch-title').textContent = `The computer took ${t} from row ${j + 1}. Your turn.`;
          if (done()) end(id, moves, mine);
        }, 600);
      };
      draw();
    },
  };
  function quiz(id, p, mine, text, title) {
    const area = frame(title), answers = [];
    area.className = 'ch-area quiz';
    const next = () => {
      const q = p.questions[answers.length];
      if (!q) return end(id, answers, mine);
      area.textContent = '';
      area.append(Object.assign(document.createElement('p'), { className: 'ch-q', textContent: `${answers.length + 1}/${p.questions.length}  ·  ${text(q)}` }));
      q.options.forEach((o) => { const b = button(String(o), 'btn'); b.onclick = () => { answers.push(o); next(); }; area.appendChild(b); });
    };
    next(); clock(p.limit, id, () => answers, mine);
  }
  // Practice only: a browser cannot prove a reaction time, so it earns nothing.
  function reaction(mine) {
    const target = { easy: 450, medium: 380, hard: 320, expert: 270 }[level], times = [];
    const area = frame(`Average under ${target} ms over 5 rounds`, 'Practice only: no points are awarded.'), pad = button('', 'pad');
    area.appendChild(pad);
    let state, at, timer;
    const wait = () => { state = 'wait'; pad.className = 'pad'; pad.textContent = 'Wait for green…'; timer = setTimeout(() => { if (mine !== run) return; state = 'go'; at = performance.now(); pad.className = 'pad go'; pad.textContent = 'TAP!'; }, 1200 + Math.random() * 2300); timers.push(timer); };
    pad.onpointerdown = () => {
      if (mine !== run) return;
      if (state === 'wait') { clearTimeout(timer); pad.textContent = 'Too early. Tap to retry.'; state = 'early'; return; }
      if (state === 'early') return wait();
      if (state !== 'go') return;
      times.push(performance.now() - at);
      if (times.length < 5) { pad.className = 'pad'; pad.textContent = `${Math.round(times.at(-1))} ms. Tap for the next round.`; state = 'early'; return; }
      const avg = Math.round(times.reduce((a, b) => a + b) / times.length);
      stage().innerHTML = `<p class="ch-big">⚡</p><h2>${avg} ms average</h2><p>${avg <= target ? 'Target beaten.' : `Target is ${target} ms.`}</p>${act('chStart', '', 'Play again', 'pri')}`;
    };
    wait();
  }
});
