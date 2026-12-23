import { $, clamp, label, startScene, dialog, sheet, unlock, hit } from '../play.js';
import { spots, release, advance, height, at } from './physics.js';
let shot,
  points,
  aim,
  dirty,
  pro = false,
  finish = 0,
  side = 0,
  streak = 0;
const sweet = (i) => 0.48 + 0.059 * i;
const prompt = () => label('status', 'Swipe up to shoot');
function clear() {
  aim = null;
  $('meter').hidden = true;
}
function hud() {
  label('primary', points.filter(Boolean).length + ' / 5');
  label('secondary', streak > 1 ? streak + ' streak' : pro ? 'Pro' : 'Rooftop');
  $('shots').replaceChildren(
    ...spots.map((_, i) => {
      const d = document.createElement('i');
      d.className = i === points.length ? 'current' : i > points.length ? '' : points[i] ? 'made' : 'miss';
      return d;
    }),
  );
}
function reset() {
  clear();
  shot = null;
  points = [];
  side = finish = streak = 0;
  sheet.close();
  $('shoot').disabled = false;
  hud();
  prompt();
  dirty();
}
function pause() {
  clear();
  if (!shot) prompt();
  dialog(
    'Time out',
    'Swipe toward the rim. Release in the gold zone. On a keyboard, hold Space and steer with ← →.',
    [
      [
        'Resume',
        () => {
          sheet.close();
          dirty();
        },
        'hot',
      ],
      [
        pro ? 'Guided round' : 'Pro round',
        () => {
          pro = !pro;
          reset();
        },
      ],
      ['Restart', reset],
    ],
    () => sheet.close(),
  );
}
function power() {
  const i = points.length;
  const p = clamp(aim.amount / sweet(i), 0.05, 1.75);
  return 1 + (p - 1) * (pro ? 0.78 : 0.54);
}
function meter() {
  const i = points.length,
    t = sweet(i),
    range = pro ? 0 : 0.075 * t;
  $('meter').hidden = false;
  const track = $('meter').firstElementChild;
  track.children[0].style.cssText = 'left:' + 100 * (t - range) + '%;width:' + range * 200 + '%';
  track.children[1].style.left = 100 * aim.amount + '%';
  const v = power();
  $('meter').lastElementChild.textContent = pro
    ? Math.round(v * 100) + '%'
    : Math.abs(side) > 0.13
      ? 'Aim toward center'
      : v < 0.9595
        ? 'More power'
        : v > 1.0405
          ? 'Less power'
          : 'Release!';
  label('status', '');
  dirty();
}
function begin(id, x, y, auto) {
  if (shot || aim || sheet.open || points.length === 5) return;
  unlock();
  aim = { id, x, y, auto, time: 0, amount: 0 };
  side = 0;
  meter();
}
function drag(e) {
  if (e.pointerId !== aim?.id || aim.auto) return;
  const h = Math.min(innerHeight, innerWidth * 1.85);
  aim.amount = clamp((aim.y - e.clientY) / (h * 0.54), 0, 1);
  side = clamp(((e.clientX - aim.x) * 2.1) / Math.min(innerWidth, innerHeight), -1.6, 1.6);
  meter();
}
function launch(i) {
  const v = power();
  return release(i, !pro && Math.abs(v - 1) <= 0.04051 ? 1 : v, !pro && Math.abs(side) <= 0.13 ? 0 : side);
}
function fire(id) {
  if (aim?.id !== id) return;
  if (aim.amount < 0.08) {
    clear();
    prompt();
    dirty();
    return;
  }
  shot = launch(points.length);
  clear();
  $('shoot').disabled = true;
  label('status', '');
  hit(190, 0.07, 0.09);
}
function setup(redraw) {
  dirty = redraw;
  reset();
  const main = document.querySelector('main');
  main.onpointerdown = (e) => {
    if (e.button !== 0 || !(e.target.id === 'field' || e.target.id === 'shoot')) return;
    e.preventDefault();
    e.target.setPointerCapture(e.pointerId);
    begin(e.pointerId, e.clientX, e.clientY, e.target.id === 'shoot');
  };
  main.onpointermove = drag;
  main.onpointerup = (e) => {
    drag(e);
    fire(e.pointerId);
  };
  main.onpointercancel = main.onlostpointercapture = (e) => {
    if (e.pointerId === aim?.id) {
      clear();
      prompt();
      dirty();
    }
  };
  main.oncontextmenu = (e) => e.preventDefault();
  addEventListener('keydown', (e) => {
    if (sheet.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Space' && (!e.target.closest('button,a') || e.target.id === 'shoot')) {
      e.preventDefault();
      if (!e.repeat) begin('key', 0, 0, true);
    }
    if (aim && ['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      side += e.code === 'ArrowRight' ? 0.045 : -0.045;
      meter();
    }
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'Space') fire('key');
  });
  $('shoot').onclick = (e) => {
    if (!e.detail) {
      if (aim?.id === 'tap') fire('tap');
      else begin('tap', 0, 0, true);
    }
  };
}
function step(dt) {
  if (aim?.auto) {
    aim.time += dt;
    aim.amount = 1 - Math.abs(((aim.time * 0.8) % 2) - 1);
    meter();
  }
  if (shot && !shot.done) {
    advance(shot, dt, (name) => {
      if (name === 'swish') {
        hit(2400, 0.18, 0.48, true);
        label('status', shot.bank ? 'Bank shot!' : shot.hit ? 'In!' : 'Swish!');
      } else if (name === 'rim') hit(670, 0.08, 0.22);
      else hit(name === 'glass' ? 240 : 125, 0.1, 0.24);
    });
    if (shot.done) {
      points.push(shot.scored);
      streak = shot.scored ? streak + 1 : 0;
      hud();
      finish = 0.58;
      if (!shot.scored) label('status', shot.hit ? 'Off the rim' : shot.miss || 'Miss');
    }
  } else if (shot) {
    finish -= dt;
    if (finish <= 0) {
      shot = null;
      side = 0;
      if (points.length === 5) {
        const n = points.filter(Boolean).length;
        dialog(
          n === 5 ? 'Perfect round!' : n + ' of 5 made',
          pro ? 'Pro · Rooftop' : 'Rooftop',
          [
            ['Play again', reset, 'hot'],
            [
              pro ? 'Guided round' : 'Pro round',
              () => {
                pro = !pro;
                reset();
              },
            ],
          ],
          reset,
        );
      } else {
        $('shoot').disabled = false;
        prompt();
      }
    }
  }
  const i = Math.min(4, points.length - (shot?.done ? 1 : 0));
  return { i, b: shot || release(i, 1, 0), aim: aim && !pro ? launch(i) : null };
}
function flat(canvas) {
  const g = canvas.getContext('2d');
  let w, h;
  function size() {
    w = canvas.width = canvas.clientWidth * 2;
    h = canvas.height = canvas.clientHeight * 2;
  }
  size();
  function draw({ i, b, aim }) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#422156');
    sky.addColorStop(0.53, '#ffab70');
    sky.addColorStop(0.54, '#28395d');
    sky.addColorStop(1, '#19233a');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const [sx, sz] = spots[i];
    function project(x, y, z) {
      const f = (h * 0.92) / (sz - z + 1.1);
      return [w * 0.5 + (x - (sx * z) / sz) * f, h * 0.55 + (1.73 - y) * f, f];
    }
    const [x, y, f] = project(0, height, 0);
    g.strokeStyle = 'white';
    g.lineWidth = 5;
    g.strokeRect(x - 0.9 * f, y - 0.76 * f, 1.8 * f, 1.04 * f);
    g.strokeStyle = '#ff5225';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(x, y, f * 0.24, f * 0.045, 0, 0, 7);
    g.stroke();
    for (let j = 0; j < 2; j++) {
      g.beginPath();
      g.moveTo(x + (j - 0.5) * f * 0.46, y);
      g.lineTo(x + (j - 0.5) * f * 0.3, y + 0.36 * f);
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.stroke();
    }
    function dot([x, y, f], r, c) {
      g.beginPath();
      g.arc(x, y, f * r, 0, 7);
      g.fillStyle = c;
      g.fill();
    }
    if (aim) for (let j = 1; j <= 12; j++) dot(project(...at(aim, j * 0.052)), 0.021, 'white');
    dot(project(b.x, b.y, b.z), 0.12, '#ff8135');
  }
  return { draw, size };
}
startScene(new URL('./view.js', import.meta.url).href, flat, {
  setup,
  reset,
  pause,
  step,
  active: () => !!shot || !!aim,
});
