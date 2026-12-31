const test = require('node:test'), assert = require('node:assert');
const { Chess, Draughts, Ludo, Snakes } = require('../site/bg-core.js');
const perft = (G, s, d) => (d ? G.moves(s).reduce((n, m) => n + perft(G, G.apply(s, m), d - 1), 0) : 1);
test('chess move counts match the published figures', () => { assert.equal(perft(Chess, Chess.start(), 3), 8902); });
test('chess: fool\'s mate ends the game', () => {
  let s = Chess.start();
  for (const [a, b, c, d] of [[6, 5, 5, 5], [1, 4, 3, 4], [6, 6, 4, 6], [0, 3, 4, 7]]) s = Chess.apply(s, Chess.moves(s).find((m) => m.from[0] === a && m.from[1] === b && m.to[0] === c && m.to[1] === d));
  assert.equal(Chess.result(s), 'b');
});
test('draughts move counts match the published figures', () => { assert.equal(perft(Draughts, Draughts.start(), 5), 7361); });
test('computer players return legal moves', () => { assert.ok(Chess.best(Chess.start(), 2)); assert.ok(Draughts.best(Draughts.start(), 3)); });
test('ludo: six to leave the yard, capture sends home, exact finish', () => {
  let s = Ludo.start([0, 2]);
  assert.deepEqual(Ludo.moves(s, 5), []); assert.equal(Ludo.moves(s, 6).length, 4);
  s.tok[0][0] = 28; s.tok[1][0] = 3; // green-side token stands on track square 29
  const n = Ludo.apply(s, 0, 1); assert.equal(n.captured, true); assert.equal(n.tok[1][0], -1); assert.equal(n.again, true);
  s.tok[0] = [54, 56, 56, 56]; assert.deepEqual(Ludo.moves(s, 3), []); assert.deepEqual(Ludo.apply(s, 0, 2).done, [0]);
});
test('snakes and ladders: jumps and exact finish', () => { assert.deepEqual(Snakes.move(1, 3), { to: 4, jump: 25 }); assert.deepEqual(Snakes.move(98, 6), { to: 98, jump: null }); });
const { Snooker, Carrom } = require('../site/bg-core.js');
test('snooker: red then colour, fouls go to the other player', () => {
  let r = Snooker.judge(Snooker.start(), 'red', ['red']);
  assert.equal(r.state.score[0], 1); assert.equal(r.state.phase, 'colour');
  r = Snooker.judge(r.state, 'black', ['black']); assert.equal(r.state.score[0], 8); assert.deepEqual(r.respot, ['black']); assert.equal(r.state.phase, 'red');
  r = Snooker.judge(r.state, 'blue', []); assert.equal(r.foul, true); assert.equal(r.state.score[1], 5); assert.equal(r.state.turn, 1);
});
test('carrom: the queen needs a cover, a pocketed striker returns a coin', () => {
  let r = Carrom.judge(Carrom.start(), ['queen']); assert.equal(r.state.queen, 'pending'); assert.equal(r.again, true);
  r = Carrom.judge(r.state, []); assert.deepEqual(r.back, ['queen']); assert.equal(r.state.turn, 1);
  r = Carrom.judge({ turn: 0, left: [5, 9], queen: 'board', holder: null }, ['striker']); assert.deepEqual(r.back, [0]); assert.equal(r.state.left[0], 6);
});

test('eight-ball: groups, fouls and the black ball', () => {
  const { Pool } = require('../site/bg-core.js');
  let s = Pool.start();
  let r = Pool.judge(s, 1, [3]); assert.equal(r.again, true); assert.equal(r.state.group[0], null, 'table stays open after the break');
  r = Pool.judge(r.state, 1, [2]); assert.deepEqual(r.state.group, ['solid', 'stripe']);
  r = Pool.judge(r.state, 9, []); assert.equal(r.foul, true); assert.equal(r.state.turn, 1); assert.equal(r.state.hand, true);
  r = Pool.judge(r.state, 9, [0]); assert.equal(r.foul, true); assert.equal(r.state.turn, 0);
  assert.equal(Pool.judge(r.state, 1, [8]).winner, 1, 'potting the black early loses');
  const end = { turn: 0, group: ['solid', 'stripe'], on: [8, 9], breaking: false, hand: false };
  assert.equal(Pool.judge(end, 8, [8]).winner, 0);
  assert.equal(Pool.judge(end, 8, [8, 0]).winner, 1);
  assert.equal(Pool.judge(Pool.start(), 1, [8]).respot, true);
});
