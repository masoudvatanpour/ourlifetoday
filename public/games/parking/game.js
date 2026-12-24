import * as driving from './drive.js';
import { plan } from './map.js';
const { levels, initial, tick, local, clamp, distance, parked } = driving;

const $ = (id) => document.getElementById(id);
const menu = $('menu'),
  marker = $('marker'),
  camera = $('camera');
const controls = [...document.querySelectorAll('[data-key]')];
const bindings = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'go',
  ArrowDown: 'back',
  KeyW: 'go',
  KeyA: 'left',
  KeyS: 'back',
  KeyD: 'right',
  Space: 'brake',
};
const held = new Map(),
  completed = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let canvas = document.querySelector('canvas');
let engine,
  overhead = false,
  fallback = false,
  level,
  p,
  index = 0,
  mode,
  snap = true,
  dirty = true;
let time = 0,
  last = 0,
  accum = 0,
  moveTime = null,
  still = 2;
let audio,
  motor,
  volume,
  enabled = false;
function sound() {
  if (!window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    motor = audio.createOscillator();
    motor.type = 'triangle';
    volume = audio.createGain();
    volume.gain.value = 0;
    motor.connect(volume).connect(audio.destination);
    motor.start();
  }
  enabled = !enabled;
  if (enabled) audio.resume();
  else audio.suspend();
  $('audio').setAttribute('aria-pressed', enabled);
  $('audio').textContent = 'Engine sound ' + (enabled ? 'on' : 'off');
}
function hum() {
  if (!audio || !enabled) return;
  const speed = Math.abs(p.v);
  motor.frequency.setTargetAtTime(p.hit > 0.9 ? 39 : 54 + speed * 17, audio.currentTime, 0.035);
  volume.gain.setTargetAtTime(
    menu.open || document.hidden ? 0 : p.hit > 0.9 ? 0.13 : speed ? 0.042 : 0,
    audio.currentTime,
    0.04,
  );
}
function active(key) {
  return [...held.values()].includes(key);
}
const wheel = $('wheel');
let hand = null;
function angle(e, r) {
  return Math.atan2(e.clientX - r.x - r.width / 2, r.y + r.height / 2 - e.clientY);
}
wheel.onpointerdown = (e) => {
  if (hand || e.button !== 0 || !p || menu.open) return;
  e.preventDefault();
  const r = wheel.getBoundingClientRect();
  hand = {
    id: e.pointerId,
    r,
    angle: angle(e, r),
    start: e.clientX,
    value: p.steer / 0.615,
    center: Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) < r.width * 0.29,
  };
  wheel.setPointerCapture(e.pointerId);
  change(e.pointerId, 'steer');
};
wheel.onpointermove = (e) => {
  if (e.pointerId !== hand?.id) return;
  const a = angle(e, hand.r),
    d = a - hand.angle;
  hand.value = clamp(
    hand.center
      ? (e.clientX - hand.start) / (0.45 * hand.r.width)
      : hand.value + Math.atan2(Math.sin(d), Math.cos(d)) / 1.88,
    -1,
    1,
  );
  hand.angle = a;
  dirty = true;
  kick();
};
wheel.onpointerup =
  wheel.onpointercancel =
  wheel.onlostpointercapture =
    (e) => {
      if (e.pointerId === hand?.id) {
        hand = null;
        change(e.pointerId);
      }
    };
wheel.oncontextmenu = (e) => e.preventDefault();
function input() {
  return {
    turn: hand?.value ?? +active('right') - active('left'),
    pedal: +active('go') - active('back'),
    brake: active('brake') || (active('go') && active('back')),
  };
}
function change(id, key) {
  if (key && !menu.open) held.set(id, key);
  else held.delete(id);
  for (const b of controls) b.classList.toggle('held', active(b.dataset.key));
  dirty = true;
  kick();
}
function release() {
  hand = null;
  held.clear();
  change(null);
}
function start(i) {
  index = i;
  level = levels[i];
  p = initial(level);
  time = accum = 0;
  still = 2;
  moveTime = null;
  snap = true;
  $('count').textContent = 'LEVEL 0' + (i + 1) + ' / 0' + levels.length;
  $('title').textContent = level.name;
  if (menu.open) menu.close();
  release();
  last = performance.now();
  dirty = true;
  kick();
}
function pause(kind) {
  mode = kind;
  release();
  const win = kind === 'win',
    pick = kind === 'pick',
    end = index === levels.length - 1;
  const rating = win ? driving.stars(p, level.goal) : 0;
  $('stars').hidden = !win;
  $('stars').setAttribute('aria-label', rating + ' of 3 stars');
  $('stars').textContent = '★'.repeat(rating) + '☆'.repeat(3 - rating);
  $('heading').textContent = pick ? 'Choose level' : win ? (p.bumps ? 'Parked!' : 'Clean park!') : 'Paused';
  $('summary').textContent = win
    ? [
        level.name,
        p.bumps + ' bump' + (p.bumps === 1 ? '' : 's'),
        completed.size + ' / ' + levels.length + ' complete',
      ].join(' · ')
    : pick
      ? ''
      : level.task + '. Turn the wheel while holding a pedal. Release to stop. Use arrows or WASD on a keyboard.';
  if (win && rating < 3)
    $('summary').textContent += p.bumps ? ' · Try a clean run' : ' · Aim closer to the center';
  $('levels').hidden = !pick;
  $('levels').replaceChildren();
  if (pick)
    levels.forEach((l, i) => {
      const b = document.createElement('button');
      b.textContent = i + 1 + ' · ' + l.name;
      if (completed.has(i)) {
        const score = document.createElement('span');
        score.textContent = '★'.repeat(completed.get(i));
        score.setAttribute('aria-label', completed.get(i) + ' stars');
        b.append(score);
      }
      b.setAttribute('aria-current', i === index);
      b.onclick = () => start(i);
      $('levels').append(b);
    });
  $('primary').textContent = pick ? 'Back' : win ? (end ? 'Choose level' : 'Next level') : 'Resume';
  $('again').hidden = !win;
  $('audio').hidden = win || pick || !window.AudioContext;
  $('pick').hidden = pick || (win && end);
  if (!menu.open) menu.showModal();
  $('primary').focus();
  hum();
}
function resume() {
  if (mode === 'pick' && p.won) return pause('win');
  menu.close();
  last = performance.now();
  dirty = true;
  kick();
}
function toggleView() {
  if (fallback) return;
  overhead = !overhead;
  camera.setAttribute('aria-pressed', overhead);
  dirty = snap = true;
  kick();
}
$('primary').onclick = () =>
  mode === 'win' ? (index === levels.length - 1 ? pause('pick') : start(index + 1)) : resume();
$('again').onclick = $('restart').onclick = () => start(index);
$('pause').onclick = () => pause('pause');
$('stage').onclick = $('pick').onclick = () => pause('pick');
$('audio').onclick = sound;
camera.onclick = toggleView;
menu.oncancel = (e) => {
  e.preventDefault();
  if (mode !== 'win') resume();
};
for (const b of controls) {
  b.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    change(e.pointerId, b.dataset.key);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = (e) => change(e.pointerId);
  b.oncontextmenu = (e) => e.preventDefault();
  b.onclick = (e) => {
    if (e.detail !== 0) return;
    const id = Symbol();
    change(id, b.dataset.key);
    setTimeout(() => change(id), 225);
  };
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !p) return;
  if (e.code === 'KeyP' && !e.repeat) {
    if (!menu.open) pause('pause');
    else if (mode !== 'win') resume();
    return;
  }
  if (menu.open) return;
  if (e.code === 'KeyR' && !e.repeat) start(index);
  if (e.code === 'KeyC' && !e.repeat) toggleView();
  if (!bindings[e.code] || (e.code === 'Space' && e.target.closest('button,a'))) return;
  e.preventDefault();
  change(e.code, bindings[e.code]);
});
addEventListener('keyup', (e) => change(e.code));
function interrupt() {
  if (p && !menu.open && (held.size || p.v || moveTime !== null)) pause('pause');
  release();
}
addEventListener('blur', interrupt);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) interrupt();
});
addEventListener('pagehide', () => {
  interrupt();
  audio?.suspend();
});
addEventListener('pageshow', () => {
  if (enabled) audio?.resume();
});
function label(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function updateUI(projection) {
  const steer = Math.round((100 * p.steer) / 0.615);
  wheel.firstElementChild.style.transform = 'rotate(' + (hand ? hand.value * 108 : steer * 1.08) + 'deg)';
  wheel.setAttribute('aria-valuenow', steer);
  wheel.setAttribute(
    'aria-valuetext',
    steer ? Math.abs(steer) + '% ' + (steer < 0 ? 'left' : 'right') : 'Straight',
  );
  const [u, v, behind] = projection;
  const d = distance(p, level.goal),
    inside = parked(p, level.goal);
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const [lateral, forward] = local(level.goal, p);
  const edge = behind || Math.abs(u) > 0.88 || v > 0.94;
  const reverse = forward < 0 && !overhead;
  marker.classList.toggle('reverse', reverse && !edge);
  marker.hidden = d < 3.6 || fallback || overhead || (h < 440 && w < 640);
  if (!marker.hidden) {
    const x = edge ? clamp(lateral / 5, -1, 1) : u;
    marker.style.left = clamp(w * (0.5 + 0.5 * x), 56, w - 56) + 'px';
    marker.style.top =
      clamp(
        edge ? (reverse ? h * 0.76 : h * 0.44) : h * (0.5 + v * 0.5) + (reverse ? 72 : -17),
        h < 510 ? Math.min(84, h * 0.23) : Math.min(162, h * 0.34),
        h - 116,
      ) + 'px';
    const direction = edge ? (Math.abs(lateral) > 2 ? (lateral > 0 ? '→ ' : '← ') : reverse ? '↓ ' : '↑ ') : '';
    label(marker.lastElementChild, direction + Math.round(d) + ' m');
  }
  label($('gear'), p.won ? 'P' : p.gear < 0 ? 'R' : 'D');
  $('gear').classList.toggle('reverse', p.gear < 0);
  label($('speed'), String(Math.round(Math.abs(p.v) * 3.6)));
  const wrong = Math.cos(level.goal.a - p.a) < 0;
  let msg = '';
  if (p.hit || p.blocked) msg = 'Bumper touched · Move away';
  else if (inside) msg = p.won ? 'Parked!' : p.v || input().pedal ? 'Release to park' : 'Hold still…';
  else if (d < 2.4) {
    if (wrong) msg = 'Face the painted arrow';
    else if (Math.abs(Math.sin(level.goal.a - p.a)) > 0.18) msg = 'Straighten the car';
    else if (Math.abs(lateral) > 0.55) msg = 'Move a little ' + (lateral > 0 ? 'right' : 'left');
    else msg = forward > 0 ? 'Ease forward' : 'Ease back';
  } else if (moveTime === null || time - moveTime < 1.1) msg = level.task;
  else if (!edge && Math.abs(lateral) > 3 && Math.abs(forward) < 4)
    msg = 'Bay on your ' + (lateral > 0 ? 'right' : 'left');
  $('status').classList.toggle('warn', !!(p.hit || p.blocked));
  label($('status'), msg);
}
let raf = 0;
function kick() {
  if (!raf && !document.hidden && !menu.open) raf = requestAnimationFrame(frame);
}
function frame(ms) {
  raf = 0;
  if (document.hidden || menu.open) return;
  const dt = Math.max(0, Math.min(0.1, (ms - last) / 1000));
  last = ms;
  if (dirty || held.size || still < 1.4) {
    const keys = input();
    if (moveTime === null && keys.pedal) moveTime = time;
    const moving = held.size || p.v || p.steer || p.hit || p.settled || parked(p, level.goal);
    accum += dt;
    while (accum >= 1 / 120) {
      tick(p, level, keys, 1 / 120);
      time += 1 / 120;
      accum -= 1 / 120;
    }
    still = moving ? 0 : still + dt;
    if (dirty || moving || still < 1.4) {
      let projection;
      try {
        projection = engine.draw(p, level, overhead, dt, snap || reduced.matches);
      } catch (error) {
        if (fallback) throw error;
        console.warn('Switching to plan view', error);
        usePlan();
        projection = engine.draw(p, level);
      }
      updateUI(projection);
      hum();
      dirty = snap = false;
    }
    if (p.won) {
      completed.set(index, Math.max(completed.get(index) ?? 0, driving.stars(p, level.goal)));
      pause('win');
    }
  }
  if (!document.hidden && !menu.open && (dirty || held.size || still < 1.4)) raf = requestAnimationFrame(frame);
}
function usePlan() {
  const replacement = canvas.cloneNode(false);
  canvas.replaceWith(replacement);
  canvas = replacement;
  fallback = true;
  camera.hidden = true;
  engine = plan(canvas);
  dirty = true;
}
async function boot() {
  const actions = [...document.querySelectorAll('main button')];
  actions.forEach((b) => (b.disabled = true));
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) usePlan();
    else {
      const { create3D } = await import('./view.js');
      engine = create3D(canvas, gl, driving);
      canvas.addEventListener(
        'webglcontextlost',
        () => {
          interrupt();
          usePlan();
        },
        { once: true },
      );
    }
  } catch (error) {
    console.warn('Using plan view', error);
    usePlan();
  }
  new ResizeObserver(() => {
    engine.size();
    dirty = true;
    kick();
  }).observe(document.querySelector('main'));
  if (reduced.matches && !fallback) toggleView();
  start(0);
  actions.forEach((b) => (b.disabled = false));
  kick();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    last = performance.now();
    dirty = true;
    kick();
  }
});
boot();
