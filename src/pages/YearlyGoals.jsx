import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Ellipsis, Pencil, Plus, Share2, Target } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';
import {
  CADENCES, DEFAULT_YEAR, GOAL_ICONS, MAX_PERIOD_TARGET, MAX_TITLE, PRESET_AREAS,
  currentStreak, goalProgress, goalTargetLabel, groupGoalsByArea, mergeYearChoices,
  overallScore, resolvePendingLog, shouldClearFailedLoads, validateGoalInput, yearLogBounds,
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
  const summary = yearSummary(goals || [], logsByGoal, today, year);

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

  const loggingOpen = yearlyLoggingOpen(year, today);
  const closedLabel = 'Opens Jan 1';

  return <>
    <AppHeader title="2027 Goals" />
    <main className="content yg-page">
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

      {scorecard && <section className="panel yg-scorecard" aria-label="Year scorecard">
        <div className="yg-scorecard-head">
          <h2>{year} scorecard</h2>
          <button type="button" className="olt-quiet" onClick={() => setScorecard(false)}>Close</button>
        </div>
        <div className="yg-kpis">
          <div><strong>{summary.score.score}</strong><p>Score</p></div>
          <div><strong>{summary.met.length}</strong><p>Goals met</p></div>
          <div><strong>{summary.bestStreak.length || 0}</strong><p>Best streak{summary.bestStreak.title ? ' · ' + summary.bestStreak.title : ''}</p></div>
          <div><strong>{summary.bestMonths[0]?.count || 0}</strong><p>Best month{summary.bestMonths[0] ? ' · ' + summary.bestMonths[0].month : ''}</p></div>
        </div>
        <h3>Met</h3>
        {summary.met.length ? <ul>{summary.met.map(row => <li key={row.goal.id}>
          {row.goal.icon} {row.goal.title}: {row.progress.done + '/' + row.progress.target}
          {row.goal.cadence === 'milestone' ? (row.progress.met ? ' · Met' : ' · Open')
            : row.goal.cadence === 'daily'
            ? ' · ' + row.days.hits + ' days hit · ' + row.days.missed + ' missed · best streak ' + row.streak.length
              + (row.bestMonths[0] ? ' · best month ' + row.bestMonths[0].month : '')
            : ' · ' + row.hits.hits + ' of ' + row.hits.total + ' ' + row.hits.unit + ' hit'}
        </li>)}</ul> : <p className="yg-muted">None yet.</p>}
        <h3>Open</h3>
        {summary.missed.length ? <ul>{summary.missed.map(row => <li key={row.goal.id}>
          {row.goal.icon} {row.goal.title}: {row.progress.done + '/' + row.progress.target}
          {row.goal.cadence === 'milestone' ? (row.progress.met ? ' · Met' : ' · Open')
            : row.goal.cadence === 'daily'
            ? ' · ' + row.days.hits + ' days hit · ' + row.days.missed + ' missed · best streak ' + row.streak.length
              + (row.bestMonths[0] ? ' · best month ' + row.bestMonths[0].month : '')
            : ' · ' + row.hits.hits + ' of ' + row.hits.total + ' ' + row.hits.unit + ' hit'}
        </li>)}</ul> : <p className="yg-muted">Every active goal is met.</p>}
        <h3>Areas</h3>
        <ul>{summary.areas.map(area => <li key={area.area}>{area.area}: {area.done}/{area.target} · {area.met}/{area.goals} goals · score {area.score}</li>)}</ul>
        <div className="yg-actions">
          <button type="button" className="primary" onClick={() => window.print()}><Share2 size={18} aria-hidden /> Print</button>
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
