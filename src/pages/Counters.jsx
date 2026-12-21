import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, Hash, Minus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { MAX_COUNT, counterToday, counterDayOffset, counterLabel, previewCount, copyCounters, groupCounters } from '../lib/counters';

const fields = 'id,day,person,label,total';

function CounterRow({ row, onSaved, onPending, onRemove, blocked, removalBlocked }) {
  const confirmed = useRef(row.total);
  const queue = useRef([]);
  const running = useRef(false);
  const mounted = useRef(true);
  const [value, setValue] = useState(row.total);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function tap(delta) {
    if (blocked || failed) return;
    const next = previewCount(confirmed.current, [...queue.current, delta]);
    if (next === previewCount(confirmed.current, queue.current)) return;
    queue.current.push(delta);
    setValue(next);
    if (running.current) return;
    running.current = true;
    setSaving(true);
    onPending(row.id, true);
    try {
      // Serialize taps for this row. Each delta is atomic in Postgres, including on other devices.
      while (mounted.current && queue.current.length) {
        const { data, error } = await supabase.rpc('adjust_daily_counter', {
          p_id: row.id, p_delta: queue.current[0],
        });
        if (error || !Number.isInteger(data)) throw new Error('Unconfirmed counter update');
        confirmed.current = data;
        queue.current.shift();
        if (mounted.current) {
          setValue(previewCount(data, queue.current));
          onSaved(row.id, data);
        }
      }
    } catch {
      // A network failure may have happened after commit. Never retry an ambiguous increment.
      queue.current = [];
      if (mounted.current) {
        setValue(confirmed.current);
        setFailed(true);
      }
    } finally {
      running.current = false;
      if (mounted.current) {
        setSaving(false);
        onPending(row.id, false);
      }
    }
  }

  const name = row.person ? row.label + ' for ' + row.person : row.label;
  return <li className="p-4 sm:p-5 flex flex-wrap items-center gap-3">
    <div className="min-w-0 flex-1" style={{ minWidth: 120 }}>
      <strong className="block text-base sm:text-lg">{row.label}</strong>
      {failed ? <p className="text-sm mt-1 text-red-800" role="alert">Could not confirm all taps. Refresh before continuing.</p>
        : saving ? <p className="text-xs text-gray-600 mt-1" role="status">Saving…</p> : null}
    </div>
    <div className="flex flex-wrap justify-end items-center gap-2 ml-auto">
      <button type="button" className="olt-quiet" style={{ width: 48, height: 48, padding: 0, justifyContent: 'center', touchAction: 'manipulation' }}
        aria-label={'Decrease ' + name} onClick={() => tap(-1)} disabled={blocked || failed || value === 0}>
        <Minus size={22} aria-hidden />
      </button>
      <output className="text-3xl text-center font-bold tabular-nums" style={{ minWidth: '3ch', fontSize: value >= 1000000 ? 16 : undefined }}
        aria-label={name + ' count'} aria-live="polite">{failed ? '—' : value.toLocaleString()}</output>
      <button type="button" className="primary" style={{ width: 56, height: 52, padding: 0, justifyContent: 'center', touchAction: 'manipulation' }}
        aria-label={'Increase ' + name} onClick={() => tap(1)} disabled={blocked || failed || value >= MAX_COUNT}>
        <Plus size={26} aria-hidden />
      </button>
      <button type="button" className="olt-quiet" style={{ width: 44, height: 44, padding: 0, justifyContent: 'center' }}
        aria-label={'Remove ' + name} onClick={() => onRemove(row)} disabled={removalBlocked || saving || failed}>
        <Trash2 size={17} aria-hidden />
      </button>
    </div>
  </li>;
}

export default function Counters() {
  const [today, setToday] = useState(counterToday);
  const [day, setDay] = useState(counterToday);
  const [rows, setRows] = useState(null);
  const [previous, setPrevious] = useState([]);
  const [revision, refresh] = useState(0);
  const [label, setLabel] = useState('');
  const [person, setPerson] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(new Set());
  const inFlight = busy || pending.size > 0;
  const lock = useRef(false);
  const labelInput = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setToday(counterToday()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setRows(null);
    setPrevious([]);
    setError('');
    async function load() {
      try {
        const table = () => supabase.from('daily_counters').select(fields).order('person').order('label').abortSignal(controller.signal);
        const [current, yesterday] = await Promise.all([table().eq('day', day), table().eq('day', counterDayOffset(day, -1))]);
        if (!active) return;
        if (current.error || yesterday.error) throw new Error('Could not load counters');
        setRows(current.data);
        setPrevious(yesterday.data);
      } catch {
        if (active) setError('Could not load counters. Refresh to try again.');
      }
    }
    load();
    return () => { active = false; controller.abort(); };
  }, [day, revision]);

  useEffect(() => {
    function pull(event) {
      event.preventDefault();
      if (!inFlight) refresh(n => n + 1);
    }
    function beforeUnload(event) {
      if (inFlight) { event.preventDefault(); event.returnValue = ''; }
    }
    window.addEventListener('olt-pull-refresh', pull);
    if (inFlight) window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('olt-pull-refresh', pull);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [inFlight]);

  function changeDay(next) {
    if (!next || inFlight || next < '1900-01-01' || next > today || next === day) return;
    setRows(null);
    setPrevious([]);
    setMessage('');
    setDay(next);
  }
  function onPending(id, active) {
    setPending(old => {
      const next = new Set(old);
      if (active) next.add(id); else next.delete(id);
      return next;
    });
  }
  function onSaved(id, total) {
    setRows(old => old?.map(row => row.id === id ? { ...row, total } : row));
  }
  async function insert(payload, isCopy) {
    if (lock.current || inFlight || !rows) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data, error } = await supabase.from('daily_counters').insert(payload).select(fields);
      if (error) {
        if (error.code === '23505') { setError('That counter already exists for this person and day. Refresh if it was added on another device.'); return; }
        throw error;
      }
      setRows(old => [...old, ...data]);
      if (isCopy) setMessage('Copied ' + data.length + ' counter' + (data.length === 1 ? '' : 's') + ' at zero.');
      else { setLabel(''); setMessage('Counter added.'); labelInput.current?.focus(); }
    } catch {
      setError('Could not confirm the new counter. Refresh before trying again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function add(event) {
    event.preventDefault();
    const cleaned = label.trim(), nickname = person.trim();
    if (!cleaned) { setError('Enter a counter label.'); return; }
    insert([{ day, label: cleaned, person: nickname }], false);
  }
  async function remove(row) {
    if (lock.current || inFlight || !window.confirm('Remove this counter and its count for the selected day?')) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { error } = await supabase.from('daily_counters').delete().eq('id', row.id).select('id').single();
      if (error) throw error;
      setRows(old => old.filter(item => item.id !== row.id));
      setMessage('Counter removed.');
    } catch {
      setError('Could not confirm removal. Refresh before trying again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const missing = rows ? copyCounters(rows, previous, day) : [];
  const groups = groupCounters(rows || []);
  const people = [...new Set([...(rows || []), ...previous].map(row => row.person).filter(Boolean))].sort();
  const total = rows?.reduce((sum, row) => sum + row.total, 0);

  return <>
    <header className="entry-bar">
      <Brand />
      <div className="flex items-center gap-2"><a href="/apps/"><ArrowLeft aria-hidden />All apps</a><SignOut /></div>
    </header>
    <main className="content pb-12" style={{ maxWidth: 820 }}>
      <header className="page-head flex-wrap gap-3">
        <div><h1>Counters</h1><p>Count anything, by person and day.</p></div>
        <button className="olt-quiet" type="button" onClick={() => refresh(n => n + 1)} disabled={inFlight}>
          <RefreshCw size={17} aria-hidden /> Refresh
        </button>
      </header>

      <section className="panel p-4 sm:p-5" aria-label="Select a day">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="olt-quiet" aria-label="Previous day" disabled={inFlight || day === '1900-01-01'}
            onClick={() => changeDay(counterDayOffset(day, -1))}><ChevronLeft aria-hidden /></button>
          <label className="flex-1 text-center">
            <span className="block text-xs font-semibold text-gray-600">{day === today ? 'TODAY' : 'SELECTED DAY'} · Pacific time</span>
            <input aria-label="Counter date" type="date" value={day} min="1900-01-01" max={today} disabled={inFlight}
              className="w-full mt-1 p-2 text-center font-semibold" onChange={e => changeDay(e.target.value)} />
          </label>
          <button type="button" className="olt-quiet" aria-label="Next day" disabled={inFlight || day >= today}
            onClick={() => changeDay(counterDayOffset(day, 1))}><ChevronRight aria-hidden /></button>
          {day !== today && <button type="button" className="olt-quiet" disabled={inFlight} onClick={() => changeDay(today)}>Today</button>}
        </div>
        <div className="mt-4 pt-4 border-t flex items-center justify-between gap-3 flex-wrap">
          <div><strong>{counterLabel(day)}</strong><p className="text-sm text-gray-600">{rows ? rows.length + ' counters' : error ? 'Unavailable' : 'Loading counters…'}</p></div>
          <div className="text-right"><p className="text-sm text-gray-600">Saved total</p><p className="font-bold text-3xl tabular-nums">{total?.toLocaleString() ?? '—'}</p></div>
        </div>
      </section>

      <form className="panel mt-5 p-4 sm:p-5 grid gap-3" onSubmit={add}>
        <h2>Add counter</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Counter label
            <input ref={labelInput} className="w-full block p-3 mt-1 font-normal text-base" required maxLength={120}
              placeholder="e.g. Asked for a snack" value={label} onChange={e => setLabel(e.target.value)} />
          </label>
          <label className="text-sm font-semibold">Person (optional)
            <input className="w-full block p-3 mt-1 font-normal text-base" maxLength={60} list="counter-people"
              placeholder="e.g. Child 1 or Me" value={person} onChange={e => setPerson(e.target.value)} />
            <datalist id="counter-people">{people.map(name => <option value={name} key={name} />)}</datalist>
          </label>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <button className="primary" disabled={!rows || inFlight || !label.trim()}><Plus size={19} aria-hidden /> Add row</button>
          {missing.length > 0 && <button type="button" className="olt-quiet" onClick={() => insert(missing, true)} disabled={inFlight}>
            <Copy size={17} aria-hidden /> Copy yesterday's rows ({missing.length})
          </button>}
        </div>
        <p className="text-xs text-gray-600">Saved to your account; use nicknames instead of sensitive details. <a href="/privacy/" className="underline">Privacy &amp; help</a></p>
      </form>

      {error && <p className="mt-4 text-red-800 font-semibold" role="alert">{error}</p>}
      {message && <p className="mt-4 text-emerald-800" role="status">{message}</p>}
      {rows?.length === 0 && <div className="panel p-8 mt-5 text-center">
        <Hash className="mx-auto text-emerald-800" size={36} aria-hidden />
        <h2 className="mt-3">Nothing counted yet</h2>
        <p className="mt-2 text-gray-600">Add a row above{missing.length ? ' or copy yesterday’s rows' : ''} to get started.</p>
      </div>}
      {groups.map(([name, items]) => <section className="mt-6" key={name} aria-label={name || 'No person assigned'}>
        <div className="flex justify-between items-center gap-2 mb-2"><h2>{name || 'Unassigned'}</h2>
          <span className="text-sm text-gray-600">{items.length} {items.length === 1 ? 'counter' : 'counters'}</span></div>
        <ul className="panel divide-y">
          {items.map(row => <CounterRow row={row} key={row.id} onSaved={onSaved} onPending={onPending} onRemove={remove} blocked={busy} removalBlocked={inFlight} />)}
        </ul>
      </section>)}
    </main>
  </>;
}
