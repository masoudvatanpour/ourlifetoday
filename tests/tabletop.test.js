import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { createGame, code } from '../public/games/rules.js';
import { release, advance } from '../public/games/basketball/physics.js';
import { advance as step, start, routes, target } from '../public/games/sailing/course.js';
test('chess rejects illegal, duplicate and post-mate moves', () => {
  const b = createGame('chess', Chess);
  assert.equal(b.legal.length, 20);
  assert.equal(b.play('a7a6'), false);
  assert.equal(b.play('e1e2'), false);
  for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) {
    assert.equal(b.play(m), true);
    assert.equal(b.play(m), false);
  }
  assert.match(b.result, /Black wins · Checkmate/);
  assert.equal(b.check, 60);
  assert.equal(b.play('a2a3'), false);
  assert.equal(b.moves.length, 4);
});
test('chess supports castling, en passant, promotion choice and repetition', () => {
  function run(seq) {
    const b = createGame('chess', Chess);
    for (const m of seq.split(' ')) assert.ok(b.play(m), m);
    return b;
  }
  const b = run('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1');
  assert.deepEqual(b.cells.slice(61), ['wr', 'wk', null]);
  assert.equal(run('e2e4 f7f5 e4e5 d7d5 e5d6').cells[27], null);
  const p = run('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2');
  assert.equal(p.play('b7a8'), false);
  assert.equal(p.play('b7a8n'), true);
  assert.equal(p.cells[0], 'wn');
  assert.match(run('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8').result, /Repetition/);
});
test('checkers forces jumps, locks a chain, crowns and ends the turn', () => {
  const b = createGame('checkers');
  assert.equal(b.legal.length, 7);
  for (const m of ['c3d4', 'b6c5']) assert.ok(b.play(m));
  assert.deepEqual(b.legal.map(code), ['d4b6']);
  assert.equal(b.play('a3b4'), false);
  const seed = Array(64).fill(null);
  seed[40] = 'wm';
  seed[33] = 'bm';
  seed[19] = 'bm';
  const chain = createGame('checkers', null, seed);
  assert.ok(chain.play('a3c5'));
  assert.equal(chain.locked, 26);
  assert.equal(chain.turn, 'w');
  assert.ok(chain.play('c5e7'));
  assert.equal(chain.result, 'Red wins!');
  seed.fill(null);
  seed[17] = 'wm';
  seed[10] = seed[12] = 'bm';
  const crown = createGame('checkers', null, seed);
  assert.ok(crown.play('b6d8'));
  assert.equal(crown.cells[3], 'wk');
  assert.equal(crown.turn, 'b');
});
test('all five shots score exactly once at varied frame rates, misses can hit glass and rim', () => {
  const events = new Set();
  for (let i = 0; i < 5; i++)
    for (const dt of [0.008, 0.033, 0.08])
      for (const [p, x] of [
        [1, 0],
        [0.52, 0],
        [1, 1],
        [1.08, 0],
        [1, 0.24],
      ]) {
        const b = release(i, p, x);
        let n = 0;
        while (!b.done && b.t < 5)
          advance(b, dt, (e) => {
            events.add(e);
            if (e === 'swish') n++;
          });
        assert.ok(b.done);
        assert.equal(n, +b.scored);
        if (p === 1 && x === 0) assert.ok(b.scored);
        if (p < 0.6 || x >= 1) assert.ok(!b.scored);
      }
  assert.ok(events.has('rim') && events.has('glass') && events.has('bounce'));
});
test('each sailing course can be completed with only left, right and full sail', () => {
  for (const i of routes.keys())
    for (const dt of [0.016, 0.08]) {
      const s = start(i);
      step(s, dt, 1);
      assert.equal(s.time, 0);
      s.launched = true;
      while (!s.done && s.time < 100) {
        const steer = target(s).angle - 0.18 * s.rudder;
        step(s, dt, Math.abs(steer) < 0.026 ? 0 : Math.sign(steer));
      }
      assert.ok(s.done, s.name + ' ' + s.k);
      assert.equal(s.k, s.gates.length);
      assert.equal(target(s), undefined);
    }
});
