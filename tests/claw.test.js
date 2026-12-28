import test from 'node:test';
import assert from 'node:assert/strict';
import { start, step, drop, chute, total } from '../public/games/claw/physics.js';

function run(s, until) {
  for (let i = 0; i < 1800; i++) {
    step(s, 1 / 120);
    if (until(s)) return;
  }
  assert.fail('Drop did not finish: ' + s.phase);
}
function finish(s) {
  run(s, a => a.phase === 'aim' || a.phase === 'complete');
}
function single(offset) {
  const s = start(1);
  const t = s.toys[0];
  Object.assign(t, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  s.toys = [t];
  s.x = offset;
  s.z = 0;
  return s;
}

test('the settled tray is a randomized three-dimensional pile with reachable upper toys', () => {
  for (const seed of [1, 44, 987, 112]) {
    const s = start(seed);
    assert.equal(s.toys.length, total);
    assert.ok(s.toys.filter(t => t.y > .45).length >= 4);
    assert.ok(s.toys.every(t => t.y >= 0 && t.y < 2 && Math.abs(t.x) <= 2.56 && Math.abs(t.z) <= 1.82));
    assert.deepEqual(s, start(seed));
  }
  assert.notDeepEqual(start(1), start(44));
});
test('support removal lets an elevated toy fall and settle', () => {
  const s = start(1);
  const top = s.toys.find(t => t.y > 1);
  s.toys = [top];
  const initial = top.y;
  for (let i = 0; i < 180; i++) step(s, 1 / 120);
  assert.ok(initial > 1 && top.y < .01);
});
test('well-placed three-finger grip squeezes, lifts and only scores after delivery', () => {
  const s = single(0);
  drop(s);
  run(s, a => a.phase === 'carry');
  assert.ok(s.held && s.held.squeeze > .1 && s.held.y > 1.7);
  assert.equal(s.won, 0);
  run(s, a => a.phase === 'fall');
  assert.equal(s.x, chute.x);
  assert.equal(s.z, chute.z);
  assert.equal(s.won, 0);
  finish(s);
  assert.equal(s.won, 1);
});
test('a marginal grip slips under load, and a clear miss cannot score', () => {
  const s = single(.5);
  drop(s);
  run(s, a => a.phase === 'slip');
  assert.equal(s.held, null);
  assert.ok(s.toys[0].y > 0);
  finish(s);
  assert.equal(s.won, 0);
  const miss = single(1.1);
  drop(miss);
  finish(miss);
  assert.equal(miss.won, 0);
  assert.equal(miss.toys.length, 1);
});
test('a close graze moves a plush without guaranteeing a win', () => {
  const s = single(.8);
  drop(s);
  finish(s);
  assert.equal(s.won, 0);
  assert.ok(Math.hypot(s.toys[0].x, s.toys[0].z) > .005);
});
test('a player can empty a pile, with no permanently unreachable prizes', () => {
  const s = start(1);
  for (let i = 0; i < total; i++) {
    const t = [...s.toys].sort((a,b) => b.y-a.y)[0];
    s.x = t.x;
    s.z = t.z;
    drop(s);
    finish(s);
    assert.equal(s.won, i+1);
  }
  assert.equal(s.phase, 'complete');
  assert.equal(s.toys.length, 0);
  assert.equal(start(1).toys.length, total);
});
test('joystick movement remains bounded', () => {
  const s = start(1);
  for(let i=0;i<300;i++)step(s,1/120,-1,1);
  assert.equal(s.x,-2.6);
  assert.equal(s.z,1.8);
});
