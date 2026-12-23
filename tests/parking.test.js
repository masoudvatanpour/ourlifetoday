import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, levels, collides, parked, tick, travel, stars } from '../public/games/parking/drive.js';

function run(p, l, pedal, turn, frames, brake = false) {
  for (let i = 0; i < frames; i++) tick(p, l, { pedal, turn, brake }, 1 / 120);
}

// Real controls only. Each segment is [pedal, steering, simulation ticks].
const paths = [
  [[1, 0, 635]],
  [[-1, 0, 630]],
  [
    [1, 0, 305],
    [1, -1, 162],
    [1, 0, 330],
  ],
  [
    [1, 0, 176],
    [1, 1, 139],
    [1, 0, 151],
    [1, -1, 143],
    [1, 0, 445],
  ],
  [
    [-1, 0, 302],
    [-1, -1, 215],
    [-1, 0, 485],
  ],
  [
    [-1, -1, 136],
    [-1, 0, 168],
    [-1, 1, 256],
    [-1, 0, 35],
  ],
];
levels.forEach((level, i) =>
  test('Parking: clean route through ' + level.name, () => {
    const p = initial(level);
    assert.equal(collides(p, level), false);
    for (const segment of paths[i]) run(p, level, ...segment);
    assert.equal(p.won, false);
    run(p, level, 0, 0, 150);
    assert.equal(p.bumps, 0);
    assert.equal(p.won, true);
    const done = { ...p };
    run(p, level, 1, -1, 60);
    assert.deepEqual(p, done);
  }),
);

test('Parking: direction, corners, alignment and stopping all count', () => {
  const l = levels[0],
    g = l.goal;
  const p = { ...initial(l), x: g.x, z: g.z };
  assert.equal(parked(p, g), true);
  assert.equal(parked({ ...p, a: Math.PI }, g), false);
  assert.equal(parked({ ...p, a: 0.2 }, g), false);
  assert.equal(parked({ ...p, x: g.x + 0.55, a: 0.13 }, g), false);
  run(p, l, 0, 0, 40);
  assert.equal(p.won, false);
  run(p, l, 1, 0, 20);
  assert.equal(p.settled, 0);
});
test('Parking: no rotation while stationary, reverse steers around the rear axle', () => {
  const l = levels[0],
    p = initial(l);
  run(p, l, 0, 1, 150);
  assert.equal(p.a, 0);
  assert.ok(travel(p, 1, p.steer).a > 0);
  assert.ok(travel(p, -1, p.steer).a < 0);
  run(p, l, -1, 0, 70);
  assert.ok(p.v < 0);
  run(p, l, 1, 0, 180, true);
  assert.equal(p.v, 0);
});
test('Parking: curb stops a held pedal once and permits backing away', () => {
  const l = levels[0],
    p = initial(l);
  run(p, l, 1, 0, 1200);
  assert.equal(p.bumps, 1);
  assert.equal(collides(p, l), false);
  assert.equal(p.won, false);
  const z = p.z;
  run(p, l, -1, 0, 60);
  assert.ok(p.z > z);
  assert.equal(initial(l).bumps, 0);
});
test('Parking: every cone, planter and parked car blocks the player', () => {
  for (const l of levels)
    for (const b of l.blocks) {
      assert.equal(collides({ ...initial(l), x: b.x, z: b.z, a: 0.83 }, l), true);
    }
});

test('Parking: clean and centred runs earn the highest rating', () => {
  const g = levels[0].goal;
  const p = { ...initial(levels[0]), x: g.x, z: g.z };
  assert.equal(stars(p, g), 0);
  p.won = true;
  assert.equal(stars(p, g), 3);
  p.z += 0.51;
  assert.equal(stars(p, g), 2);
  p.bumps++;
  assert.equal(stars(p, g), 1);
});
test('Parking: proportional wheel, auto centering and reversed turn',()=>{
 const p=initial(levels[0]);
 run(p,levels[0],0,.5,45);
 assert.equal(p.steer,.3075);
 run(p,levels[0],-1,.5,35);assert.ok(p.a<0);
 run(p,levels[0],0,0,35);assert.equal(p.steer,0)
})
