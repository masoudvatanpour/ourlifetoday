import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Check,
  GripVertical,
  LayoutGrid,
  Maximize,
  Minimize,
  MoveHorizontal,
  Plus,
  RotateCcw,
  X,
  SlidersHorizontal,
  Sun,
  Users,
  House,
} from 'lucide-react';
import AppHeader from '../components/AppHeader';
import { today } from '../lib/dateUtils';
import { cities, layout, move, names, preferenceKey, toggle } from './home/model';
import { Card, cards, Failure } from './home/Cards';
import { useCard } from './home/useCard';
import './home/home.css';

function preferences(uid) {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey(uid)));
    if (!saved || typeof saved !== 'object') return {};
    return saved;
  } catch {
    return {};
  }
}
function Board({ uid, view, prefs, save, editing, now, day }) {
  const settings = layout(view, prefs[view]);
  const { order, hidden, wide } = settings;
  const chosen = order.filter((id) => !hidden.includes(id));
  const has = (id) => editing || chosen.includes(id);
  const needsStudio = view !== 'home' && ['shopping', 'workout', 'agenda', 'meals'].some(has);
  const access = useCard(needsStudio ? 'access' : null, { uid });
  const training = useCard(view === 'day' && has('workout') ? 'training' : null, { uid });
  const catalog = useCard(
    view === 'family' && access.data && (has('agenda') || has('meals')) ? 'catalog' : null,
    { uid },
  );
  const available = (id) =>
    id === 'workout'
      ? training.data && access.data !== undefined
      : id === 'shopping'
        ? access.data
        : ['agenda', 'meals'].includes(id)
          ? catalog.data?.[id]
          : true;
  const visible = chosen.filter(available);
  const change = (patch) => save({ [view]: { ...settings, ...patch } });
  const [target, setTarget] = useState(null);
  const active = useRef(null);
  const reorder = (id, to) => {
    if (to && id !== to) change({ order: move(order, id, to) });
  };
  function drag(e) {
    if (!active.current) return;
    const y = e.clientY;
    if (y < 90 || y > innerHeight - 65) window.scrollBy(0, y < 90 ? -16 : 16);
    const dest = document.elementFromPoint(e.clientX, y)?.closest('[data-widget]')?.dataset.widget;
    setTarget(dest);
  }
  function finish() {
    active.current = null;
    setTarget(null);
  }
  const city = typeof prefs.city === 'string' && Object.hasOwn(cities, prefs.city) ? prefs.city : '';
  return (
    <>
      {editing && (
        <div className="hd-edit">
          <span>Drag a handle or use the arrows. Changes save on this device.</span>
          {hidden.filter(available).map((id) => (
            <button key={id} onClick={() => change({ hidden: toggle(hidden, id) })}>
              <Plus />
              {cards[id][0]}
            </button>
          ))}
          <button onClick={() => save({ [view]: layout(view) })}>
            <RotateCcw />
            Reset layout
          </button>
          {city && <button onClick={() => save({ city: '' })}>Clear city</button>}
        </div>
      )}
      {[access, training, catalog].map(
        (r, i) => r.error && <Failure key={i} error="Some apps could not be checked." retry={r.retry} />,
      )}
      <div className="hd-grid">
        {visible.map((id, i) => {
          const title = cards[id][0];
          const isWide = wide.includes(id);
          return (
            <section
              aria-label={title}
              key={id}
              data-widget={id}
              className={'hd-tile' + (isWide ? ' hd-wide' : '') + (target === id ? ' hd-target' : '')}
            >
              {editing && (
                <div className="hd-tools">
                  <span
                    className="hd-handle"
                    aria-hidden="true"
                    onPointerDown={(e) => {
                      active.current = id;
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={drag}
                    onPointerUp={() => {
                      reorder(id, target);
                      finish();
                    }}
                    onPointerCancel={finish}
                  >
                    <GripVertical />
                  </span>
                  <button
                    aria-label={'Move ' + title + ' earlier'}
                    disabled={!i}
                    onClick={() => reorder(id, visible[i - 1])}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label={'Move ' + title + ' later'}
                    disabled={i === visible.length - 1}
                    onClick={() => reorder(id, visible[i + 1])}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    className="hd-resize"
                    aria-label={'Wide ' + title}
                    aria-pressed={isWide}
                    onClick={() => change({ wide: toggle(wide, id) })}
                  >
                    <MoveHorizontal />
                  </button>
                  <button
                    disabled={visible.length === 1}
                    aria-label={'Hide ' + title}
                    onClick={() => change({ hidden: toggle(hidden, id) })}
                  >
                    <X />
                  </button>
                </div>
              )}
              <Card
                {...{
                  id,
                  day,
                  uid,
                  now,
                  city,
                  save,
                  editing,
                  studio: access.data,
                  bins: prefs.bins || {},
                }}
              />
            </section>
          );
        })}
      </div>
      {!visible.length && (
        <p className="hd-error">No cards available. Edit this view to restore cards.</p>
      )}
    </>
  );
}
export default function HomeDashboard({ uid }) {
  const [prefs, setPrefs] = useState(() => preferences(uid));
  const [err, setErr] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [view, setView] = useState(() =>
    location.hash === '#display' || location.hash === '#home'
      ? 'home'
      : location.hash === '#family'
        ? 'family'
        : 'day',
  );
  const [display, setDisplay] = useState(() => location.hash === '#display');
  const [editing, setEditing] = useState(false);
  const root = useRef(null);
  const day = today(now);
  function save(patch) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      localStorage.setItem(preferenceKey(uid), JSON.stringify(next));
      setErr(false);
    } catch {
      setErr(true);
    }
  }
  function show(v, wall = false) {
    setEditing(false);
    setView(v);
    setDisplay(wall);
    history.replaceState(
      history.state,
      '',
      location.pathname + (wall ? '#display' : v === 'day' ? '' : '#' + v),
    );
  }
  function leave() {
    if (document.fullscreenElement === root.current) document.exitFullscreen?.().catch(() => {});
    show('home');
  }
  useEffect(() => {
    function tick() {
      if (!document.hidden) setNow(new Date());
    }
    function key(e) {
      if (e.key === 'Escape') {
        if (display) leave();
        else setEditing(false);
      }
    }
    const timer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('keydown', key);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('keydown', key);
    };
  }, [display]);
  useEffect(() => {
    if (!display) return;
    let lock,
      active = true;
    async function keepAwake() {
      if (document.hidden || !navigator.wakeLock || (lock && !lock.released)) return;
      try {
        const handle = await navigator.wakeLock.request('screen');
        if (active) lock = handle;
        else handle.release();
      } catch {}
    }
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', keepAwake);
      lock?.release();
    };
  }, [display]);
  return (
    <div className={'hd-root' + (display ? ' hd-wall' : '')} ref={root}>
      {!display && <AppHeader title="Home Dashboard" />}
      <main className="hd-main">
        <div className="hd-toolbar">
          {display ? (
            <>
              <h1>
                <House /> Home
              </h1>
              <button onClick={leave}>
                <Minimize />
                Exit display
              </button>
            </>
          ) : (
            <>
              <nav aria-label="Dashboard views">
                {Object.entries(names).map(([key, title], i) => {
                  const Icon = [Sun, Users, House][i];
                  return (
                    <button key={key} aria-pressed={view === key} onClick={() => show(key)}>
                      <Icon />
                      {title}
                    </button>
                  );
                })}
              </nav>
              <div className="hd-actions">
                {!editing && (
                  <button
                    className="hd-display"
                    title="Show Home on a shared screen"
                    aria-label="Display Home on a shared screen"
                    onClick={() => {
                      show('home', true);
                      root.current.requestFullscreen?.().catch(() => {});
                    }}
                  >
                    <Maximize />
                    <span>Display</span>
                  </button>
                )}
                <button
                  className="hd-primary"
                  aria-pressed={editing}
                  onClick={() => setEditing(!editing)}
                >
                  {editing ? (
                    <>
                      <Check /> Done
                    </>
                  ) : (
                    <>
                      <SlidersHorizontal /> Edit
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
        {err && <Failure error="Storage unavailable. Changes last until you leave." />}
        <Board key={view + day} {...{ uid, view, prefs, save, editing, now, day }} />
        {view === 'home' && (
          <p className="hd-foot">
            <LayoutGrid size={15} />{' '}
            {display
              ? 'Home hides personal cards. Anyone can exit to the signed-in account.'
              : 'Display mode shows only this view.'}
          </p>
        )}
      </main>
    </div>
  );
}
