// Metres, seconds and clockwise headings from north (-Z). Positions are body centres.
export const carWidth = 1.86,
  carLength = 4.36,
  wheelbase = 2.64;
export const lot = { x: 16, z: 13 };
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const quarter = Math.PI / 2;
const car = (x, z, a = 0, paint = 0) => ({ x, z, a, w: carWidth, l: carLength, paint, kind: 'car' });
const cone = (x, z) => ({ x, z, a: 0, w: 0.48, l: 0.48, kind: 'cone' });
const island = (x, z, w, l) => ({ x, z, a: 0, w, l, kind: 'island' });
const bay = (x, z, a = 0, w = 3.25, l = 5.9) => ({ x, z, a, w, l });
const lineup = (gap, z = -9.3) =>
  [-4, -3, -2, -1, 0, 1, 2, 3, 4]
    .filter((i) => i !== gap && i !== -3 && i !== 4)
    .map((i) => car(i * 3.25, z, i % 2 ? Math.PI : 0, (i + 5) % 6));
const south = [car(-13, 9.3, 0, 3), car(-9.75, 9.3, Math.PI, 1), car(9.75, 9.3, 0, 2), car(13, 9.3, 0, 5)];
export const levels = [
  {
    name: 'Marina',
    task: 'Drive into the marked bay',
    start: [0, 2, 0],
    goal: bay(0, -9.3),
    blocks: [...lineup(0), ...south, cone(-2.5, -3.5), cone(2.5, -3.5)],
  },
  {
    name: 'Back it in',
    task: 'Reverse into the marked bay',
    start: [3.25, 1, Math.PI],
    goal: bay(3.25, -9.3, Math.PI),
    reverse: true,
    blocks: [...lineup(1), ...south, island(-5, 1, 2.2, 6), cone(5.5, -4), cone(1, -4)],
  },
  {
    name: 'Left turn',
    task: 'Turn left into the bay',
    start: [-10, -0.4, quarter],
    goal: bay(3.25, -9.3),
    blocks: [...lineup(1), ...south, island(-5, 4, 7, 1.8), cone(7, -4), cone(7, -2)],
  },
  {
    name: 'The islands',
    task: 'Steer around the islands',
    start: [-8, 9, 0],
    goal: bay(6.5, -9.3, 0, 3),
    blocks: [
      ...lineup(2),
      ...south.filter((b) => b.x > 0),
      island(-9, -2.6, 9, 2.2),
      island(6.1, 4.8, 7, 2.2),
      cone(-3, -3),
      cone(1.5, 5),
    ],
  },
  {
    name: 'Reverse turn',
    task: 'Back around the corner',
    start: [9, 1, quarter],
    goal: bay(-3.25, -9.3, Math.PI, 3),
    reverse: true,
    blocks: [...lineup(-1), ...south, island(-10, -1, 3, 2), cone(-7, -3), cone(0, -4.6)],
  },
  {
    name: 'Curbside',
    task: 'Parallel park by the water',
    start: [8, -6.2, quarter],
    goal: bay(0, -10.7, quarter, 2.85, 6.75),
    reverse: true,
    parallel: true,
    blocks: [
      ...south,
      car(-5.9, -10.7, quarter, 1),
      car(5.9, -10.7, quarter, 2),
      car(-11.65, -10.7, quarter, 0),
      car(11.65, -10.7, quarter, 3),
      island(0, 0.8, 10, 2.2),
      cone(-6, 0.8),
      cone(6, 0.8),
    ],
  },
];
export function initial(level) {
  const [x, z, a] = level.start;
  return {
    x,
    z,
    a,
    w: carWidth,
    l: carLength,
    v: 0,
    steer: 0,
    spin: 0,
    bumps: 0,
    hit: 0,
    blocked: 0,
    gear: level.reverse ? -1 : 1,
    settled: 0,
    won: false,
    braking: false,
  };
}
export function local(p, b) {
  const x = p.x - b.x,
    z = p.z - b.z,
    c = Math.cos(b.a),
    s = Math.sin(b.a);
  return [x * c + z * s, x * s - z * c];
}
function extents(p, a) {
  const c = Math.abs(Math.cos(p.a - a)),
    s = Math.abs(Math.sin(p.a - a));
  return [(c * p.w + s * p.l) / 2, (s * p.w + c * p.l) / 2];
}
function separated(p, b) {
  const [x, z] = local(p, b),
    [w, l] = extents(p, b.a);
  return Math.abs(x) >= w + b.w / 2 || Math.abs(z) >= l + b.l / 2;
}
export function collides(p, level) {
  const [w, l] = extents(p, 0);
  if (Math.abs(p.x) + w > lot.x || Math.abs(p.z) + l > lot.z) return true;
  return level.blocks.some((b) => !separated(p, b) && !separated(b, p));
}
export function parked(p, goal) {
  const [x, z] = local(p, goal),
    [w, l] = extents(p, goal.a);
  return Math.abs(x) + w <= goal.w / 2 && Math.abs(z) + l <= goal.l / 2 && Math.cos(p.a - goal.a) > Math.cos(0.18);
}
export const distance = (p, b) => Math.hypot(p.x - b.x, p.z - b.z);
function approach(v, target, delta) {
  return v + clamp(target - v, -delta, delta);
}
// Integrate about the rear axle, so turning while reversing swings the nose out.
export function travel(p, d, steer) {
  const a = p.a + (d * Math.tan(steer)) / wheelbase,
    mid = (p.a + a) / 2;
  return {
    x: p.x + d * Math.sin(mid) + ((Math.sin(a) - Math.sin(p.a)) * wheelbase) / 2,
    z: p.z - d * Math.cos(mid) - ((Math.cos(a) - Math.cos(p.a)) * wheelbase) / 2,
    a,
  };
}
export function tick(p, level, input, dt) {
  if (p.won) return;
  p.hit = Math.max(0, p.hit - dt);
  const { turn, pedal, brake } = input;
  p.steer = approach(p.steer, turn * 0.615, dt * (turn ? 2.65 : 3.65));
  p.braking = brake || pedal * p.v < 0 || (!pedal && Math.abs(p.v) > 0.05);
  if (!pedal || Math.sign(pedal) !== p.blocked) p.blocked = 0;
  const limit = clamp((distance(p, level.goal) - 0.5) * 0.72, 1.12, pedal < 0 ? 3.4 : 5.3);
  const v = approach(p.v, p.braking ? 0 : pedal * limit, (p.braking ? 9 : 3.7) * dt);
  if (v && !p.blocked) {
    const next = travel(p, v * dt, p.steer);
    if (collides({ ...p, ...next }, level)) {
      p.v = 0;
      p.blocked = Math.sign(v);
      if (!p.hit) p.bumps++;
      p.hit = 1.05;
    } else {
      Object.assign(p, next);
      p.spin += (v * dt) / 0.35;
      p.v = v;
      p.gear = Math.sign(v);
    }
  } else p.v = 0;
  p.settled = !p.v && (!pedal || brake) && parked(p, level.goal) ? p.settled + dt : 0;
  p.won = p.settled >= 0.45;
}

// One star for parking, one for avoiding contact, one for centring the car.
export function stars(p, goal) {
  if (!p.won) return 0;
  if (p.bumps) return 1;
  return distance(p, goal) <= 0.4 ? 3 : 2;
}
