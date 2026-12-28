const clamp = (v, b) => Math.max(-b, Math.min(v, b));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const chute = { x: -2.4, z: 1.65 };
export const rest = 3.84;
export const kinds = ['bear', 'bunny', 'panda', 'kitten'];
export function start() {
  const toys = Array.from({ length: 12 }, (_, i) => ({
    x: ((i % 4) - 1.5) * 1.6,
    z: (Math.floor(i / 4) - 1) * 1.65,
    kind: kinds[(i + Math.floor(i / 4)) % 4],
    id: i,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    squeeze: 0,
    tilt: 0,
  })).filter((t) => t.id !== 8);
  return { toys, x: 0, z: 0, y: rest, vx: 0, vz: 0, grip: 0, phase: 'aim', time: 0, tries: 0, won: 0 };
}
export function nearest(s) {
  const toy = s.toys.reduce((a, b) => (distance(a, s) < distance(b, s) ? a : b));
  return { toy, d: distance(toy, s) };
}
function phase(s, name) {
  s.phase = name;
  s.time = 0;
}
export function drop(s) {
  if (s.phase !== 'aim') return;
  s.tries++;
  s.collected = false;
  s.vx = s.vz = 0;
  phase(s, 'lower');
}
function settle(s, h) {
  const free = s.toys.filter((t) => t !== s.held);
  for (const t of free) {
    t.x += t.vx * h;
    t.z += t.vz * h;
    t.vx *= Math.exp(-4 * h);
    t.vz *= Math.exp(-4 * h);
    t.vy -= 12 * h;
    t.y += t.vy * h;
    if (t.y < 0) {
      t.y = 0;
      if (t.vy < -0.4) t.squeeze = -Math.min(0.26, -t.vy * 0.055);
      t.vy = t.vy < -0.4 ? -t.vy * 0.24 : 0;
    }
    t.squeeze *= Math.exp(-9 * h);
    t.tilt *= Math.exp(-6 * h);
  }
  for (const a of free) {
    for (const b of [...free, chute]) {
      const d = distance(a, b);
      if (d >= 1.39 || !d) continue;
      const push = ((1.39 - d) * (b === chute ? 1 : 0.5)) / d;
      a.x += (a.x - b.x) * push;
      a.z += (a.z - b.z) * push;
    }
    a.x = clamp(a.x, 2.48);
    a.z = clamp(a.z, 1.74);
  }
}
export function step(s, h, dx = 0, dz = 0) {
  settle(s, h);
  s.time += h;
  const t = s.held;
  switch (s.phase) {
    case 'aim': {
      const k = 1 - Math.exp(-19 * h),
        speed = 2.65 / Math.max(1, Math.hypot(dx, dz));
      s.vx += (dx * speed - s.vx) * k;
      s.vz += (dz * speed - s.vz) * k;
      s.x = clamp(s.x + s.vx * h, 2.6);
      s.z = clamp(s.z + s.vz * h, 1.8);
      break;
    }
    case 'lower':
      s.y = Math.max(1.51, s.y - h * 2.55);
      if (s.y === 1.51) {
        const { toy, d } = nearest(s);
        s.offset = d;
        if (d < 0.68) s.held = toy;
        else if (d < 1.36) {
          toy.vx = (toy.x - s.x) * 1.55;
          toy.vz = (toy.z - s.z) * 1.55;
          toy.tilt = toy.vx * 0.2;
          toy.squeeze = -0.14;
        }
        phase(s, 'close');
      }
      break;
    case 'close':
      s.grip = Math.min(t ? 0.78 : 1, s.time * 2);
      if (s.time > 0.5) phase(s, 'lift');
      break;
    case 'lift':
      s.y = Math.min(rest, s.y + h * 2.22);
      if (t && s.offset > 0.46 && s.y > 2 + (0.68 - s.offset) * 4) {
        t.vy = 0.48;
        t.vx = (t.x - s.x) * 3;
        t.vz = (t.z - s.z) * 3;
        s.held = null;
        phase(s, 'slip');
      } else if (s.y === rest) phase(s, t ? 'carry' : 'reset');
      break;
    case 'slip':
      s.y = Math.min(rest, s.y + h * 2.22);
      if (s.y === rest) phase(s, 'reset');
      break;
    case 'carry': {
      const d = distance(s, chute),
        k = Math.min(1, (h * 2.9) / d);
      s.x += (chute.x - s.x) * k;
      s.z += (chute.z - s.z) * k;
      if (k === 1) phase(s, 'release');
      break;
    }
    case 'release':
      s.grip = Math.max(0, s.grip - h * 3);
      if (!s.grip) phase(s, 'fall');
      break;
    case 'fall':
      t.vy -= 12 * h;
      t.y += t.vy * h;
      t.squeeze *= Math.exp(-10 * h);
      if (t.y < -1.5) {
        s.toys = s.toys.filter((a) => a !== t);
        s.held = null;
        s.won++;
        s.collected = true;
        phase(s, s.toys.length ? 'reset' : 'complete');
      }
      break;
    case 'reset':
      s.grip = Math.max(0, s.grip - h * 3);
      if (s.time > 0.42) phase(s, 'aim');
  }
  // A damped horizontal spring lets the hanging prize lag behind the carriage.
  if (t && t === s.held && !['fall', 'complete'].includes(s.phase)) {
    t.squeeze = s.grip * 0.23;
    t.y = s.y - 1.51;
    const pull = s.phase === 'close' ? 36 : 105;
    t.vx += ((s.x - t.x) * pull - 13 * t.vx) * h;
    t.vz += ((s.z - t.z) * pull - 13 * t.vz) * h;
    t.x += t.vx * h;
    t.z += t.vz * h;
    t.tilt = clamp((t.x - s.x) * 0.62, 0.28);
  }
}
