export const $ = (id) => document.getElementById(id);
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export function label(id, s) {
  const el = $(id);
  if (el.textContent !== s) el.textContent = s;
}
export const sheet = $('sheet');
export function dialog(title, info, actions, cancel) {
  label('heading', title);
  label('info', info);
  $('actions').replaceChildren();
  for (const [text, fn, cls = ''] of actions) {
    const b = document.createElement('button');
    b.textContent = text;
    b.className = cls;
    b.onclick = fn;
    $('actions').append(b);
  }
  sheet.oncancel = (e) => {
    e.preventDefault();
    cancel?.();
  };
  if (!sheet.open) sheet.showModal();
  $('actions').querySelector('button')?.focus();
}
let audio;
export function unlock() {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}
export function hit(freq, volume = 0.045, seconds = 0.13, hiss = false) {
  if (!audio || audio.state !== 'running') return;
  const g = audio.createGain(),
    t = audio.currentTime;
  let src;
  if (hiss) {
    src = audio.createBufferSource();
    const buf = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
    const a = buf.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    src.connect(filter).connect(g);
  } else {
    src = audio.createOscillator();
    src.frequency.value = freq;
    src.frequency.exponentialRampToValueAtTime(freq * 0.44, t + seconds);
    src.connect(g);
  }
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  g.connect(audio.destination);
  src.start(t);
  src.stop(t + seconds);
}
export async function startScene(path, fallback, game) {
  let canvas = $('field'),
    view,
    previous = performance.now(),
    dirty = true;
  const flat = () => {
    const copy = canvas.cloneNode();
    canvas.replaceWith(copy);
    canvas = copy;
    view = fallback(canvas);
    dirty = true;
  };
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) flat();
    else {
      const mod = await import(path);
      view = mod.scene(canvas, gl);
      canvas.addEventListener(
        'webglcontextlost',
        () => {
          flat();
          game.pause();
        },
        { once: true },
      );
    }
  } catch (err) {
    console.warn('Plan view', err);
    flat();
  }
  let raf = 0;
  function kick() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const markDirty = () => {
    dirty = true;
    kick();
  };
  new ResizeObserver(() => {
    view.size();
    markDirty();
  }).observe(document.querySelector('main'));
  game.setup(markDirty);
  const pause = () => {
    if (!sheet.open) game.pause();
  };
  addEventListener('blur', pause);
  $('retryGame').onclick = () => game.reset();
  $('pause').onclick = pause;
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || sheet.open) return;
    if (e.code === 'KeyP') pause();
    if (e.code === 'KeyR') game.reset();
  });
  function frame(t) {
    raf = 0;
    if (document.hidden) return;
    const dt = clamp((t - previous) / 1000, 0, 0.08);
    previous = t;
    if (!sheet.open && (dirty || game.active())) {
      const state = game.step(dt);
      dirty = false;
      try {
        view.draw(state, dt);
      } catch (err) {
        if (canvas.getContext('2d')) throw err;
        console.warn('Switching to plan view', err);
        flat();
        view.draw(state, dt);
      }
    }
    if (!sheet.open && (dirty || game.active())) raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else {
      previous = performance.now();
      dirty = true;
      kick();
    }
  });
  sheet.addEventListener('close', () => {
    previous = performance.now();
    dirty = true;
    kick();
  });
  kick();
}
