import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, GripVertical, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { orderReminders, dueLabel } from '../lib/reminders';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../lib/AuthContext';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';

const BASE_COLS = 'slug,title,status,due_date,updated_at';
const FULL_COLS = BASE_COLS + ',parent_slug,sort_order';

export default function Reminders() {
  const { supabaseUser } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [subtaskFor, setSubtaskFor] = useState(null);
  const [dragSlug, setDragSlug] = useState(null);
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
        if (error && extended.current) { // migration not applied yet: fall back, list still works
          extended.current = false;
          ({ data, error } = await supabase.from('personal_reminders').select(BASE_COLS).abortSignal(signal));
        }
        if (error) throw error;
        if (active && !signal.aborted) { setItems(data); setError(''); }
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
    if (error && extended.current) {
      extended.current = false;
      ({ data, error } = await supabase.from('personal_reminders')
        .insert({ title: fields.title, due_date: fields.due_date || null }).select(BASE_COLS).single());
    }
    return { data, error };
  }

  async function addReminder(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const siblings = (items || []).filter(i => !i.parent_slug && i.status !== 'completed');
    const maxOrder = siblings.reduce((m, i) => Math.max(m, i.sort_order ?? 0), 0);
    setBusy(true);
    const { data, error } = await insertReminder({
      title: form.elements.title.value.trim(),
      due_date: form.elements.date.value || null,
      sort_order: maxOrder + 1000,
    });
    if (error) setError('Couldn’t save the reminder. Please try again.');
    else { form.reset(); setItems(old => [...(old || []), data]); refresh(); }
    setBusy(false);
  }

  async function addSubtask(event, parent) {
    event.preventDefault();
    const form = event.currentTarget;
    const siblings = (items || []).filter(i => i.parent_slug === parent.slug);
    const maxOrder = siblings.reduce((m, i) => Math.max(m, i.sort_order ?? 0), 0);
    setBusy(true);
    const { data, error } = await insertReminder({
      title: form.elements.title.value.trim(),
      parent_slug: parent.slug,
      sort_order: maxOrder + 1000,
    });
    if (error || (extended.current === false && !data.parent_slug)) {
      if (data) setItems(old => [...(old || []), data]);
      setError(extended.current ? 'Couldn’t save the subtask. Please try again.'
        : 'Subtasks need the reminders database update first — added as a regular reminder instead.');
    } else setItems(old => [...(old || []), data]);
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

  // Drag to reorder among siblings (same parent). Pointer-based so it works
  // with touch; order persists via sort_order when the migration is applied.
  function startDrag(event, item, siblings) {
    event.preventDefault();
    const listEl = event.currentTarget.closest('[data-reminder-list]');
    if (!listEl) return;
    const rows = [...listEl.querySelectorAll(`[data-sibling-of="${item.parent_slug || 'top'}"]`)];
    const order = siblings.map(s => s.slug);
    let current = order.indexOf(item.slug);
    setDragSlug(item.slug);
    const move = e => {
      const y = e.clientY;
      let target = current;
      rows.forEach((row, idx) => {
        const r = row.getBoundingClientRect();
        if (y > r.top + r.height / 2) target = idx;
      });
      if (target !== current) {
        const next = [...order];
        next.splice(current, 1); next.splice(target, 0, item.slug);
        order.splice(0, order.length, ...next);
        current = target;
        setItems(old => (old || []).map(row => {
          const pos = order.indexOf(row.slug);
          return pos >= 0 ? { ...row, sort_order: (pos + 1) * 1000 } : row;
        }));
      }
    };
    const up = async () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDragSlug(null);
      if (!extended.current) return; // local order only until migration runs
      await Promise.all(order.map((slug, idx) => supabase.from('personal_reminders')
        .update({ sort_order: (idx + 1) * 1000 }).eq('slug', slug)));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  const { active, completed, children } = orderReminders(items || []);

  function row(item, siblings, depth = 0) {
    const kids = children.get(item.slug) || [];
    const done = item.status === 'completed';
    const isCollapsed = collapsed.has(item.slug);
    return (
      <li key={item.slug} data-sibling-of={item.parent_slug || 'top'}
        className="flex gap-2 items-center p-3"
        style={{
          marginLeft: depth * 28,
          opacity: done ? 0.55 : 1,
          background: dragSlug === item.slug ? '#eef5ef' : undefined,
        }}>
        <button type="button" className="olt-quiet" aria-label={'Drag to reorder ' + item.title}
          style={{ touchAction: 'none', cursor: 'grab', minWidth: 36, paddingInline: 4 }}
          onPointerDown={e => startDrag(e, item, siblings)}>
          <GripVertical size={17} />
        </button>
        <button type="button" className="olt-quiet" aria-label={(done ? 'Undo ' : 'Complete ') + item.title}
          aria-pressed={done} disabled={busy} onClick={() => toggle(item)}
          style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
          {done ? 'Undo' : <Check size={17} />}
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <strong style={{ textDecoration: done ? 'line-through' : undefined }}>{item.title}</strong>
          {item.due_date && <p className="text-sm text-gray-500">{dueLabel(item.due_date)}</p>}
        </div>
        {kids.length > 0 && (
          <button type="button" className="olt-quiet" aria-expanded={!isCollapsed}
            aria-label={(isCollapsed ? 'Expand subtasks of ' : 'Collapse subtasks of ') + item.title}
            onClick={() => setCollapsed(old => {
              const next = new Set(old);
              isCollapsed ? next.delete(item.slug) : next.add(item.slug);
              return next;
            })}>
            {isCollapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
          </button>
        )}
        {depth === 0 && !done && (
          <button type="button" className="olt-quiet" aria-label={'Add subtask to ' + item.title}
            style={{ whiteSpace: 'nowrap' }} onClick={() => setSubtaskFor(subtaskFor === item.slug ? null : item.slug)}>
            <Plus size={15} /> Subtask
          </button>
        )}
      </li>
    );
  }

  function branch(item, siblings, depth = 0) {
    const kids = children.get(item.slug) || [];
    return [
      row(item, siblings, depth),
      ...(collapsed.has(item.slug) ? [] : kids.map(kid => row(kid, kids, depth + 1))),
      ...(subtaskFor === item.slug ? [(
        <li key={item.slug + '-add'} style={{ marginLeft: 28 }} className="p-3">
          <form className="flex gap-2" onSubmit={e => addSubtask(e, item)}>
            <input name="title" required pattern=".*\S.*" maxLength={200} autoFocus
              placeholder="Subtask" aria-label="Subtask title"
              className="p-3 font-normal text-base" style={{ flex: 1, minWidth: 0 }} />
            <button className="primary" disabled={busy}><Plus size={17} />Add</button>
          </form>
        </li>
      )] : []),
    ];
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
      {!error && !items?.length && <p className="ui-empty panel">{items ? 'No reminders yet. Add one below.' : 'Loading…'}</p>}
      {!!items?.length && (
        <ul className="panel divide-y" data-reminder-list>
          {active.flatMap(item => branch(item, active))}
          {completed.flatMap(item => branch(item, completed))}
        </ul>
      )}
      <form className="panel p-4 reminder-add-form mt-6" onSubmit={addReminder}>
        <label className="text-sm font-bold reminder-title-field">What do you need to do?
          <input name="title" required pattern=".*\S.*" maxLength={200} placeholder="Add a reminder" className="block mt-2 p-3 w-full font-normal text-base" /></label>
        <label className="text-sm font-bold">Due date (optional)
          <input type="date" name="date" className="block mt-2 p-3 w-full font-normal text-base" /></label>
        <button className="primary" disabled={busy}><Plus size={17} />Add</button>
      </form>
    </main>
  </>;
}
