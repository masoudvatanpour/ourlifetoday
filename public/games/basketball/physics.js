// SI units. Shooter looks down -Z. Hoop stays at the origin in world space.
export const height = 3.05,
  rim = 0.238,
  radius = 0.12;
export const spots = [
  [0, 4.1],
  [-0.89, 4.65],
  [1.24, 5.18],
  [-1.76, 5.82],
  [0.32, 6.55],
];
export function release(index, power, side) {
  const [x, z] = spots[index],
    duration = 1.18 + index * 0.064;
  return {
    x,
    y: 1.46,
    z,
    vx: (-x + side) / duration,
    vz: (-z * power) / duration,
    vy: (height - 1.46) / duration + 4.905 * duration,
    t: 0,
    hit: false,
    bank: false,
    scored: false,
    done: false,
    net: 0,
    miss: '',
  };
}
export function at(b, t) {
  return [b.x + b.vx * t, b.y + b.vy * t - 4.905 * t * t, b.z + b.vz * t];
}
export function advance(b, dt, fx = () => {}) {
  // Substep to keep fast shots from tunnelling through the thin torus.
  const n = Math.ceil(dt * 240),
    h = dt / n;
  for (let i = 0; i < n && !b.done; i++) {
    const y = b.y;
    b.t += h;
    b.net = Math.max(0, b.net - h);
    b.x += b.vx * h;
    b.y += b.vy * h - 4.905 * h * h;
    b.z += b.vz * h;
    b.vy -= 9.81 * h;
    if (b.vz < 0 && b.z < -0.395 + radius && b.z > -0.405 && b.y > 2.81 && b.y < 4.11 && Math.abs(b.x) < 1.02) {
      b.z = -0.395 + radius;
      b.vz *= -0.59;
      b.vy *= 0.93;
      b.bank = true;
      fx('glass');
    }
    const r = Math.hypot(b.x, b.z) || 1e-7,
      d = Math.hypot(r - rim, b.y - height);
    if (d < radius + 0.012 && d > 0 && !b.scored) {
      const x = ((r - rim) * b.x) / r / d,
        z = ((r - rim) * b.z) / r / d,
        n = (b.y - height) / d;
      const impulse = b.vx * x + b.vz * z + b.vy * n;
      if (impulse < 0) {
        b.vx -= 1.59 * impulse * x;
        b.vz -= 1.59 * impulse * z;
        b.vy -= 1.59 * impulse * n;
        if (!b.hit) fx('rim');
        b.hit = true;
      }
      b.x += x * (radius + 0.012 - d);
      b.y += n * (radius + 0.012 - d);
      b.z += z * (radius + 0.012 - d);
    }
    if (y >= height && b.y < height && !b.scored) {
      if (r < rim - radius + 0.002) {
        b.scored = true;
        b.net = 0.85;
        b.vx *= 0.23;
        b.vz *= 0.23;
        b.vy *= 0.83;
        fx('swish');
      } else b.miss = Math.abs(b.x) > 0.22 ? (b.x < 0 ? 'Left' : 'Right') : b.z > 0 ? 'Short' : 'Long';
    }
    if (b.y < radius && b.vy < 0) {
      b.y = radius;
      b.vy *= -0.55;
      fx('bounce');
      b.floor ??= b.t;
    }
    if (b.t > 3.8 || b.t - b.floor > 0.35 || (b.scored && b.y < 0.68)) b.done = true;
  }
}
