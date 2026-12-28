import { start, step, drop, nearest, chute } from './physics.js';
const el = (id) => document.getElementById(id);
const stick = el('stick'),
  button = el('drop'),
  pause = el('pause');
let canvas = document.querySelector('canvas'),
  state = start(),
  paused = false;
let sleeping = false;
function wake() {
  if (!sleeping || paused || document.hidden) return;
  sleeping = false;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
window.onresize = wake;
let pointer = null,
  x = 0,
  z = 0,
  frame,
  last = 0;
const keys = new Set();
function resetInput() {
  pointer = null;
  x = z = 0;
  keys.clear();
  stick.firstChild.style.transform = '';
}
function move(e) {
  if (pointer !== e.pointerId) return;
  const r = stick.getBoundingClientRect();
  const u = e.clientX - r.left - r.width / 2,
    v = e.clientY - r.top - r.height / 2;
  const d = Math.max(r.width * 0.32, Math.hypot(u, v));
  x = u / d;
  z = v / d;
  stick.firstChild.style.transform = 'translate(' + x * 49 + '%,' + z * 49 + '%)';
}
stick.onpointerdown = (e) => {
  if (pointer !== null || paused || state.phase !== 'aim') return;
  wake();
  pointer = e.pointerId;
  stick.setPointerCapture(pointer);
  move(e);
};
stick.onpointermove = move;
stick.onlostpointercapture =
  stick.onpointerup =
  stick.onpointercancel =
    (e) => {
      if (pointer === e.pointerId) resetInput();
    };
window.onblur = resetInput;
window.onkeydown = (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    keys.add(e.key);
    wake();
  } else if (e.code === 'Space' && ![pause, el('restart')].includes(e.target)) {
    e.preventDefault();
    if (!e.repeat) button.click();
  } else if (e.key === 'p' && !e.repeat) pause.click();
};
window.onkeyup = (e) => keys.delete(e.key);
button.onclick = () => {
  if (paused) return;
  resetInput();
  if (state.phase === 'complete') state = start();
  else drop(state);
  wake();
};
el('restart').onclick = () => {
  state = start();
  paused = false;
  sync();
};
pause.onclick = () => {
  paused = !paused;
  sync();
};
document.onvisibilitychange = sync;
function sync() {
  sleeping = false;
  cancelAnimationFrame(frame);
  resetInput();
  last = 0;
  pause.textContent = paused ? '▶' : 'II';
  pause.title = paused ? 'Resume' : 'Pause';
  pause.setAttribute('aria-label', pause.title + ' game');
  if (!document.hidden) frame = requestAnimationFrame(tick);
}
function plan(canvas) {
  const c = canvas.getContext('2d');
  canvas.width = 800;
  canvas.height = 640;
  canvas.style.objectFit = 'contain';
  return (s) => {
    c.clearRect(0, 0, 800, 640);
    function circle(a, r, color, fill = true) {
      c.beginPath();
      c.arc(400 + a.x * 100, 320 + a.z * 100, r, 0, 2 * Math.PI);
      c.lineWidth = 8;
      c.strokeStyle = color;
      c.fillStyle = color;
      if (fill) c.fill();
      else c.stroke();
    }
    circle(chute, 77, '#120e29');
    circle(chute, 77, '#8effff', false);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const a of s.toys) {
      circle(a, 65 - a.squeeze * 50, '#ffbad5');
      c.font = 86 + a.y * 9 + 'px sans-serif';
      c.fillStyle = '#35213c';
      c.fillText(
        { bear: '🐻', kitten: '🐱', bunny: '🐰', panda: '🐼' }[a.kind],
        400 + a.x * 100,
        320 + a.z * 100,
      );
    }
    circle(s, 49 + s.y * 9 - s.grip * 20, '#ffdc61', false);
  };
}
let render;
try {
  const { create } = await import('./view.js');
  render = create(canvas, state);
  render(state, false);
} catch {
  const fresh = canvas.cloneNode();
  canvas.replaceWith(fresh);
  canvas = fresh;
  render = plan(canvas);
}
function set(node, value) {
  if (node.textContent !== value) node.textContent = value;
}
function tick(now) {
  const s = state,
    key = (k) => Number(keys.has('Arrow' + k));
  let dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  while (!paused && dt > 0) {
    const h = Math.min(dt, 1 / 120);
    step(s, h, x + key('Right') - key('Left'), z + key('Down') - key('Up'));
    dt -= h;
  }
  const finished = s.phase === 'complete';
  const { toy, d } = finished ? {} : nearest(s);
  const locked = d <= 0.46;
  const hint = finished
    ? ''
    : locked
      ? 'Ready · ' + toy.kind
      : 'Move ' +
        [
          Math.abs(toy.x - s.x) > 0.28 ? (toy.x < s.x ? 'left' : 'right') : '',
          Math.abs(toy.z - s.z) > 0.28 ? (toy.z < s.z ? 'up' : 'down') : '',
        ]
          .filter(Boolean)
          .join(' and ') +
        ' for ' +
        toy.kind;
  const messages = {
    aim: hint,
    lower: 'Lowering…',
    close: 'Gripping…',
    lift: s.held ? 'Lifting…' : 'Missed it!',
    slip: 'It slipped!',
    carry: 'Got a ' + s.held?.kind + '!',
    release: 'Over the chute…',
    fall: 'Almost there!',
    reset: s.collected ? 'Prize collected!' : 'Try again',
    complete: 'All 11 rescued in ' + s.tries + ' drops!',
  };
  set(el('status'), paused ? 'Paused' : messages[s.phase]);
  set(el('score'), s.won + ' / 11');
  set(button, finished ? 'PLAY' : 'DROP');
  button.disabled = paused || (!finished && s.phase !== 'aim');
  render(s, locked);
  sleeping =
    finished ||
    (s.phase === 'aim' && s.time > 0.65 && !keys.size && !x && !z && Math.hypot(s.vx, s.vz) < 0.001);
  if (!sleeping && !paused && !document.hidden) frame = requestAnimationFrame(tick);
}
if (matchMedia('(pointer:fine)').matches) set(el('help'), 'Arrow keys to aim · Space to drop');
sync();
