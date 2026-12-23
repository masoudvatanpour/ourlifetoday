import { $, clamp, dialog, label, sheet, startScene, unlock, hit, reduced } from '../play.js';
import { start, target, routes, advance } from './course.js';
const held = new Map(),
  best = [];
let s, dirty;
function clear() {
  held.clear();
  for (const id of ['left', 'right']) $(id).classList.remove('held');
}
function reset(index = s?.index || 0) {
  sheet.close();
  clear();
  s = start(index);
  label('sail', 'Set sail');
  label('status', s.name + ' · Pass between the buoys');
  dirty();
}
function courses() {
  dialog(
    'Choose a course',
    '',
    routes
      .map((r, i) => [r.name + ' · ' + r.marks.length + ' gates', () => reset(i), i === s.index ? 'hot' : ''])
      .concat([['Back', pause]]),
    pause,
  );
}
function pause() {
  clear();
  dialog(
    s.name,
    'Steer with ← → or A and D. Use Space to start or slow down. Turn across the wind to regain speed.',
    [
      [
        'Resume',
        () => {
          sheet.close();
          dirty();
        },
        'hot',
      ],
      ['Courses', courses],
      ['Restart', () => reset()],
    ],
    () => sheet.close(),
  );
}
function sail() {
  if (sheet.open) return;
  unlock();
  if (s.launched) s.reef = !s.reef;
  s.launched = true;
  label('sail', s.reef ? 'Full sail' : 'Slow down');
  dirty();
}
function change(id, key) {
  if (key) {
    if (!s.launched) sail();
    held.set(id, key);
  } else held.delete(id);
  for (const k of ['left', 'right']) $(k).classList.toggle('held', [...held.values()].includes(k));
}
function setup(redraw) {
  dirty = redraw;
  reset();
  for (const key of ['left', 'right']) {
    const el = $(key);
    el.onpointerdown = (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      change(e.pointerId, key);
    };
    el.onpointerup = el.onlostpointercapture = el.onpointercancel = (e) => change(e.pointerId);
    el.oncontextmenu = (e) => e.preventDefault();
    el.onclick = (e) => {
      if (!e.detail) {
        change('press', key);
        setTimeout(() => change('press'), 190);
      }
    };
  }
  $('sail').onclick = sail;
  const directions = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (sheet.open || e.metaKey || e.altKey || e.ctrlKey) return;
    if (directions[e.code]) {
      e.preventDefault();
      change(e.code, directions[e.code]);
    } else if (e.code === 'Space' && (!e.target.closest('a,button') || e.target.id === 'sail')) {
      e.preventDefault();
      if (!e.repeat) sail();
    }
  });
  addEventListener('keyup', (e) => change(e.code));
}
function step(dt) {
  const keys = [...held.values()],
    k = s.k;
  advance(s, dt, +keys.includes('right') - keys.includes('left'));
  if (s.k > k) {
    hit(s.done ? 1500 : 990, 0.07, 0.45);
    s.flash = s.t + 0.9;
  }
  label('primary', s.k + ' / ' + s.gates.length);
  label('secondary', s.time.toFixed(1) + 's · ' + Math.round(s.speed * 1.944) + ' kn');
  $('compass').lastElementChild.style.transform = 'rotate(' + (s.wind - s.a) + 'rad)';
  if (s.launched)
    label(
      'status',
      s.done
        ? 'Finish!'
        : s.t < s.flash
          ? 'Gate cleared!'
          : s.reef
            ? 'Slow sail'
            : Math.cos(s.wind - s.a) < -0.79
              ? 'Turn across the wind'
              : '',
    );
  $('way').hidden = s.done;
  if (s.done) {
    const pb = s.time < (best[s.index] || Infinity);
    if (pb) best[s.index] = s.time;
    dialog(
      'Finish!',
      s.name + ' · ' + s.time.toFixed(1) + ' seconds' + (pb ? ' · Best this session' : ''),
      [
        ['Next course', () => reset((s.index + 1) % routes.length), 'hot'],
        ['Race again', () => reset()],
        ['Courses', courses],
      ],
      () => reset(),
    );
  }
  return { s, g: target(s), marker };
}
function marker(x, y, g) {
  const off = x < 0.1 || x > 0.9 || Math.abs(g.angle) > 1.1;
  label('way', (off && g.angle < 0 ? '◀ ' : '') + Math.round(g.d) + ' m' + (off && g.angle > 0 ? ' ▶' : ''));
  const w = innerWidth,
    h = innerHeight;
  $('way').style.left = clamp(off ? (g.angle < 0 ? 0 : 1) : x, 50 / w, 1 - 50 / w) * 100 + '%';
  $('way').style.top = clamp(off ? 0.38 : y, Math.max(68, x > 0.72 ? 142 : 68) / h, 0.61) * 100 + '%';
}
function flat(canvas) {
  const c = canvas.getContext('2d');
  let w, h;
  function size() {
    w = canvas.width = canvas.clientWidth * 2;
    h = canvas.height = canvas.clientHeight * 2;
  }
  size();
  function draw({ s, g, marker }) {
    const f = Math.min(h / 84, w / 38),
      a = Math.cos(s.a),
      b = Math.sin(s.a);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#12618e');
    sky.addColorStop(1, '#14bfb7');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff50';
    for (let j = 0; j < 100; j++)
      c.fillRect((j * 19.35 * f + w * 9 - s.x * f) % w, (j * 6.2 * f + h * 9 - s.z * f) % h, 12, 3);
    c.save();
    c.translate(w / 2, h * 0.64);
    c.scale(f, f);
    for (const [i, q] of s.gates.entries()) {
      const x = (q.x - s.x) * a + (q.z - s.z) * b,
        z = -(q.x - s.x) * b + (q.z - s.z) * a;
      c.save();
      c.translate(x, z);
      c.rotate(Math.atan2(q.dz, q.dx) - s.a);
      c.fillStyle = i === s.k ? '#ffe256' : '#86dadd';
      c.fillRect(-q.width, -0.11, q.width * 2, 0.22);
      for (const j of [-1, 1]) {
        c.beginPath();
        c.arc(j * q.width, 0, 0.97, 0, 7);
        c.fill();
        c.strokeStyle = 'white';
        c.lineWidth = 0.22;
        c.stroke();
      }
      c.restore();
      if (i === s.k) marker(0.5 + (x * f) / w, 0.64 + ((z - 2) * f) / h - 45 / innerHeight, g);
    }
    c.scale(1.65, 1.65);
    c.fillStyle = 'white';
    c.beginPath();
    c.moveTo(0, -4);
    c.quadraticCurveTo(2, 0, 1, 3);
    c.lineTo(-1, 3);
    c.quadraticCurveTo(-2, 0, 0, -4);
    c.fill();
    c.fillStyle = '#f80';
    c.beginPath();
    c.moveTo(0, -2);
    c.lineTo(2, 1.5);
    c.lineTo(0, 1.5);
    c.fill();
    c.restore();
  }
  return { size, draw };
}
startScene(new URL('./view.js', import.meta.url).href, flat, {
  setup,
  reset,
  pause,
  step,
  active: () => (s.launched && !s.done) || (!reduced.matches && !s.done),
});
