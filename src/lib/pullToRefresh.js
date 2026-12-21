// Mobile pull-to-refresh for document pages. No network calls or storage here;
// the host page reloads (or re-fetches via its existing authenticated loader).
export const PULL_THRESHOLD = 80;
export function pullDistance(start, point) {
  const dx = Math.abs(point.clientX - start.clientX);
  const dy = point.clientY - start.clientY;
  return dy > 0 && dy > dx * 1.5 ? dy : 0;
}

const editing = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
const modal = 'dialog[open], [aria-modal="true"], details[open] form';
const interactive = editing + ', canvas, video, audio, iframe, [data-no-pull-refresh]';

export function installPullToRefresh({ win = window, doc = document, refresh = () => win.location.reload(), enabled = () => true } = {}) {
  let start = null;
  let distance = 0;
  let busy = false;
  let dirtyPath = null;
  let timer;
  const root = doc.documentElement;
  const previousOverscroll = root.style.overscrollBehaviorY;
  root.style.overscrollBehaviorY = 'none';
  const indicator = doc.createElement('div');
  indicator.setAttribute('role', 'status');
  indicator.setAttribute('aria-live', 'polite');
  Object.assign(indicator.style, {
    position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
    left: '50%', transform: 'translateX(-50%)', zIndex: '10000',
    background: '#164e3d', color: '#fff', padding: '10px 16px',
    borderRadius: '24px', boxShadow: '0 3px 14px #0003', fontSize: '14px',
    fontWeight: '600', pointerEvents: 'none', whiteSpace: 'nowrap', opacity: '0',
  });
  doc.body.append(indicator);

  function status(message) {
    if (indicator.textContent !== message) indicator.textContent = message;
    indicator.style.opacity = message ? '1' : '0';
  }
  function reset() {
    start = null;
    distance = 0;
    if (!busy) status('');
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
    if (!busy) clearTimeout(timer);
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
    if (distance < 12) { status(''); return; }
    // A non-cancelable touchmove means native scrolling already owns it.
    if (!event.cancelable) return reset();
    event.preventDefault();
    status(distance >= PULL_THRESHOLD ? 'Release to refresh' : 'Pull to refresh');
  }
  function end(event) {
    const point = Array.from(event.changedTouches ?? []).find(t => t.identifier === start?.identifier);
    const shouldRefresh = start && point && event.touches.length === 0 && atTop() &&
      win.location.href === start.path && enabled() && !doc.querySelector(modal) &&
      distance >= PULL_THRESHOLD && pullDistance(start, point) >= PULL_THRESHOLD;
    reset();
    if (!shouldRefresh || busy) return;
    if (win.navigator.onLine === false) {
      status('Offline — try again when connected');
      clearTimeout(timer);
      timer = setTimeout(() => status(''), 2200);
      return;
    }
    // A reload may discard a draft, including one whose save failed.
    if (dirtyPath === win.location.href &&
        !win.confirm('Refresh this page? Unsaved changes may be lost.')) return;
    busy = true;
    status('Refreshing…');
    try { refresh(); }
    finally {
      clearTimeout(timer);
      timer = setTimeout(() => { busy = false; status(''); }, 1200);
    }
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
    clearTimeout(timer);
    doc.removeEventListener('touchstart', begin);
    doc.removeEventListener('touchmove', move);
    doc.removeEventListener('touchend', end);
    doc.removeEventListener('touchcancel', reset);
    doc.removeEventListener('input', edited);
    indicator.remove();
    root.style.overscrollBehaviorY = previousOverscroll;
  };
}
