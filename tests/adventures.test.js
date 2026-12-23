import test from 'node:test';
import assert from 'node:assert/strict';
import {
  create,
  step,
  act,
  target,
  distance,
  trails,
  shifts,
  rating,
} from '../public/games/quest.js';

// Walk a half-meter grid with real collision checks, including diagonals.
function route(s) {
  const queue = [[s.hero, []]],
    seen = new Set();
  const goal = target(s);
  for (const [pos, route] of queue) {
    if (distance(pos, goal) < (s.cafe ? 2 : 1)) return route;
    for (const x of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        const p = { x: pos.x + x * 0.5, z: pos.z + z * 0.5 },
          key = p.x + ',' + p.z;
        if (
          seen.has(key) ||
          Math.hypot(p.x, p.z) > s.radius ||
          s.blocks.some((b) => distance(b, p) < b.r + 0.15)
        )
          continue;
        seen.add(key);
        queue.push([p, [...route, [x, z]]]);
      }
  }
  assert.fail('Unreachable target');
}
for (const cafe of [false, true])
  for (const [index, name] of (cafe ? shifts : trails).entries()) {
    test('Playable route through ' + name, () => {
      const s = create(cafe, index);
      for (let i = 0; i < s.total * 2 && !s.done; i++) {
        for (const [dx, dz] of route(s)) {
          const dt = (0.5 * Math.hypot(dx, dz)) / (s.cafe ? 4.6 : 5.6);
          for (let j = 0; j < 4; j++) step(s, dx, dz, dt / 4);
        }
        if (cafe) assert.equal(act(s), undefined);
      }
      assert.equal(s.done, true);
      assert.equal(s.score, s.total);
      assert.equal(target(s), null);
      assert.equal(rating(s), 3);
    });
  }
test('Wrong stands and early deliveries do not fill orders', () => {
  const s = create(true, 0);
  s.hero = { x: -4, z: -3 };
  assert.match(act(s), /lettuce/);
  assert.equal(s.held, -1);
  s.hero = { x: 0, z: -3 };
  act(s);
  s.hero = { x: 4, z: 0 };
  assert.match(act(s), /Pebble/);
  assert.equal(s.score, 0);
  assert.equal(s.held, 1);
});
test('Dino jumps clear of rocks and lands within bounds', () => {
  const s = create(false, 0);
  step(s, 0, 0, 0.05);
  assert.equal(s.elapsed, 0);
  act(s);
  for (let i = 0; i < 7; i++) step(s, 0, 1, 0.05);
  assert.ok(s.y > 0.75);
  for (let i = 0; i < 70; i++) step(s, 0, 1, 0.05);
  assert.equal(s.y, 0);
  assert.equal(s.hero.z, s.radius);
  assert.equal(trails.length, 8);
  assert.equal(shifts.length, 3);
});
