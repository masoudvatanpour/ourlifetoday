import {
  create,
  rating,
  step,
  act,
  target,
  guests,
  treats,
  shifts,
  trails,
  distance,
} from './quest.js';
const $ = (selector) => document.querySelector(selector);
const cafe = document.documentElement.dataset.game === 'guinea',
  names = cafe ? shifts : trails;
let canvas = $('canvas');
const pad = $('.dpad'),
  menu = $('dialog'),
  marker = $('#marker'),
  motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
function reducedMotion() {
  return motionQuery.matches;
}
let s = create(cafe, 0),
  view,
  plan = false,
  yaw = cafe ? 0 : 0.24,
  last = 0,
  stick = null,
  drag = null,
  notice = '',
  until = 0,
  raf;
const keys = new Set(),
  best = [];
let sound = false,
  audio;
function chime(progress) {
  if (!sound || !audio) return;
  const when = audio.currentTime;
  for (const [i, hz] of (progress ? [523, 659, 784] : [440, 660]).entries()) {
    const note = audio.createOscillator(),
      volume = audio.createGain();
    note.frequency.value = hz;
    const start = when + i * 0.075;
    volume.gain.setValueAtTime(0.055, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    note.connect(volume).connect(audio.destination);
    note.start(start);
    note.stop(start + 0.33);
  }
}
const audioButton = document.createElement('button');
audioButton.textContent = 'Sound off';
audioButton.setAttribute('aria-pressed', 'false');
audioButton.onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  sound = !sound;
  audioButton.setAttribute('aria-pressed', String(sound));
  audioButton.textContent = sound ? 'Sound on' : 'Sound off';
  chime(false);
};
if (window.AudioContext) menu.append(audioButton);
const axes = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const arrows = {
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
};
const overlay = document.createElement('canvas');
canvas.after(overlay);
const ctx = overlay.getContext('2d');
function mapMode(on) {
  plan = on || !view;
  overlay.hidden = !plan;
  canvas.hidden = plan;
  overlay.setAttribute('role', 'img');
  overlay.setAttribute(
    'aria-label',
    'Overhead map. You are the dark circle. Follow the gold ring.',
  );
  $('#map').hidden = !view;
  $('#map').setAttribute('aria-pressed', String(plan));
  const motionNote = $('#motion-note');
  if (motionNote) motionNote.hidden = !(plan && reducedMotion());
  resetInput();
}
function drawMap(goal) {
  const w = overlay.clientWidth,
    h = overlay.clientHeight;
  if (overlay.width !== w * 2 || overlay.height !== h * 2) {
    overlay.width = w * 2;
    overlay.height = h * 2;
  }
  const scale = Math.min(w - 26, h - 132) / (s.radius * 2 + 3),
    cx = w / 2,
    cy = h / 2 + 32;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = cafe ? '#593547' : '#14758b';
  ctx.fillRect(0, 0, w, h);
  function dot(p, r, c, label) {
    const x = cx + p.x * scale,
      y = cy + p.z * scale;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, r * scale), 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
    if (label) {
      ctx.fillStyle = '#112330';
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText(label, x, y + 4);
    }
  }
  dot({ x: 0, z: 0 }, s.radius + 0.6, cafe ? '#edc295' : '#91c56a');
  if (goal) dot(goal, cafe ? 1.84 : 1, '#ffe359');
  s.blocks.forEach((p, i) =>
    dot(
      p,
      p.r,
      cafe ? '#fff4df' : '#44666a',
      cafe ? treats[i] || guests[i - 3] : '',
    ),
  );
  s.eggs?.forEach((p) => dot(p, 0.52, '#fff7d9'));
  dot(s.hero, 0.66 + s.y * 0.25, '#152438');
  dot(s.hero, 0.23, 'white');
}
function resetInput() {
  keys.clear();
  stick = drag = null;
}
function start(i) {
  s = create(cafe, i);
  yaw = cafe ? 0 : 0.24;
  notice = '';
  menu.close();
  resetInput();
  last = performance.now();
  kick();
}
function pause() {
  if (menu.open) return;
  resetInput();
  if (s.done) best[s.level] = Math.max(best[s.level] || 0, rating(s));
  $('#title').textContent = s.done
    ? cafe
      ? 'Shift complete!'
      : 'All eggs found!'
    : 'Paused';
  $('#help').textContent = s.done
    ? '★'.repeat(rating(s)) +
      ' · ' +
      names[s.level] +
      ' · ' +
      s.total +
      (cafe ? ' served' : ' eggs') +
      ' in ' +
      Math.ceil(s.elapsed) +
      's'
    : (cafe
        ? 'Take the marked vegetable to the waiting guest. Use Space to pick up and serve.'
        : 'Walk into eggs to collect them. Use Space to jump over rocks.') +
      ' Move with the pad, WASD or arrows. Drag to look around, or use Q and E. M opens the map.';
  $('nav').replaceChildren(
    ...names.map((n, i) => {
      const b = document.createElement('button');
      b.textContent = i + 1 + (best[i] ? ' ' + '★'.repeat(best[i]) : '');
      b.title = n;
      b.setAttribute('aria-label', 'Play ' + n);
      b.setAttribute('aria-current', String(i === s.level));
      b.onclick = () => start(i);
      return b;
    }),
  );
  $('#resume').textContent = s.done
    ? s.level + 1 === names.length
      ? 'Play again'
      : 'Next ' + (cafe ? 'shift' : 'level')
    : 'Resume';
  menu.showModal();
  $('#resume').focus();
}
$('#resume').onclick = () => {
  if (s.done) start((s.level + 1) % names.length);
  else {
    menu.close();
    last = performance.now();
    kick();
  }
};
$('#retry').onclick = () => start(s.level);
menu.oncancel = (e) => {
  if (s.done) e.preventDefault();
};
$('#stage').onclick = $('#pause').onclick = pause;
$('#map').onclick = () => mapMode(!plan);
function action() {
  if (menu.open) return;
  const count = s.score,
    held = s.held;
  notice = act(s) || '';
  if (s.score > count || s.held !== held) chime(s.score > count);
  if (s.score > count) notice = guests[count % 2] + ' loved it!';
  until = s.elapsed + 1.45;
  if (s.done) {
    $('#score').textContent = s.total + ' / ' + s.total + ' served';
    pause();
  }
}
$('#act').onclick = action;
for (const b of pad.children)
  b.onclick = (e) => {
    if (e.detail === 0) {
      const [x, z] = axes[b.className];
      stick = { x, z, expires: s.elapsed + 0.19 };
    }
  };
function readPad(e) {
  const r = pad.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5,
    z = (e.clientY - r.top) / r.height - 0.5;
  const mag = Math.hypot(x, z);
  stick = {
    id: e.pointerId,
    x: mag < 0.09 ? 0 : x / mag,
    z: mag < 0.09 ? 0 : z / mag,
  };
}
pad.onpointerdown = (e) => {
  e.preventDefault();
  pad.setPointerCapture(e.pointerId);
  readPad(e);
};
pad.onpointermove = (e) => {
  if (e.pointerId === stick?.id) readPad(e);
};
pad.onlostpointercapture =
  pad.onpointercancel =
  pad.onpointerup =
    (e) => {
      if (e.pointerId === stick?.id) stick = null;
    };
function bindCanvas() {
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX };
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId === drag?.id) {
      yaw -= (e.clientX - drag.x) * 0.009;
      drag.x = e.clientX;
    }
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      () => (drag = null);
  canvas.addEventListener('webglcontextlost', fallback, { once: true });
}
window.onkeydown = (e) => {
  const k = e.key.toLowerCase();
  if (menu.open) {
    if (k === 'p' && !s.done) menu.close();
    return;
  }
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  if (arrows[k] || k === 'q' || k === 'e') {
    keys.add(arrows[k] || k);
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (k === 'p') pause();
  if (k === 'm') mapMode(!plan);
  if (k === 'r') start(s.level);
  if (k === ' ' && !e.target.closest('button:focus-visible,a:focus-visible')) {
    e.preventDefault();
    action();
  }
};
window.onkeyup = (e) =>
  keys.delete(arrows[e.key.toLowerCase()] || e.key.toLowerCase());
window.onblur = resetInput;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
function hud(goal, pos, a) {
  const label = cafe
    ? s.held < 0
      ? treats[s.orders[s.score]]
      : guests[s.score % 2]
    : 'Egg';
  function write(id, value) {
    if ($(id).textContent !== value) $(id).textContent = value;
  }
  write(
    '#level',
    (cafe ? 'Shift ' : 'Level ') + (s.level + 1) + ' / ' + names.length,
  );
  write('#name', names[s.level]);
  write('#score', s.score + ' / ' + s.total + (cafe ? ' served' : ' eggs'));
  if (cafe) $('#act').classList.toggle('ready', distance(s.hero, goal) < 2.65);
  write('#act', cafe ? (s.held < 0 ? 'Pick up' : 'Serve') : 'Jump');
  write(
    '#goal',
    notice && s.elapsed < until
      ? notice
      : cafe
        ? s.held < 0
          ? 'Pick up ' + label.toLowerCase() + ' for ' + guests[s.score % 2]
          : 'Serve ' + label + ' the ' + treats[s.held].toLowerCase()
        : 'Collect every spotted egg',
  );
  marker.hidden = !pos;
  if (!pos) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const dir = Math.atan2(goal.x - s.hero.x, s.hero.z - goal.z) + a;
  const off =
    pos.behind || pos.x < 54 || pos.x > w - 54 || pos.y < 0 || pos.y > h - 72;
  if (!off) pos.y = Math.max(pos.y, w >= 760 ? 86 : 123);
  if (off) {
    pos.x = w / 2 + Math.sin(dir) * (w / 2 - 60);
    pos.y = h / 2 + 24 - Math.cos(dir) * (h / 2 - 100);
  }
  if (w < 540 && pos.y > h - 184) pos.y = h - 184;
  marker.style.left = pos.x + 'px';
  marker.style.top = pos.y + 'px';
  marker.textContent =
    (off
      ? '↑↗→↘↓↙←↖'[((Math.round((dir * 4) / Math.PI) % 8) + 8) % 8] + ' '
      : '') +
    label +
    ' · ' +
    Math.ceil(distance(goal, s.hero)) +
    'm';
}
function kick() {
  if (!raf && !menu.open && !document.hidden) raf = requestAnimationFrame(frame);
}
function frame(now) {
  raf = 0;
  if (menu.open || document.hidden) {
    last = now;
    return;
  }
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (stick?.expires <= s.elapsed) stick = null;
  let x = stick?.x || 0,
    z = stick?.z || 0;
  for (const k of keys)
    if (axes[k]) {
      x += axes[k][0];
      z += axes[k][1];
    }
  if (!plan) yaw += (keys.has('q') - keys.has('e')) * dt * 2.2;
  const a = plan ? 0 : yaw,
    dx = x * Math.cos(a) + z * Math.sin(a),
    dz = z * Math.cos(a) - x * Math.sin(a);
  const previous = s.score;
  step(s, dx, dz, dt);
  if (previous < s.score) chime(true);
  if (s.done) {
    $('#score').textContent = s.total + ' / ' + s.total + ' eggs';
    pause();
    return;
  }
  const goal = target(s);
  let pos;
  if (plan) drawMap(goal);
  else
    try {
      pos = view.draw({
        state: s,
        goal,
        yaw,
        moving: dx || dz ? Math.atan2(dx, dz) : null,
        dt,
        reduced: reducedMotion(),
      });
    } catch (error) {
      console.warn(error);
      fallback();
    }
  hud(goal, pos, a);
}
function fallback() {
  view?.dispose();
  view = null;
  mapMode(true);
}
async function init() {
  try {
    const { renderer } = await import('./world.js');
    view = renderer(canvas);
    bindCanvas();
    mapMode(reducedMotion());
  } catch {
    fallback();
  }
  kick();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    last = performance.now();
    kick();
  }
});
motionQuery.addEventListener('change', () => {
  if (reducedMotion()) mapMode(true);
});
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) {
    cancelAnimationFrame(raf);
    view?.dispose();
    audio?.close();
  }
});
init();
