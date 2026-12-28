import test from 'node:test';
import assert from 'node:assert/strict';
import { start, step, drop, chute } from '../public/games/claw/physics.js';

function run(s, until) {
  for (let i = 0; i < 1100; i++) {
    step(s, 1 / 120);
    if (s.phase === until) return;
  }
  assert.fail('Did not reach ' + until);
}
test('centered grip compresses, lifts and scores only after release, through the last prize', () => {
  const s = start();
  for (let i = 0; i < 11; i++) {
    const toy = s.toys[0];
    s.x = toy.x;
    s.z = toy.z;
    drop(s);
    drop(s);
    run(s, 'carry');
    assert.ok(toy.squeeze > 0.1 && toy.y > 2);
    run(s, 'fall');
    assert.equal(s.x, chute.x);
    assert.equal(s.z, chute.z);
    assert.equal(s.won, i);
    run(s, i === 10 ? 'complete' : 'aim');
    assert.equal(s.won, i + 1);
  }
  assert.equal(s.tries, 11);
});
test('edge grab slips, rebounds and settles without scoring', () => {
  const s = start();
  s.x = 0.24;
  drop(s);
  run(s, 'slip');
  assert.ok(s.toys[6].y > 0);
  run(s, 'aim');
  assert.equal(s.won, 0);
  assert.ok(s.toys[6].y < 0.01);
});
test('miss nudges nearby toy and motion stays within rails', () => {
  const s = start();
  drop(s);
  run(s, 'aim');
  assert.equal(s.won, 0);
  assert.ok(Math.abs(s.toys[6].x) > 0.8);
  for (let i = 0; i < 300; i++) step(s, 1 / 120, -1, 1);
  assert.equal(s.x, -2.6);
  assert.equal(s.z, 1.8);
});
