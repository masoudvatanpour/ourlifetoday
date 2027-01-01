import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Ellipsis, Pencil, Plus, Printer, RotateCcw, Share2, Target, X } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';
import {
  CADENCES, DEFAULT_YEAR, GOAL_ICONS, MAX_PERIOD_TARGET, MAX_TITLE, PRESET_AREAS,
  currentStreak, goalProgress, goalTargetLabel, groupGoalsByArea, mergeYearChoices,
  overallScore, resolvePendingLog, scorecardGroups, shouldClearFailedLoads, validateGoalInput,
  visibleScorecardGoals, yearLogBounds,
  yearlyLoggingOpen, yearlyToday, yearSummary,
} from '../lib/yearlyGoals';
import './YearlyGoals.css';

const goalFields = 'id,title,icon,area,year,cadence,period_target,archived_at,completed_at,created_at,updated_at';
const logFields = 'id,goal_id,logged_on,note,created_at';
const blank = {
  title: '', icon: '🎯', area: 'Family', customArea: '', year: DEFAULT_YEAR,
  cadence: 'yearly', period_target: 5,
};
const cadenceLabels = { milestone: 'By year end', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly' };

function Ring({ done, target, label, size = 72, complete = false }) {
  const ratio = complete ? 1 : (target ? Math.min(1, done / target) : 0);
  const radius = 28;
  const circ = 2 * Math.PI * radius;
  return <div className="yg-ring" style={{ width: size, height: size }}>
    <svg viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r={radius} fill="none" stroke="#dfe6e1" strokeWidth="7" />
      <circle className="yg-ring-value" cx="36" cy="36" r={radius} fill="none" stroke="#164e3d" strokeWidth="7"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - ratio)} strokeLinecap="round"
        transform="rotate(-90 36 36)" />
      <text x="36" y="40" textAnchor="middle" fontSize="12">{done}/{target}</text>
    </svg>
    <span className="sr-only">{label}</span>
  </div>;
}


const HIDDEN_KEY = 'olt:yearly-goals:scorecard-hidden:v1';
function localHidden() {
  try { return new Set(JSON.parse(window.localStorage.getItem(HIDDEN_KEY) || '[]')); }
  catch { return new Set(); }
}
function saveLocalHidden(ids) {
  try { window.localStorage.setItem(HIDDEN_KEY, JSON.stringify([...ids])); } catch { /* device storage is a fallback */ }
}

// Original layered SVG scenes — small illustrated category tiles, no emoji.
function CategoryArt({ id, label }) {
  const scenes = {
    trail: <><circle cx="72" cy="20" r="10" fill="#ffd166"/><path d="M0 78 L34 28 L52 58 L66 36 L96 78 Z" fill="#1d6a4f"/><path d="M34 28 L42 42 L34 48 L27 40 Z" fill="#fff7df"/><path d="M18 78 C34 66 44 72 58 60" stroke="#f4c95d" strokeWidth="5" fill="none" strokeLinecap="round"/></>,
    court: <><circle cx="68" cy="30" r="17" fill="#fff7df"/><path d="M52 22 C64 30 74 30 84 22 M58 16 C62 28 62 38 56 45 M78 16 C74 28 74 38 80 45" stroke="#e76f51" strokeWidth="3" fill="none"/><path d="M6 52 H90 M12 52 V78 M84 52 V78 M12 64 H84 M28 52 V64 M48 52 V64 M68 52 V64" stroke="#164e3d" strokeWidth="3"/></>,
    strength: <><rect x="8" y="38" width="80" height="7" rx="3" fill="#263238"/><rect x="16" y="22" width="10" height="40" rx="4" fill="#e76f51"/><rect x="29" y="28" width="8" height="28" rx="4" fill="#f4a261"/><rect x="70" y="22" width="10" height="40" rx="4" fill="#e76f51"/><rect x="59" y="28" width="8" height="28" rx="4" fill="#f4a261"/><path d="M20 76 H76" stroke="#164e3d" strokeWidth="5" strokeLinecap="round"/></>,
    hydration: <><path d="M48 8 C48 8 24 38 24 54 a24 22 0 0 0 48 0 C72 38 48 8 48 8Z" fill="#38b6c9"/><path d="M34 56 C42 50 50 62 62 54" stroke="#e0fbff" strokeWidth="5" fill="none" strokeLinecap="round"/><circle cx="70" cy="24" r="5" fill="#9be7f2"/><circle cx="24" cy="34" r="4" fill="#9be7f2"/></>,
    music: <><circle cx="38" cy="46" r="27" fill="#263238"/><circle cx="38" cy="46" r="10" fill="#e76f51"/><circle cx="38" cy="46" r="3" fill="#fff7df"/><path d="M68 18 V52 M68 18 C76 12 84 14 88 20 M68 34 C76 28 84 30 88 36" stroke="#164e3d" strokeWidth="5" fill="none" strokeLinecap="round"/><circle cx="62" cy="54" r="7" fill="#f4c95d"/><circle cx="82" cy="38" r="6" fill="#f4c95d"/></>,
    family: <><path d="M14 44 L48 16 L82 44 V76 H14Z" fill="#f4c95d"/><path d="M8 46 L48 12 L88 46" stroke="#164e3d" strokeWidth="7" fill="none" strokeLinecap="round"/><rect x="40" y="52" width="16" height="24" rx="7" fill="#164e3d"/><circle cx="28" cy="50" r="6" fill="#fff7df"/><circle cx="68" cy="50" r="6" fill="#fff7df"/></>,
    learning: <><path d="M18 20 C30 14 42 16 48 24 V72 C42 64 30 62 18 68Z" fill="#fff7df"/><path d="M78 20 C66 14 54 16 48 24 V72 C54 64 66 62 78 68Z" fill="#dce8fd"/><path d="M48 24 V72" stroke="#164e3d" strokeWidth="4"/><path d="M26 34 H40 M26 46 H40 M56 34 H70 M56 46 H70" stroke="#e76f51" strokeWidth="4" strokeLinecap="round"/></>,
    money: <><circle cx="38" cy="44" r="25" fill="#f4c95d"/><path d="M38 28 V60 M48 36 C44 31 32 32 32 40 C32 48 46 45 46 52 C46 59 34 59 30 54" stroke="#8a5a12" strokeWidth="5" fill="none" strokeLinecap="round"/><path d="M58 66 L72 52 L80 58 L90 42" stroke="#1d6a4f" strokeWidth="6" fill="none" strokeLinecap="round"/><path d="M80 42 H90 V52" stroke="#1d6a4f" strokeWidth="6" fill="none" strokeLinecap="round"/></>,
    home: <><path d="M16 42 L48 14 L80 42 V76 H16Z" fill="#fff7df"/><path d="M10 44 L48 10 L86 44" stroke="#e76f51" strokeWidth="8" fill="none" strokeLinecap="round"/><rect x="28" y="48" width="14" height="14" fill="#9be7f2"/><rect x="56" y="48" width="14" height="28" fill="#164e3d"/><path d="M20 76 C30 68 38 76 48 70 C58 64 68 72 78 76" stroke="#1d6a4f" strokeWidth="5" fill="none"/></>,
    travel: <><circle cx="48" cy="42" r="29" fill="#9be7f2"/><path d="M24 34 C36 24 50 34 62 26 C72 34 66 48 54 46 C44 56 28 50 24 34Z" fill="#1d6a4f"/><path d="M12 72 C34 58 62 82 86 62" stroke="#e76f51" strokeWidth="5" fill="none" strokeDasharray="2 8" strokeLinecap="round"/><path d="M78 16 L90 24 L78 30 L74 22Z" fill="#fff7df"/></>,
    mind: <><circle cx="48" cy="38" r="18" fill="#ffd166"/><path d="M20 68 C32 52 42 62 48 50 C54 62 64 52 76 68 C64 78 32 78 20 68Z" fill="#7fb069"/><path d="M48 20 V10 M28 26 L20 18 M68 26 L76 18" stroke="#e76f51" strokeWidth="5" strokeLinecap="round"/></>,
    work: <><rect x="16" y="30" width="64" height="42" rx="9" fill="#164e3d"/><path d="M34 30 V22 a14 10 0 0 1 28 0 V30" stroke="#263238" strokeWidth="7" fill="none"/><rect x="16" y="46" width="64" height="7" fill="#f4c95d"/><rect x="42" y="43" width="12" height="13" rx="3" fill="#fff7df"/></>,
    vitality: <><path d="M12 48 H32 L40 28 L52 66 L60 48 H84" stroke="#e76f51" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx="76" cy="24" r="10" fill="#ffd166"/></>,
    personal: <><path d="M48 10 L58 36 L86 38 L64 55 L72 82 L48 66 L24 82 L32 55 L10 38 L38 36Z" fill="#f4c95d"/><circle cx="48" cy="46" r="9" fill="#e76f51"/></>,
  };
  return <span className={'yg-category-art yg-art-' + id} role="img" aria-label={label + ' illustration'}>
    <svg viewBox="0 0 96 84" aria-hidden="true" focusable="false">{scenes[id] || scenes.personal}</svg>
  </span>;
}

function GoalForm({ form, setForm, editing, inFlight, onSubmit, onCancel, panelRef }) {
  return <form className="yg-form" onSubmit={onSubmit} ref={panelRef} tabIndex={-1}>
    <h2>{editing ? 'Edit goal' : 'New goal'}</h2>
    <div className="yg-fields">
      <label>Title
        <input required maxLength={MAX_TITLE} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Hike with the kids" />
      </label>
      <div>
        <p className="yg-label">Icon</p>
        <div className="yg-icons" role="group" aria-label="Goal icon">
          {GOAL_ICONS.map(icon => <button type="button" key={icon} aria-pressed={form.icon === icon} onClick={() => setForm({ ...form, icon })}>{icon}</button>)}
        </div>
      </div>
      <div>
        <p className="yg-label">Area</p>
        <div className="yg-areas">
          {[...PRESET_AREAS, 'Custom'].map(area => <button type="button" key={area} className={form.area === area ? 'primary' : 'olt-quiet'}
            aria-pressed={form.area === area} onClick={() => setForm({ ...form, area })}>{area}</button>)}
        </div>
        {form.area === 'Custom' && <label>Custom area
          <input maxLength={40} value={form.customArea} onChange={e => setForm({ ...form, customArea: e.target.value })} />
        </label>}
      </div>
      <div className="yg-fields two">
        <label>Cadence
          <select value={form.cadence} onChange={e => setForm({ ...form, cadence: e.target.value })}>
            {CADENCES.map(cadence => <option key={cadence} value={cadence}>{cadenceLabels[cadence]}</option>)}
          </select>
        </label>
        <label>Target
          <input type="number" min="1" max={MAX_PERIOD_TARGET} value={form.period_target}
            onChange={e => setForm({ ...form, period_target: e.target.value })} />
        </label>
      </div>
      <div className="yg-actions">
        <button className="primary" disabled={inFlight}>{editing ? 'Save goal' : 'Create goal'}</button>
        <button type="button" className="olt-quiet" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  </form>;
}

export default function YearlyGoals() {
  const [today, setToday] = useState(yearlyToday);
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [savedYears, setSavedYears] = useState([]);
  const [goals, setGoals] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [historyId, setHistoryId] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const [scorecard, setScorecard] = useState(false);
  const [hiddenIds, setHiddenIds] = useState(() => localHidden());
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const queues = useRef(new Map());
  const running = useRef(new Set());
  const failed = useRef(new Set());
  const lock = useRef(false);
  const pendingRef = useRef(new Set());
  const busyRef = useRef(false);
  const loadAbort = useRef(null);
  const toastTimer = useRef(null);
  const [pending, setPending] = useState(new Set());
  const [failedIds, setFailedIds] = useState(new Set());
  const inFlight = busy || pending.size > 0;
  const years = useMemo(() => mergeYearChoices(savedYears), [savedYears]);
  const panelRef = useRef(null);
  const moreRefs = useRef(new Map());

  function focusMore(id) {
    moreRefs.current.get(id)?.focus();
  }

  function flash(text) {
    setMessage(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(''), 2500);
  }

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    if (!historyId && !editing) return;
    const node = panelRef.current;
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    node.focus();
  }, [historyId, editing]);

  useEffect(() => {
    const timer = setInterval(() => setToday(yearlyToday()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!menuId) return;
    function onKey(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      const id = menuId;
      setMenuId(null);
      focusMore(id);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuId]);

  async function load(signal) {
    setError('');
    try {
      const bounds = yearLogBounds(year);
      const [goalRows, logRows, yearRows] = await Promise.all([
        supabase.from('yearly_goals').select(goalFields).eq('year', year).order('area').order('title').abortSignal(signal),
        supabase.from('yearly_goal_logs').select(logFields).gte('logged_on', bounds.start).lte('logged_on', bounds.end)
          .order('logged_on', { ascending: false }).abortSignal(signal),
        supabase.from('yearly_goals').select('year').abortSignal(signal),
      ]);
      if (signal?.aborted) return;
      if (goalRows.error || logRows.error || yearRows.error) throw new Error('load');
      const hiddenRows = await supabase.from('yearly_goals').select('id,scorecard_hidden')
        .eq('year', year).abortSignal(signal);
      if (signal?.aborted) return;
      if (!hiddenRows.error) {
        const merged = localHidden();
        for (const row of hiddenRows.data || []) {
          if (row.scorecard_hidden) merged.add(row.id); else merged.delete(row.id);
        }
        // Local choices made before the migration win once, then sync below on toggle.
        for (const id of localHidden()) merged.add(id);
        setHiddenIds(merged);
        saveLocalHidden(merged);
      }
      setGoals(goalRows.data);
      setLogs(logRows.data);
      setSavedYears([...new Set((yearRows.data || []).map(row => row.year))]);
      if (shouldClearFailedLoads(busyRef.current || pendingRef.current.size > 0)) {
        failed.current = new Set();
        setFailedIds(new Set());
      }
    } catch {
      if (!signal?.aborted) setError('Could not load yearly goals. Refresh to try again.');
    }
  }

  function refresh() {
    loadAbort.current?.abort();
    const controller = new AbortController();
    loadAbort.current = controller;
    return load(controller.signal);
  }

  useEffect(() => {
    setGoals(null);
    refresh();
    return () => loadAbort.current?.abort();
  }, [year]);

  useEffect(() => {
    function pull(event) {
      event.preventDefault();
      if (!inFlight) refresh();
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
  }, [inFlight, year]);

  const logsByGoal = useMemo(() => {
    const map = {};
    for (const log of logs) (map[log.goal_id] ||= []).push(log);
    return map;
  }, [logs]);

  const active = (goals || []).filter(goal => !goal.archived_at);
  const archived = (goals || []).filter(goal => goal.archived_at);
  const score = overallScore(active, logsByGoal, today);
  const groups = groupGoalsByArea(active);
  const visibleGoals = visibleScorecardGoals(goals || [], hiddenIds);
  const summary = yearSummary(visibleGoals, logsByGoal, today, year);
  const scoreGroups = scorecardGroups(summary.rows);
  const hiddenGoals = active.filter(goal => hiddenIds.has(goal.id));

  function markPending(id, on) {
    setPending(old => {
      const next = new Set(old);
      if (on) next.add(id); else next.delete(id);
      pendingRef.current = next;
      return next;
    });
  }

  async function tap(goal) {
    if (inFlight && !pending.has(goal.id)) return;
    if (failed.current.has(goal.id) || goal.archived_at || !yearlyLoggingOpen(goal.year, today)) return;
    const date = today;
    const queue = queues.current.get(goal.id) || [];
    queue.push({ date, note: '' });
    queues.current.set(goal.id, queue);
    setLogs(old => [...old, { id: 'pending-' + goal.id + '-' + queue.length, goal_id: goal.id, logged_on: date, note: null, created_at: new Date().toISOString(), pending: true }]);
    if (running.current.has(goal.id)) return;
    running.current.add(goal.id);
    markPending(goal.id, true);
    try {
      while ((queues.current.get(goal.id) || []).length) {
        const next = queues.current.get(goal.id)[0];
        const { data, error: rpcError } = await supabase.rpc('log_yearly_goal', {
          p_goal_id: goal.id, p_logged_on: next.date, p_note: null,
        });
        if (rpcError || !data?.id) throw new Error('unconfirmed');
        queues.current.get(goal.id).shift();
        setLogs(old => resolvePendingLog(old, goal.id, data));
      }
      flash('Logged ' + goal.title + '.');
    } catch {
      queues.current.set(goal.id, []);
      failed.current.add(goal.id);
      setFailedIds(new Set(failed.current));
      setLogs(old => old.filter(row => !row.pending));
      setError('Could not confirm that log. Refresh before continuing.');
    } finally {
      running.current.delete(goal.id);
      markPending(goal.id, false);
    }
  }

  async function setCompleted(goal, completed) {
    if (lock.current || inFlight || goal.archived_at || goal.cadence !== 'milestone') return;
    if (!yearlyLoggingOpen(goal.year, today)) return;
    lock.current = true;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const { data, error: rpcError } = await supabase.rpc('set_yearly_goal_completed', {
        p_goal_id: goal.id, p_completed: completed,
      });
      if (rpcError || data?.id !== goal.id) throw new Error('unconfirmed');
      setGoals(old => old.map(item => item.id === goal.id ? { ...item, completed_at: data.completed_at } : item));
      flash(completed ? 'Marked done.' : 'Marked open.');
    } catch {
      setError('Could not confirm that change. Refresh before trying again.');
    } finally {
      lock.current = false;
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function undo(log) {
    if (lock.current || inFlight) return;
    lock.current = true;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const { data, error: rpcError } = await supabase.rpc('undo_yearly_goal_log', { p_log_id: log.id });
      if (rpcError || data !== log.id) throw new Error('undo');
      setLogs(old => old.filter(row => row.id !== log.id));
      flash('Entry removed.');
    } catch {
      setError('Could not confirm removal. Refresh before trying again.');
    } finally {
      lock.current = false;
      busyRef.current = false;
      setBusy(false);
    }
  }

  function startCreate() {
    setEditing(null);
    setForm({ ...blank, year });
    setShowForm(true);
    setHistoryId(null);
    setMenuId(null);
    setScorecard(false);
  }
  function startEdit(goal) {
    setEditing(goal);
    setForm({
      title: goal.title, icon: goal.icon || '', area: PRESET_AREAS.includes(goal.area) ? goal.area : 'Custom',
      customArea: PRESET_AREAS.includes(goal.area) ? '' : goal.area, year: goal.year,
      cadence: goal.cadence, period_target: goal.period_target,
    });
    setShowForm(false);
    setHistoryId(null);
    setMenuId(null);
  }

  async function save(event) {
    event.preventDefault();
    if (lock.current || inFlight) return;
    const area = form.area === 'Custom' ? form.customArea : form.area;
    const payload = {
      title: form.title.trim(), icon: form.icon.trim() || null, area: area.trim(),
      year: Number(form.year), cadence: form.cadence, period_target: Number(form.period_target),
    };
    const problem = validateGoalInput(payload);
    if (problem) { setError(problem); return; }
    lock.current = true;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      if (editing) {
        const update = { ...payload, updated_at: new Date().toISOString() };
        if (payload.cadence !== 'milestone') update.completed_at = null;
        const { data, error: saveError } = await supabase.from('yearly_goals')
          .update(update).eq('id', editing.id).select(goalFields).single();
        if (saveError) throw saveError;
        setGoals(old => old.map(goal => goal.id === data.id ? data : goal));
        flash('Goal updated.');
        const editedId = editing.id;
        setEditing(null);
        queueMicrotask(() => focusMore(editedId));
      } else {
        const { data, error: saveError } = await supabase.from('yearly_goals').insert(payload).select(goalFields).single();
        if (saveError) throw saveError;
        setGoals(old => [...(old || []), data]);
        setSavedYears(old => old.includes(data.year) ? old : [...old, data.year]);
        flash('Goal added.');
        setShowForm(false);
      }
    } catch {
      setError('Could not confirm the goal. Refresh before trying again.');
    } finally {
      lock.current = false;
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function archive(goal, restore = false) {
    if (lock.current || inFlight) return;
    if (!restore && !window.confirm('Archive this goal? Its logs stay saved.')) return;
    lock.current = true;
    busyRef.current = true;
    setBusy(true);
    try {
      const { data, error: saveError } = await supabase.from('yearly_goals')
        .update({ archived_at: restore ? null : new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', goal.id).select(goalFields).single();
      if (saveError) throw saveError;
      setGoals(old => old.map(item => item.id === data.id ? data : item));
      setMenuId(null);
      flash(restore ? 'Goal restored.' : 'Goal archived.');
    } catch {
      setError('Could not confirm the archive change. Refresh before trying again.');
    } finally {
      lock.current = false;
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function setScorecardHidden(goal, hidden) {
    const next = new Set(hiddenIds);
    if (hidden) next.add(goal.id); else next.delete(goal.id);
    setHiddenIds(next);
    saveLocalHidden(next);
    flash(hidden ? 'Hidden from scorecard. Goal kept.' : 'Back on scorecard.');
    const { error: saveError } = await supabase.from('yearly_goals')
      .update({ scorecard_hidden: hidden, updated_at: new Date().toISOString() }).eq('id', goal.id);
    if (saveError) {
      // Before the scorecard_hidden migration lands, the device copy above
      // still persists the choice and print/share stay clean.
      return;
    }
  }

  async function shareScorecard() {
    const lines = summary.rows.map(row =>
      row.goal.title + ': ' + row.progress.done + '/' + row.progress.target +
      ' (' + Math.round(row.progress.ratio * 100) + '%)');
    const text = year + ' scorecard · ' + summary.score.score + ' score · ' +
      summary.met.length + ' of ' + summary.rows.length + ' met\n' + lines.join('\n');
    try {
      if (navigator.share) await navigator.share({ title: year + ' scorecard', text });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text); flash('Scorecard copied.'); }
      else window.print();
    } catch { /* user closed the share sheet */ }
  }

  const loggingOpen = yearlyLoggingOpen(year, today);
  const closedLabel = 'Opens Jan 1';

  return <>
    <AppHeader title="2027 Goals" />
    <main className={"content yg-page" + (scorecard ? " yg-scorecard-open" : "")}>
      <header className="page-head">
        <h1>2027 Goals</h1>
      </header>

      <section className="panel yg-summary" aria-label="Year score">
        <Ring done={score.score} target={100} label={'Overall score ' + score.score} size={72} />
        <div className="yg-summary-copy">
          <strong>{goals ? score.met + ' of ' + score.total + ' met' : '—'}</strong>
        </div>
      </section>

      <div className="yg-toolbar">
        <button type="button" className="primary" onClick={startCreate}><Plus size={18} aria-hidden /> Add goal</button>
        <button type="button" className="olt-quiet" onClick={() => { setScorecard(true); setShowForm(false); setEditing(null); }}>Scorecard</button>
        <label className="yg-year">
          <span className="sr-only">Year</span>
          <select aria-label="Year" value={year} onChange={e => setYear(Number(e.target.value))}>
            {years.map(choice => <option key={choice} value={choice}>{choice}</option>)}
          </select>
        </label>
      </div>

      {error && <p className="yg-alert" role="alert">{error} <button type="button" className="olt-quiet yg-recover" onClick={() => refresh()}>Check saved goals</button></p>}
      {message && <p className="yg-toast" role="status">{message}</p>}

      {showForm && <section className="panel yg-panel"><GoalForm form={form} setForm={setForm} editing={null} inFlight={inFlight} onSubmit={save} onCancel={() => setShowForm(false)} /></section>}

      {scorecard && <section className="yg-scorecard" aria-label="Year scorecard">
        <div className="yg-score-hero">
          <div>
            <p className="yg-eyebrow">Our Life Today</p>
            <h2>{year} scorecard</h2>
            <p>{summary.met.length} of {summary.rows.length} goals met</p>
          </div>
          <div className="yg-score-badge" aria-label={'Score ' + summary.score.score + ' of 100'}>
            <strong>{summary.score.score}</strong><span>score</span>
          </div>
          <button type="button" className="yg-close yg-no-print" aria-label="Close scorecard" onClick={() => setScorecard(false)}><X size={20} aria-hidden /></button>
        </div>
        <div className="yg-score-track" aria-hidden="true"><span style={{ width: summary.score.score + '%' }} /></div>
        <div className="yg-score-chips">
          <span>Best streak <strong>{summary.bestStreak.length || 0}</strong></span>
          <span>Best month <strong>{summary.bestMonths[0]?.count || 0}</strong></span>
          <span>Categories <strong>{scoreGroups.length}</strong></span>
        </div>
        {scoreGroups.length ? scoreGroups.map(group => <section className="yg-score-group" key={group.category.id} aria-label={group.category.label}>
          <header>
            <CategoryArt id={group.category.id} label={group.category.label} />
            <div><h3>{group.category.label}</h3><p>{group.met} of {group.rows.length} met</p></div>
            <strong>{group.score}%</strong>
          </header>
          <ul>
            {group.rows.map(row => {
              const pct = Math.round(row.progress.ratio * 100);
              const status = row.progress.met ? 'Met' : (row.progress.pace || cadenceLabels[row.goal.cadence]);
              return <li key={row.goal.id}>
                <CategoryArt id={group.category.id} label={group.category.label} />
                <div className="yg-score-goal">
                  <div className="yg-score-goal-head">
                    <strong>{row.goal.title}</strong>
                    <span>{row.progress.done}/{row.progress.target}</span>
                  </div>
                  <div className="yg-progress" role="progressbar" aria-label={row.goal.title + ' progress'}
                    aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}>
                    <span style={{ width: pct + '%' }} />
                  </div>
                  <p>{pct}% · {status}</p>
                </div>
                <button type="button" className="yg-hide yg-no-print"
                  aria-label={'Hide ' + row.goal.title + ' from scorecard'}
                  title="Hide from scorecard"
                  onClick={() => setScorecardHidden(row.goal, true)}>
                  <X size={16} aria-hidden />
                </button>
              </li>;
            })}
          </ul>
        </section>) : <p className="yg-score-empty">Nothing on this scorecard yet.</p>}
        {hiddenGoals.length > 0 && <div className="yg-hidden-tray yg-no-print">
          <strong>Hidden from scorecard</strong>
          {hiddenGoals.map(goal => <button type="button" key={goal.id} className="olt-quiet"
            aria-label={'Restore ' + goal.title + ' to scorecard'}
            onClick={() => setScorecardHidden(goal, false)}>
            <RotateCcw size={15} aria-hidden /> {goal.title}
          </button>)}
        </div>}
        <div className="yg-score-actions yg-no-print">
          <button type="button" className="primary" onClick={shareScorecard}><Share2 size={18} aria-hidden /> Share</button>
          <button type="button" className="olt-quiet" onClick={() => window.print()}><Printer size={18} aria-hidden /> Print</button>
        </div>
      </section>}

      {goals?.length === 0 && <div className="panel yg-empty">
        <Target className="text-emerald-800" size={36} aria-hidden />
        <h2>No {year} goals yet</h2>
      </div>}

      {groups.map(group => <section key={group.area} className="yg-group" aria-label={group.area + ' goals'}>
        <h2>{group.area}</h2>
        <ul className="panel yg-list">
          {group.goals.map(goal => {
            const goalLogs = logsByGoal[goal.id] || [];
            const progress = goalProgress(goal, goalLogs, today);
            const blocked = failedIds.has(goal.id);
            const historyOpen = historyId === goal.id;
            const editOpen = editing?.id === goal.id;
            const menuOpen = menuId === goal.id;
            const closed = !loggingOpen;
            const streak = goal.cadence === 'daily' ? currentStreak(goal, goalLogs, today) : 0;
            return <li className="yg-card" key={goal.id}>
              <div className="yg-card-main">
                <Ring done={progress.done} target={progress.target} complete={goal.cadence === 'milestone' && progress.met} label={goal.title + ' ' + progress.done + ' of ' + progress.target} />
                <div className="yg-card-copy">
                  <h3>{goal.icon ? goal.icon + ' ' : ''}{goal.title}</h3>
                  <p className="yg-target">{goalTargetLabel(goal)}</p>
                  <div className="yg-meta">
                    {goal.cadence === 'milestone'
                      ? <>
                        <span>{progress.done}/{progress.target}</span>
                        {progress.met && <span className="yg-pace" data-pace="Met">Met</span>}
                      </>
                      : <>
                        <span className="yg-pace" data-pace={progress.pace}>{progress.pace}</span>
                        <span>{goal.cadence === 'daily' ? 'Today' : progress.current.label}: {progress.current.done}/{progress.current.target}</span>
                        {goal.cadence !== 'yearly' && <span>{progress.hits.hits} of {progress.hits.started} {progress.hits.unit} hit</span>}
                        {goal.cadence === 'daily' && <span>Streak {streak}</span>}
                      </>}
                  </div>
                  {blocked && <p className="yg-alert" role="alert">Could not confirm all taps. Refresh before continuing.</p>}
                </div>
                <div className="yg-card-actions">
                  {goal.cadence === 'milestone' && <button type="button" className={goal.completed_at ? 'olt-quiet yg-done' : 'primary yg-done'}
                    disabled={blocked || inFlight || closed} aria-disabled={closed || undefined}
                    title={closed ? closedLabel : undefined}
                    aria-label={closed ? closedLabel : (goal.completed_at ? 'Undo ' + goal.title : 'I did it: ' + goal.title)}
                    onClick={() => setCompleted(goal, !goal.completed_at)}>
                    {goal.completed_at ? 'Undo' : 'I did it'}
                  </button>}
                  <button type="button" className="primary yg-plus" aria-label={closed ? closedLabel : 'Log ' + goal.title}
                    disabled={blocked || inFlight || closed} aria-disabled={closed || undefined} title={closed ? closedLabel : undefined}
                    onClick={() => tap(goal)}>
                    <Plus size={26} aria-hidden />
                  </button>
                  <button type="button" className="olt-quiet yg-more" aria-label={'More actions for ' + goal.title} aria-expanded={menuOpen}
                    ref={node => { if (node) moreRefs.current.set(goal.id, node); else moreRefs.current.delete(goal.id); }}
                    onClick={() => setMenuId(menuOpen ? null : goal.id)}>
                    <Ellipsis size={20} aria-hidden />
                  </button>
                </div>
              </div>
              {menuOpen && <div className="yg-menu" role="group" aria-label={goal.title + ' actions'}>
                <button type="button" className="olt-quiet" aria-expanded={historyOpen} onClick={() => { setHistoryId(historyOpen ? null : goal.id); setEditing(null); setMenuId(null); }}>History</button>
                <button type="button" className="olt-quiet" aria-label={'Edit ' + goal.title} aria-expanded={editOpen} onClick={() => startEdit(goal)}>
                  <Pencil size={16} aria-hidden /> Edit
                </button>
                <button type="button" className="olt-quiet" onClick={() => archive(goal)}><Archive size={16} aria-hidden /> Archive</button>
              </div>}
              {editOpen && <GoalForm form={form} setForm={setForm} editing={goal} inFlight={inFlight} onSubmit={save} onCancel={() => { setEditing(null); focusMore(goal.id); }} panelRef={panelRef} />}
              {historyOpen && <section className="yg-history" aria-label={goal.title + ' history'} ref={panelRef} tabIndex={-1}>
                <div className="yg-scorecard-head">
                  <h2>{goal.title} history</h2>
                  <button type="button" className="olt-quiet" onClick={() => { setHistoryId(null); focusMore(goal.id); }}>Close history</button>
                </div>
                <ol>
                  {goalLogs.slice().sort((a, b) => b.logged_on.localeCompare(a.logged_on)).map(log =>
                    <li key={log.id}>
                      <span>{log.logged_on}{log.note ? ' · ' + log.note : ''}</span>
                      <button type="button" className="olt-quiet" disabled={inFlight} onClick={() => undo(log)}>Remove</button>
                    </li>)}
                </ol>
                {!goalLogs.length && <p className="yg-muted">No entries yet.</p>}
              </section>}
            </li>;
          })}
        </ul>
      </section>)}

      {archived.length > 0 && <section className="yg-group">
        <button type="button" className="olt-quiet" onClick={() => setShowArchived(v => !v)}>{showArchived ? 'Hide archived' : 'Show archived (' + archived.length + ')'}</button>
        {showArchived && <ul className="panel yg-list">
          {archived.map(goal => <li key={goal.id} className="yg-archived">
            <span>{goal.icon} {goal.title}</span>
            <button type="button" className="olt-quiet" onClick={() => archive(goal, true)}>Restore</button>
          </li>)}
        </ul>}
      </section>}
    </main>
  </>;
}
