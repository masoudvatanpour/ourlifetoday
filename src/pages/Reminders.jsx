import ReminderSchedules from '../components/ReminderSchedules';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, EllipsisVertical, X, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { orderReminders, dueLabel, reminderDropIndex } from '../lib/reminders';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../lib/AuthContext';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';

const BASE_COLS = 'slug,title,status,due_date,updated_at';
const FULL_COLS = BASE_COLS + ',parent_slug,sort_order';

// Only a genuinely missing parent_slug/sort_order column (migration not yet
// applied) may fall back to base columns. RLS/network/other errors must
// surface — retrying an insert after those can duplicate or silently drop
// the subtask/order fields.
const isMissingColumn = error => !!error && (
  error.code === '42703' || error.code === 'PGRST204' ||
  /(parent_slug|sort_order)/.test(error.message || '') &&
  /(does not exist|schema cache|column)/i.test(error.message || '')
);

export default function Reminders() {
  const { supabaseUser } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [subtaskFor, setSubtaskFor] = useState(null);
  const [dragSlug, setDragSlug] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const dragCleanup = useRef(null);
  useEffect(() => () => dragCleanup.current?.(), []);
  const poll = useRef(null);
  const extended = useRef(true); // parent_slug/sort_order columns exist (migration applied)
  const refresh = () => poll.current?.refresh();

  useEffect(() => {
    let active = true;
    poll.current = startBoundedPoll({
      key: 'reminders', authKey: 'reminders:' + supabaseUser?.id, policy: pollPolicies.reminders, automatic: false,
      read: async signal => {
        let { data, error } = await supabase.from('personal_reminders')
          .select(extended.current ? FULL_COLS : BASE_COLS).abortSignal(signal);
        if (error && extended.current && isMissingColumn(error)) { // migration not applied yet: fall back, list still works
          extended.current = false;
          ({ data, error } = await supabase.from('personal_reminders').select(BASE_COLS).abortSignal(signal));
        }
        if (error) throw error;
        if (active && !signal.aborted && !dragCleanup.current) { setItems(data); setError(''); }
        return { empty: !data.length };
      },
      onError: () => { if (active) setError('Couldn’t load reminders. Showing last loaded data, if available.'); },
      onPause: () => { if (active) setError('Refresh paused. Reminders may be out of date.'); },
    });
    const pull = event => { event.preventDefault(); refresh(); };
    window.addEventListener('olt-pull-refresh', pull);
    return () => { active = false; poll.current.stop(); window.removeEventListener('olt-pull-refresh', pull); };
  }, []);

  async function insertReminder(fields) {
    const payload = extended.current ? fields : { title: fields.title, due_date: fields.due_date || null };
    let { data, error } = await supabase.from('personal_reminders').insert(payload)
      .select(extended.current ? FULL_COLS : BASE_COLS).single();
    if (error && extended.current && isMissingColumn(error)) {
      extended.current = false;
      ({ data, error } = await supabase.from('personal_reminders')
        .insert({ title: fields.title, due_date: fields.due_date || null }).select(BASE_COLS).single());
    }
    return { data, error };
  }

  // Persist a sibling order, writing only rows whose sort_order changes.
  // On any failure, revert to the pre-change list and surface the error —
  // never silently diverge from the server.
  async function persistOrder(order, prevItems) {
    if (!extended.current) return true; // local order only until migration runs
    const prevBySlug = new Map((prevItems || []).map(row => [row.slug, row]));
    const changed = order
      .map((slug, idx) => ({ slug, sort_order: (idx + 1) * 1000 }))
      .filter(({ slug, sort_order }) => prevBySlug.get(slug)?.sort_order !== sort_order);
    if (!changed.length) return true;
    const results = await Promise.all(changed.map(({ slug, sort_order }) =>
      supabase.from('personal_reminders').update({ sort_order }).eq('slug', slug)));
    if (results.some(r => r.error)) {
      setItems(prevItems);
      setError('Couldn’t save the new order. Please try again.');
      refresh();
      return false;
    }
    return true;
  }

  const withOrder = (list, order) => (list || []).map(row => {
    const pos = order.indexOf(row.slug);
    return pos >= 0 ? { ...row, sort_order: (pos + 1) * 1000 } : row;
  });

  // Append after existing siblings. Rows with null sort_order sort last, so
  // a numeric value would leapfrog them: normalize the whole sibling list
  // (locally, then persist changed rows) whenever nulls are present.
  async function appendReminder(fields, siblings) {
    const hasNulls = siblings.some(i => i.sort_order == null);
    const maxOrder = siblings.reduce((m, i) => Math.max(m, i.sort_order ?? 0), 0);
    const result = await insertReminder({
      ...fields,
      sort_order: hasNulls ? (siblings.length + 1) * 1000 : maxOrder + 1000,
    });
    if (!result.error && result.data && hasNulls && extended.current) {
      const order = [...siblings.map(i => i.slug), result.data.slug];
      const prev = [...(items || []), result.data];
      setItems(withOrder(prev, order));
      await persistOrder(order, prev);
    }
    return result;
  }

  async function addReminder(event) {
    event.preventDefault();
    if (busy || dragSlug || !items) return;
    const form = event.currentTarget;
    const siblings = orderReminders(items || []).active;
    setBusy(true);
    const { data, error } = await appendReminder({
      title: form.elements.title.value.trim(),
      due_date: form.elements.date.value || null,
    }, siblings);
    if (error) setError('Couldn’t save the reminder. Please try again.');
    else {
      form.reset();
      setItems(old => (old || []).some(row => row.slug === data.slug) ? old : [...(old || []), data]);
      refresh();
    }
    setBusy(false);
  }

  async function addSubtask(event, parent) {
    event.preventDefault();
    const form = event.currentTarget;
    const siblings = (orderReminders(items || []).children.get(parent.slug) || [])
      .filter(child => child.status !== 'completed');
    setBusy(true);
    const { data, error } = await appendReminder({
      title: form.elements.title.value.trim(),
      parent_slug: parent.slug,
    }, siblings);
    if (error || (extended.current === false && !data.parent_slug)) {
      if (data) setItems(old => (old || []).some(row => row.slug === data.slug) ? old : [...(old || []), data]);
      setError(extended.current ? 'Couldn’t save the subtask. Please try again.'
        : 'Subtasks need the reminders database update first — added as a regular reminder instead.');
    } else setItems(old => (old || []).some(row => row.slug === data.slug) ? old : [...(old || []), data]);
    setSubtaskFor(null);
    setBusy(false);
  }

  async function toggle(item) {
    setBusy(true);
    const { data, error } = await supabase.from('personal_reminders')
      .update({ status: item.status === 'completed' ? 'active' : 'completed', updated_at: new Date().toISOString() })
      .eq('slug', item.slug).select(extended.current ? FULL_COLS : BASE_COLS).single();
    if (error) setError('Couldn’t save the reminder. Please try again.');
    else { setItems(old => (old || []).map(row => row.slug === data.slug ? data : row)); refresh(); }
    setBusy(false);
  }

  async function removeReminder(item) {
    setBusy(true);
    try {
      const { data, error } = await supabase.from('personal_reminders')
        .delete().eq('slug', item.slug).select('slug').single();
      if (error || data?.slug !== item.slug) throw new Error('Delete not confirmed');
      setItems(old => (old || []).filter(row => row.slug !== item.slug)
        .map(row => row.parent_slug === item.slug ? { ...row, parent_slug: null } : row));
      setDeleting(null);
      if (subtaskFor === item.slug) setSubtaskFor(null);
      refresh();
    } catch {
      setError('Couldn’t confirm deletion. Reload to check the list.');
    } finally {
      setBusy(false);
    }
  }

  // Drag or use arrow keys to reorder among siblings (same section + same parent). The row
  // lifts with a shadow and follows the pointer while siblings slide aside
  // to open a gap; the order commits once on drop, so nothing flashes
  // through intermediate orders. Pointer-based so it works with touch.
  function startDrag(event, item, siblings, section) {
    if (busy || dragSlug) return;
    if (event.button != null && event.button !== 0) return;
    event.preventDefault();
    const scope = section + ':' + (item.parent_slug || 'top');
    const listEl = event.currentTarget.closest('[data-reminder-list]');
    if (!listEl) return;
    // Rows are looked up by scope+slug at drag start. They never reorder
    // during the drag (only transforms move), so these stay valid, and the
    // scope keeps active/completed/subtask rows from bleeding into each
    // other's index math at section boundaries.
    const rows = siblings.map(sib =>
      listEl.querySelector(`[data-drag-scope="${scope}"][data-slug="${CSS.escape(sib.slug)}"]`));
    if (rows.some(row => !row)) return;
    const order = siblings.map(sib => sib.slug);
    const from = order.indexOf(item.slug);
    let target = from;
    const dragged = rows[from];
    const startRect = dragged.getBoundingClientRect();
    const height = startRect.height;
    const rects = rows.map(row => row.getBoundingClientRect());
    const minDy = rects[0].top - startRect.top;
    const maxDy = rects[rects.length - 1].bottom - startRect.bottom;
    const startY = event.clientY + window.scrollY;
    let pointerY = event.clientY;
    let frame;
    const pointerId = event.pointerId;
    const prevItems = items;
    setDragSlug(item.slug);
    dragged.style.transition = 'none';
    rows.forEach((row, idx) => {
      if (idx !== from) row.style.transition = 'transform 180ms ease';
    });

    const shiftSiblings = () => {
      rows.forEach((row, idx) => {
        if (idx === from) return;
        const shift = from < idx && idx <= target ? -height
          : target <= idx && idx < from ? height : 0;
        row.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    // Compare the moving edge with each sibling's midpoint. A tall branch
    // can now move past a short final row even with its position clamped.
    const position = () => {
      const dy = Math.max(minDy, Math.min(maxDy, pointerY + window.scrollY - startY));
      dragged.style.transform = `translateY(${dy}px) scale(1.02)`;
      const next = reminderDropIndex(rects, from, dy);
      if (next !== target) { target = next; shiftSiblings(); }
      return dy;
    };
    const autoScroll = () => {
      frame = null;
      const dy = position();
      const step = pointerY < 90 && dy > minDy ? -10
        : pointerY > window.innerHeight - 90 && dy < maxDy ? 10 : 0;
      if (!step) return;
      const before = window.scrollY;
      window.scrollBy({ top: step, behavior: 'instant' });
      if (before !== window.scrollY) frame = requestAnimationFrame(autoScroll);
    };
    const move = e => {
      if (e.pointerId !== pointerId) return;
      pointerY = e.clientY;
      if (frame == null) frame = requestAnimationFrame(autoScroll);
    };
    const cleanup = () => {
      cancelAnimationFrame(frame);
      dragCleanup.current = null;
      window.removeEventListener('blur', cleanup);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      rows.forEach(row => { row.style.transform = ''; row.style.transition = ''; });
      setDragSlug(null);
    };
    const up = async e => {
      if (e.pointerId !== pointerId) return;
      pointerY = e.clientY;
      position();
      cleanup();
      if (target === from) return;
      const next = [...order];
      next.splice(from, 1); next.splice(target, 0, item.slug);
      setItems(old => withOrder(old, next));
      setBusy(true);
      try { await persistOrder(next, prevItems); } finally { setBusy(false); }
    };
    const cancel = e => { if (e.pointerId === pointerId) cleanup(); };
    const key = e => { if (e.key === 'Escape') cleanup(); };
    dragCleanup.current = cleanup;
    window.addEventListener('blur', cleanup);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
  }

  // Keyboard alternative to dragging: focus the grip, ArrowUp/ArrowDown.
  async function moveByKey(event, item, siblings) {
    if (busy || dragSlug) return;
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    const order = siblings.map(sib => sib.slug);
    const from = order.indexOf(item.slug);
    const target = from + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    next.splice(from, 1); next.splice(target, 0, item.slug);
    const prevItems = items;
    setItems(old => withOrder(old, next));
    setBusy(true);
    try { await persistOrder(next, prevItems); } finally { setBusy(false); }
  }

  const { active, completed, children } = orderReminders(items || []);

  function row(item, siblings, depth = 0, section = 'active') {
    const kids = children.get(item.slug) || [];
    const done = item.status === 'completed';
    const movable = deleting !== item.slug && section === 'active' && !done && siblings.length > 1;
    const openKids = kids.filter(child => child.status !== 'completed');
    const isCollapsed = collapsed.has(item.slug);
    return (
      <li key={item.slug} data-slug={item.slug}
        data-drag-scope={section + ':' + (item.parent_slug || 'top')}
        className={'reminder-branch' + (dragSlug === item.slug ? ' reminder-dragging' : '')}>
        <div className="reminder-row">
          <div className="reminder-heading">
            {movable && <span role="group" tabIndex={0} className="reminder-grip" aria-keyshortcuts="ArrowUp ArrowDown" aria-label={'Drag to reorder ' + item.title}
              style={{ touchAction: 'none', cursor: 'grab', minWidth: 44, minHeight: 44, paddingInline: 4 }}
              onPointerDown={e => startDrag(e, item, siblings, section)}
              onKeyDown={e => moveByKey(e, item, siblings)}>
              <EllipsisVertical size={21} aria-hidden="true" />
            </span>}
            <div className="reminder-desc" style={{ color: done ? '#586475' : undefined }}>
              <strong style={{ textDecoration: done ? 'line-through' : undefined }}>{item.title}</strong>
              {item.due_date && <p className="text-sm text-gray-500">{dueLabel(item.due_date)}</p>}
            </div>
          </div>
          <div className="reminder-controls">
            {deleting === item.slug ? (
              <div className="reminder-confirm" onKeyDown={e => {
                if (e.key === 'Escape' && !busy) setDeleting(null);
              }}>
                {kids.length > 0 && <span>Subtasks will stay as reminders.</span>}
                <button type="button" className="olt-quiet" autoFocus disabled={busy}
                  onClick={() => setDeleting(null)}>Cancel</button>
                <button type="button" className="olt-quiet reminder-delete" disabled={busy || !!dragSlug}
                  aria-label={'Delete permanently: ' + item.title} onClick={() => removeReminder(item)}>Delete</button>
              </div>
            ) : <>
              <button type="button" className="olt-quiet reminder-toggle" aria-label={(done ? 'Undo ' : 'Complete ') + item.title}
                aria-pressed={done} disabled={busy} onClick={() => toggle(item)}
                style={{ whiteSpace: 'nowrap', flexShrink: 0, minHeight: 44 }}>
                {done ? 'Undo' : <Check size={17} />}
              </button>
              <button type="button" className="olt-quiet reminder-delete" disabled={busy || !!dragSlug}
                aria-label={'Delete ' + item.title} onClick={() => setDeleting(item.slug)}>
                <X size={18} aria-hidden="true" />
              </button>
              {kids.length > 0 && (
                <button type="button" className="olt-quiet reminder-expand" aria-expanded={!isCollapsed}
                  aria-label={(isCollapsed ? 'Expand subtasks of ' : 'Collapse subtasks of ') + item.title}
                  style={{ minWidth: 44, minHeight: 44 }}
                  onClick={() => setCollapsed(old => {
                    const next = new Set(old);
                    isCollapsed ? next.delete(item.slug) : next.add(item.slug);
                    return next;
                  })}>
                  {isCollapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
                </button>
              )}
              {depth === 0 && !done && (
                <button type="button" className="olt-quiet reminder-add-subtask" aria-label={'Add subtask to ' + item.title}
                  style={{ whiteSpace: 'nowrap', minHeight: 44 }} onClick={() => setSubtaskFor(subtaskFor === item.slug ? null : item.slug)}>
                  <Plus size={15} /> Subtask
                </button>
              )}
            </>}
          </div>
        </div>
        {!depth && !isCollapsed && kids.length > 0 && (
          <ul className="reminder-children divide-y" aria-label={'Subtasks of ' + item.title}>
            {kids.map(kid => row(kid, openKids, 1, section))}
          </ul>
        )}
        {!depth && !done && subtaskFor === item.slug && (
          <form className="flex gap-2 p-3 ml-5" onSubmit={e => addSubtask(e, item)}>
            <input name="title" required pattern=".*\S.*" maxLength={200} autoFocus
              placeholder="Subtask" aria-label="Subtask title"
              className="p-3 font-normal text-base" style={{ flex: 1, minWidth: 0 }} />
            <button className="primary" disabled={busy}><Plus size={17} />Add</button>
          </form>
        )}
      </li>
    );
  }

  return <>
    <AppHeader title="Reminders" />
    <main className="content" style={{ maxWidth: 760 }}>
      <header className="page-head" style={{ marginBottom: 14 }}>
        <h1>Reminders</h1>
        <button type="button" className="olt-quiet" aria-label="Refresh reminders" onClick={refresh}>
          <RefreshCw size={17} />
        </button>
      </header>
      {error && <p role="alert" className="ui-banner mb-4 text-red-800 font-semibold">{error} <button className="underline" onClick={refresh}>Reload</button></p>}
      {!error && !items && <p role="status">Loading…</p>}
      <section className="panel" aria-label="Active reminders">
        <ul className="divide-y" data-reminder-list aria-label="Active">
          {active.map(item => row(item, active))}
        </ul>
        <form className="reminder-add-form" onSubmit={addReminder}>
          <input name="title" required pattern=".*\S.*" maxLength={200}
            aria-label="Add a reminder" placeholder="Add a reminder" />
          <label className="reminder-date">
            <span>Due date</span>
            <input type="date" name="date" aria-label="Due date (optional)" />
          </label>
          <button className="primary" aria-label="Add reminder" disabled={busy || !!dragSlug || !items}>
            <Plus size={20} aria-hidden="true" />
          </button>
        </form>
      </section>
      <ReminderSchedules />
      {completed.length > 0 && (
        <section className="reminder-completed" aria-labelledby="completed-heading">
          <h2 id="completed-heading">Completed <span>{completed.length}</span></h2>
          <ul className="panel divide-y" aria-label="Completed reminders">
            {completed.map(item => row(item, completed, 0, 'completed'))}
          </ul>
        </section>
      )}
    </main>
  </>;
}
