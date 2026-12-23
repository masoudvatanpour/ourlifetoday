// Mobile pull-to-refresh for document pages. No network calls or storage here;
// the host page reloads (or re-fetches via its existing authenticated loader).
export const PULL_THRESHOLD = 80;
export const REFRESH_SETTLE_MS = 280;
export function pullOffset(distance) {
  // Resist the finger increasingly beyond the activation threshold.
  return distance <= PULL_THRESHOLD ? distance * .82 :
    PULL_THRESHOLD * .82 + 26 * (1 - Math.exp(-(distance - PULL_THRESHOLD) / 52));
}

// The tick is synthesized locally, only on a committed touch gesture. No
// microphone, network, media asset, persistent preference or autoplay on load.
export function createRefreshFeedback(win) {
  let context;
  let closed = false;
  return {
    vibrate() {
      try { return win.navigator.vibrate?.(12) === true; }
      catch { return false; }
    },
    tick() {
      try {
        const Audio = win.AudioContext || win.webkitAudioContext;
        if (!Audio || closed) return;
        context ||= new Audio();
        function play() {
          if (closed || context.state !== 'running') return;
          const now = context.currentTime;
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(1050, now);
          oscillator.frequency.exponentialRampToValueAtTime(580, now + .04);
          gain.gain.setValueAtTime(.0001, now);
          gain.gain.exponentialRampToValueAtTime(.075, now + .004);
          gain.gain.exponentialRampToValueAtTime(.0001, now + .055);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
          oscillator.start(now);
          oscillator.stop(now + .06);
        }
        if (context.state === 'running') play();
        else Promise.resolve(context.resume()).then(play).catch(() => {});
      } catch { /* Sound is optional and never prevents refreshing. */ }
    },
    dispose() {
      closed = true;
      try { if (context && context.state !== 'closed') Promise.resolve(context.close()).catch(() => {}); }
      catch { /* No audio resources to release. */ }
    },
  };
}
export function pullDistance(start, point) {
  const dx = Math.abs(point.clientX - start.clientX);
  const dy = point.clientY - start.clientY;
  return dy > 0 && dy > dx * 1.5 ? dy : 0;
}

const editing = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
const modal = 'dialog[open], [aria-modal="true"], details[open] form';
const interactive = editing + ', canvas, video, audio, iframe, [data-no-pull-refresh]';

export function installPullToRefresh({ win = window, doc = document, refresh = () => win.location.reload(), enabled = () => true, feedback = createRefreshFeedback(win), schedule = setTimeout, cancel = clearTimeout } = {}) {
  let start = null;
  let distance = 0;
  let busy = false;
  let dirtyPath = null;
  let timer;
  let latched = false;
  let hapticPlayed = false;
  let animation;
  const reducedMotion = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const root = doc.documentElement;
  const previousOverscroll = root.style.overscrollBehaviorY;
  root.style.overscrollBehaviorY = 'none';
  // A compact, branded circular indicator floats beneath the top edge like
  // a browser refresh control. Never move the actual page or steal focus.
  const indicator = doc.createElement('div');
  indicator.setAttribute('aria-hidden', 'true');
  Object.assign(indicator.style, {
    position: 'fixed', top: 'env(safe-area-inset-top, 0px)',
    left: '50%', transform: 'translate3d(-50%, -58px, 0)', zIndex: '10000',
    width: '52px', height: '52px', borderRadius: '50%',
    background: '#fff', boxShadow: '0 4px 20px #17242030, 0 0 0 1px #17242014',
    display: 'grid', placeItems: 'center', pointerEvents: 'none',
    opacity: '0', willChange: reducedMotion ? 'auto' : 'transform, opacity',
  });
  const ring = doc.createElement('div');
  Object.assign(ring.style, {
    position: 'absolute', inset: '3px', borderRadius: '50%',
    background: 'conic-gradient(#164e3d 0deg, #e1e9e2 0deg)',
  });
  const logo = doc.createElement('img');
  logo.src = '/star.svg'; // Existing app/home-screen icon, served locally.
  logo.alt = '';
  logo.draggable = false;
  Object.assign(logo.style, {
    position: 'relative', width: '36px', height: '36px', borderRadius: '50%',
    border: '3px solid white', boxSizing: 'border-box', background: 'white',
  });
  indicator.append(ring, logo);
  const announcement = doc.createElement('div');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', 'polite');
  Object.assign(announcement.style, {
    position: 'fixed', width: '1px', height: '1px', overflow: 'hidden',
    clipPath: 'inset(50%)', whiteSpace: 'nowrap',
  });
  const message = doc.createElement('div');
  Object.assign(message.style, {
    position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 77px)',
    left: '50%', transform: 'translateX(-50%)', zIndex: '10000',
    background: '#164e3d', color: '#fff', padding: '8px 12px',
    borderRadius: '16px', fontSize: '13px', maxWidth: '90vw',
    textAlign: 'center', pointerEvents: 'none', opacity: '0',
  });
  doc.body.append(indicator, announcement, message);

  function status(text, visible = false) {
    if (announcement.textContent !== text) announcement.textContent = text;
    message.textContent = visible ? text : '';
    message.style.opacity = visible ? '1' : '0';
  }
  function draw(pull, settling = false) {
    const progress = Math.min(1, pull / PULL_THRESHOLD);
    const offset = reducedMotion ? (pull ? 12 : -58) : pullOffset(pull) - 44;
    indicator.style.transition = settling && !reducedMotion ? 'transform 220ms cubic-bezier(.2,.8,.2,1), opacity 180ms' : 'none';
    indicator.style.transform = 'translate3d(-50%, ' + offset + 'px, 0)';
    indicator.style.opacity = pull ? String(Math.min(1, pull / 30)) : '0';
    const angle = Math.max(0, Math.min(360, progress * 360));
    ring.style.background = 'conic-gradient(#164e3d ' + angle + 'deg, #e1e9e2 ' + angle + 'deg)';
    logo.style.transform = reducedMotion ? 'none' : 'scale(' + (progress === 1 ? 1.03 : .88 + .12 * progress) + ')';
  }
  function loading() {
    draw(PULL_THRESHOLD, true);
    ring.style.background = 'conic-gradient(from 0deg, #e1e9e2 30deg, #164e3d 290deg, #e1e9e2 360deg)';
    if (!reducedMotion) animation = ring.animate?.([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}], {duration:720, iterations:Infinity});
  }
  function reset() {
    start = null;
    distance = 0;
    latched = false;
    hapticPlayed = false;
    if (!busy) {
      animation?.cancel();
      animation = null;
      draw(0, true);
      status('');
    }
  }
  function atTop() {
    return win.scrollY <= 1 && (win.visualViewport?.scale ?? 1) <= 1;
  }
  function canStart(target) {
    if (!enabled() || !atTop() || doc.querySelector(modal) ||
        doc.activeElement?.matches(editing) || target?.closest?.(interactive)) return false;
    // Do not steal gestures from nested scroll regions, editors or sliders.
    for (let node = target; node && node !== doc.body && node !== root; node = node.parentElement) {
      if (node.scrollHeight > node.clientHeight + 1 &&
          /auto|scroll/.test(win.getComputedStyle(node).overflowY)) return false;
      if (node.scrollWidth > node.clientWidth + 1 &&
          /auto|scroll/.test(win.getComputedStyle(node).overflowX)) return false;
    }
    return true;
  }
  function begin(event) {
    if (!busy) cancel(timer);
    reset();
    if (busy || event.touches.length !== 1 || !canStart(event.target)) return;
    const {clientX, clientY, identifier} = event.touches[0];
    start = {clientX, clientY, identifier, path: win.location.href};
  }
  function move(event) {
    if (!start) return;
    const point = event.touches[0];
    if (event.touches.length !== 1 || point.identifier !== start.identifier ||
        !atTop() || win.location.href !== start.path || !enabled()) return reset();
    const dx = Math.abs(point.clientX - start.clientX);
    const dy = point.clientY - start.clientY;
    if (dy < -8 || (dx > 12 && dx >= Math.abs(dy))) return reset();
    distance = pullDistance(start, point);
    if (distance < 4) { draw(0); status(''); return; }
    // A non-cancelable touchmove means native scrolling already owns it.
    if (!event.cancelable) return reset();
    event.preventDefault();
    draw(distance);
    if (distance >= PULL_THRESHOLD && !latched) {
      latched = true;
      // A single tactile detent even if the finger crosses the threshold repeatedly.
      hapticPlayed = feedback.vibrate();
    }
    status(distance >= PULL_THRESHOLD ? 'Release to refresh' : 'Pull to refresh');
  }
  function end(event) {
    const point = Array.from(event.changedTouches ?? []).find(t => t.identifier === start?.identifier);
    const shouldRefresh = start && point && event.touches.length === 0 && atTop() &&
      win.location.href === start.path && enabled() && !doc.querySelector(modal) &&
      distance >= PULL_THRESHOLD && pullDistance(start, point) >= PULL_THRESHOLD;
    const path = start?.path;
    const hadHaptic = hapticPlayed;
    if (!shouldRefresh || busy) { reset(); return; }
    if (win.navigator.onLine === false) {
      reset();
      status('Offline — try again when connected', true);
      cancel(timer);
      timer = schedule(() => status(''), 2200);
      return;
    }
    // A reload may discard a draft, including one whose save failed.
    if (dirtyPath === win.location.href &&
        !win.confirm('Refresh this page? Unsaved changes may be lost.')) { reset(); return; }
    busy = true;
    reset();
    if (!hadHaptic) feedback.vibrate(); // Safari/other engines may deny vibration.
    feedback.tick(); // touchend supplies user activation for mobile audio.
    status('Refreshing…');
    loading();
    cancel(timer);
    timer = schedule(() => {
      if (win.location.href !== path || !enabled()) { busy = false; reset(); return; }
      try { refresh(); }
      finally {
        timer = schedule(() => { busy = false; reset(); }, 1200);
      }
    }, REFRESH_SETTLE_MS);
  }
  function edited(event) {
    if (event.target?.matches?.(editing) && !event.target.matches('input[type="search"]')) dirtyPath = win.location.href;
  }
  doc.addEventListener('touchstart', begin, {passive:true});
  doc.addEventListener('touchmove', move, {passive:false});
  doc.addEventListener('touchend', end, {passive:true});
  doc.addEventListener('touchcancel', reset, {passive:true});
  doc.addEventListener('input', edited);
  return () => {
    cancel(timer);
    doc.removeEventListener('touchstart', begin);
    doc.removeEventListener('touchmove', move);
    doc.removeEventListener('touchend', end);
    doc.removeEventListener('touchcancel', reset);
    doc.removeEventListener('input', edited);
    animation?.cancel();
    feedback.dispose();
    indicator.remove();
    announcement.remove();
    message.remove();
    root.style.overscrollBehaviorY = previousOverscroll;
  };
}
