// Headings increase clockwise from north (-Z). All distances are metres.
export const routes = [
  {
    name: 'Lagoon',
    wind: 1.06,
    marks: [
      [0, -32],
      [22, -79],
      [-9, -124],
      [13, -166],
      [3, -210],
    ],
  },
  {
    name: 'Headland',
    wind: -1.16,
    marks: [
      [0, -40],
      [-46, -80],
      [-48, -143],
      [14, -153],
      [46, -92],
      [24, -42],
    ],
  },
  {
    name: 'Islands',
    wind: 2.32,
    marks: [
      [0, -42],
      [47, -91],
      [34, -143],
      [-28, -172],
      [-66, -128],
      [-29, -83],
      [-52, -24],
      [7, 2],
    ],
  },
];
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function start(index) {
  const { name, wind, marks } = routes[index];
  const gates = marks.map(([x, z], i) => {
    const [u, v] = marks[i - 1] || [0, 0];
    const a = Math.atan2(x - u, v - z);
    return { x, z, dx: Math.cos(a), dz: Math.sin(a), width: 5.4 - index * 0.8 };
  });
  return {
    index,
    gates,
    name,
    wind,
    x: 0,
    z: 0,
    a: 0,
    speed: 0,
    rudder: 0,
    k: 0,
    time: 0,
    t: 0,
    launched: false,
    reef: false,
    done: false,
  };
}
export function target(s) {
  const g = s.gates[s.k];
  if (!g) return;
  const x = g.x - s.x,
    z = g.z - s.z;
  return { ...g, d: Math.hypot(x, z), angle: wrap(Math.atan2(x, -z) - s.a) };
}
export function advance(s, dt, steer) {
  if (s.done) return;
  s.t += dt;
  if (!s.launched) return;
  s.time += dt;
  s.rudder += (steer - s.rudder) * (1 - Math.exp(-7 * dt));
  s.a = wrap(s.a + s.rudder * dt * 1.54);
  s.wind = routes[s.index].wind + 0.25 * Math.sin(s.time * 0.25);
  const gust = Math.cos(s.wind - s.a);
  const speed = s.reef ? 1.4 : Math.min(10.8, 2.9 + 8.7 * (1 + gust)) * (1 - 0.14 * Math.abs(s.rudder));
  s.speed += (speed - s.speed) * (1 - Math.exp(-dt * (s.reef ? 2 : 1.05)));
  s.x += Math.sin(s.a) * s.speed * dt;
  s.z -= Math.cos(s.a) * s.speed * dt;
  // A forgiving line across the gate can also be crossed on the return tack.
  const { x, z, dx, dz, width } = s.gates[s.k];
  if (Math.abs((s.x - x) * dx + (s.z - z) * dz) < width && Math.abs((s.x - x) * dz - (s.z - z) * dx) < 1.05) {
    s.k++;
    s.done = s.k === s.gates.length;
  }
}
