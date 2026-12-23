export const trails = [
  'Palm Cove',
  'Fern Falls',
  'Amber Bay',
  'Blue Lagoon',
  'Coral Key',
  'Jade Hills',
  'Sunset Isle',
  'Star Peak',
];
export const shifts = ['Brunch', 'Lunch rush', 'Supper'];
export const treats = ['Carrot', 'Lettuce', 'Tomato'];
export const guests = ['Pebble', 'Biscuit'];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (x, z, r = 0) => ({ x, z, r });
export function create(cafe, level) {
  const s = {
    cafe,
    level,
    hero: point(0, cafe ? 3 : 6),
    radius: cafe ? 8 : 12,
    score: 0,
    held: -1,
    y: 0,
    vy: 0,
    elapsed: 0,
    started: false,
    done: false,
  };
  if (cafe) {
    s.stalls = [-4, 0, 4].map((x) => point(x, -5, 1.35));
    s.tables = [point(-4, 2, 1.35), point(4, 2, 1.35)];
    s.blocks = [...s.stalls, ...s.tables];
    s.orders = [
      [1, 0, 2],
      [2, 0, 1, 2, 1],
      [0, 2, 1, 0, 1, 2, 0],
    ][level];
    s.total = s.orders.length;
  } else {
    s.blocks = Array.from({ length: 5 + level }, (_, i) => {
      const a = i * 2.4 + level * 0.7,
        r = 4 + (i % 3) * 2.6;
      return point(Math.sin(a) * r, Math.cos(a) * r, 1.1);
    }).filter((p) => distance(p, s.hero) > 2 && Math.abs(p.x) > 1.4);
    s.eggs = [point(0, 1)];
    for (let i = 0; s.eggs.length < 3 + level; i++) {
      const a = i * 2.4 + level,
        r = 6 + (i % 3) * 2;
      const p = point(Math.sin(a) * r, Math.cos(a) * r);
      if ([...s.blocks, ...s.eggs, s.hero].every((q) => distance(q, p) > 2.5))
        s.eggs.push(p);
    }
    s.total = s.eggs.length;
  }
  return s;
}
export function target(s) {
  if (s.done) return null;
  if (s.cafe)
    return s.held < 0 ? s.stalls[s.orders[s.score]] : s.tables[s.score % 2];
  return s.eggs.reduce((a, b) =>
    distance(s.hero, a) < distance(s.hero, b) ? a : b,
  );
}
export function act(s) {
  if (s.done) return;
  s.started = true;
  if (!s.cafe) {
    if (!s.y) s.vy = 6.2;
    return;
  }
  const i =
    distance(s.hero, s.stalls[s.orders[s.score]]) < 2.65
      ? s.orders[s.score]
      : s.stalls.findIndex((p) => distance(s.hero, p) < 2.65);
  if (i >= 0) {
    if (i !== s.orders[s.score])
      return 'Try the ' + treats[s.orders[s.score]].toLowerCase() + ' stand';
    s.held = i;
    return;
  }
  if (s.held < 0) return 'Visit the marked stand first';
  if (distance(s.hero, target(s)) >= 2.65)
    return 'Find ' + guests[s.score % 2] + '’s table';
  s.held = -1;
  s.done = ++s.score === s.total;
}
export function step(s, dx, dz, dt) {
  if (s.done) return;
  if (dx || dz || s.vy) s.started = true;
  if (s.started) s.elapsed += dt;
  s.vy -= 15 * dt;
  s.y = Math.max(0, s.y + s.vy * dt);
  if (!s.y) s.vy = 0;
  const h = s.hero;
  const speed = ((s.cafe ? 4.6 : 5.6) * dt) / Math.max(1, Math.hypot(dx, dz));
  h.x += dx * speed;
  h.z += dz * speed;
  for (const p of s.blocks) {
    const d = distance(h, p);
    if (d < p.r && s.y < 0.75 && d > 0) {
      h.x = p.x + ((h.x - p.x) * p.r) / d;
      h.z = p.z + ((h.z - p.z) * p.r) / d;
    }
  }
  const k = Math.max(1, Math.hypot(h.x, h.z) / s.radius);
  h.x /= k;
  h.z /= k;
  if (!s.cafe) {
    s.eggs = s.eggs.filter((p) => distance(p, h) > 1.26);
    s.score = s.total - s.eggs.length;
    s.done = !s.eggs.length;
  }
}

export function rating(s) {
  const par = s.total * (s.cafe ? 7 : 3.4);
  return s.elapsed <= par ? 3 : s.elapsed <= par * 1.6 ? 2 : 1;
}
