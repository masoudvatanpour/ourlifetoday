import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Pencil, Plus, Share2, Target } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import InfoPopup from '../components/InfoPopup';
import { supabase } from '../lib/supabase';
import {
  CADENCES, DEFAULT_YEAR, GOAL_ICONS, MAX_NOTE, MAX_PERIOD_TARGET, MAX_TITLE, PRESET_AREAS,
  clampDateToYear, goalProgress, groupGoalsByArea, overallScore, periodsInYear, resolvePendingLog,
  shouldClearFailedLoads, validateGoalInput, yearChoices, yearLogBounds, yearlyTarget, yearlyToday, yearSummary,
} from '../lib/yearlyGoals';
import './YearlyGoals.css';

const goalFields = 'id,title,icon,area,year,cadence,period_target,archived_at,created_at,updated_at';
const logFields = 'id,goal_id,logged_on,note,created_at';
const blank = {
  title: '', icon: '🎯', area: 'Family', customArea: '', year: DEFAULT_YEAR,
  cadence: 'yearly', period_target: 5,
};

function Ring({ done, target, label }) {
  const ratio = target ? Math.min(1, done / target) : 0;
  const radius = 34;
  const circ = 2 * Math.PI * radius;
  return <div className="yg-ring">
    <svg viewBox="0 0 88 88" aria-hidden="true">
      <circle cx="44" cy="44" r={radius} fill="none" stroke="#dfe6e1" strokeWidth="8" />
      <circle className="yg-ring-value" cx="44" cy="44" r={radius} fill="none" stroke="#164e3d" strokeWidth="8"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - ratio)} strokeLinecap="round"
        transform="rotate(-90 44 44)" />
      <text x="44" y="48" textAnchor="middle" fontSize="13">{done}/{target}</text>
    </svg>
    <span className="sr-only">{label}</span>
  </div>;
}

function cadenceHint(cadence, target, year) {
  const periods = periodsInYear(cadence, year);
  const total = target * periods;
  if (cadence === 'yearly') return total + ' for the year';
  if (cadence === 'quarterly') return target + '× per quarter · ' + total + ' for the year';
  if (cadence === 'monthly') return target + '× a month · ' + total + ' for the year';
  return target + '× per ISO week · ' + total + ' for the year (' + periods + ' weeks)';
}

function GoalForm({ form, setForm, editing, inFlight, year, onSubmit, onCancel, panelRef }) {
  return <form className="panel yg-form" onSubmit={onSubmit} ref={panelRef} tabIndex={-1}>
    <h2>{editing ? 'Edit goal' : 'New goal'}</h2>
    <div className="yg-fields">
      <label>Title
        <input required maxLength={MAX_TITLE} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Hike with the kids" />
      </label>
      <div>
        <p className="text-sm font-semibold">Icon (optional)</p>
        <div className="yg-icons" role="group" aria-label="Goal icon">
          {GOAL_ICONS.map(icon => <button type="button" key={icon} aria-pressed={form.icon === icon} onClick={() => setForm({ ...form, icon })}>{icon}</button>)}
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold">Area</p>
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
            {CADENCES.map(cadence => <option key={cadence} value={cadence}>{cadence}</option>)}
          </select>
        </label>
        <label>Per-period target
          <input type="number" min="1" max={MAX_PERIOD_TARGET} value={form.period_target}
            onChange={e => setForm({ ...form, period_target: e.target.value })} />
        </label>
      </div>
      <p className="yg-muted">{cadenceHint(form.cadence, Number(form.period_target) || 0, Number(form.year) || year)}</p>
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
  const [goals, setGoals] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [historyId, setHistoryId] = useState(null);
  const [scorecard, setScorecard] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [logDate, setLogDate] = useState(() => {
    const todayKey = yearlyToday();
    return todayKey < DEFAULT_YEAR + '-01-01' ? DEFAULT_YEAR + '-01-01' : todayKey;
  });
  const [logNote, setLogNote] = useState('');
  const [busy, setBusy] = useState(false);
  const queues = useRef(new Map());
  const running = useRef(new Set());
  const failed = useRef(new Set());
  const lock = useRef(false);
  const pendingRef = useRef(new Set());
  const busyRef = useRef(false);
  const [pending, setPending] = useState(new Set());
  const [failedIds, setFailedIds] = useState(new Set());
  const inFlight = busy || pending.size > 0;
  const years = useMemo(() => yearChoices(), []);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!historyId && !editing) return;
    const node = panelRef.current;
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    node.focus();
  }, [historyId, editing]);

  useEffect(() => {
    const timer = setInterval(() => setToday(yearlyToday()), 60_000);
    return () => clearInterval(timer);
  }, []);

  async function load(signal) {
    setError('');
    try {
      const bounds = yearLogBounds(year);
      const [goalRows, logRows] = await Promise.all([
        supabase.from('yearly_goals').select(goalFields).eq('year', year).order('area').order('title').abortSignal(signal),
        supabase.from('yearly_goal_logs').select(logFields).gte('logged_on', bounds.start).lte('logged_on', bounds.end)
          .order('logged_on', { ascending: false }).abortSignal(signal),
      ]);
      if (signal?.aborted) return;
      if (goalRows.error || logRows.error) throw new Error('load');
      setGoals(goalRows.data);
      setLogs(logRows.data);
      if (shouldClearFailedLoads(busyRef.current || pendingRef.current.size > 0)) {
        failed.current = new Set();
        setFailedIds(new Set());
      }
    } catch {
      if (!signal?.aborted) setError('Could not load yearly goals. Refresh to try again.');
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setGoals(null);
    load(controller.signal);
    return () => controller.abort();
  }, [year]);

  useEffect(() => {
    function pull(event) {
      event.preventDefault();
      if (!inFlight) load();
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
    if (failed.current.has(goal.id) || goal.archived_at) return;
    const date = clampDateToYear(logDate, goal.year, today);
    const note = logNote.trim();
    const queue = queues.current.get(goal.id) || [];
    queue.push({ date, note });
    queues.current.set(goal.id, queue);
    setLogs(old => [...old, { id: 'pending-' + goal.id + '-' + queue.length, goal_id: goal.id, logged_on: date, note: note || null, created_at: new Date().toISOString(), pending: true }]);
    if (running.current.has(goal.id)) return;
    running.current.add(goal.id);
    markPending(goal.id, true);
    try {
      while ((queues.current.get(goal.id) || []).length) {
        const next = queues.current.get(goal.id)[0];
        const { data, error: rpcError } = await supabase.rpc('log_yearly_goal', {
          p_goal_id: goal.id, p_logged_on: next.date, p_note: next.note || null,
        });
        if (rpcError || !data?.id) throw new Error('unconfirmed');
        queues.current.get(goal.id).shift();
        setLogs(old => resolvePendingLog(old, goal.id, data));
      }
      setLogNote('');
      setMessage('Logged ' + goal.title + '.');
    } catch {
      // A network failure may have happened after commit. Never retry an ambiguous increment.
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
      setMessage('Entry removed.');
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
        const { data, error: saveError } = await supabase.from('yearly_goals')
          .update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id).select(goalFields).single();
        if (saveError) throw saveError;
        setGoals(old => old.map(goal => goal.id === data.id ? data : goal));
        setMessage('Goal updated. Existing logs were kept.');
        setEditing(null);
      } else {
        const { data, error: saveError } = await supabase.from('yearly_goals').insert(payload).select(goalFields).single();
        if (saveError) throw saveError;
        setGoals(old => [...(old || []), data]);
        setMessage('Goal added.');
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
      setMessage(restore ? 'Goal restored.' : 'Goal archived.');
    } catch {
      setError('Could not confirm the archive change. Refresh before trying again.');
    } finally {
      lock.current = false;
      busyRef.current = false;
      setBusy(false);
    }
  }

  return <>
    <AppHeader title="2027 Goals" />
    <main className="content yg-page">
      <header className="page-head">
        <div>
          <h1>2027 Goals<InfoPopup title="How yearly goals work">
            <p>Each goal stores a per-period target. Yearly totals are derived from that cadence. Weeks are ISO weeks in Pacific time. Pace is Ahead, On pace or Behind using a tolerance of the greater of 1 or 10% of the yearly target.</p>
          </InfoPopup></h1>
          <p className="yg-muted">Year-long OKRs with one-tap logs. Dates use Pacific time.</p>
          {today < year + '-01-01' && <p className="yg-muted" role="status">Logging opens on January 1, {year}. You can still create and edit goals now.</p>}
        </div>
      </header>

      <section className="panel yg-hero" aria-label="Year score">
        <div className="yg-hero-top">
          <div className="yg-score">
            <Ring done={score.score} target={100} label={'Overall score ' + score.score} />
            <div>
              <strong>{goals ? score.score : '—'}</strong>
              <p className="yg-muted">{goals ? score.met + ' of ' + score.total + ' goals met · ' + year : 'Loading goals…'}</p>
            </div>
          </div>
          <div className="yg-actions">
            <label className="yg-muted">Year
              <select value={year} onChange={e => setYear(Number(e.target.value))} style={{ marginLeft: 8, minHeight: 44 }}>
                {years.map(choice => <option key={choice} value={choice}>{choice}</option>)}
              </select>
            </label>
            <button type="button" className="olt-quiet" onClick={() => { setScorecard(true); setShowForm(false); setEditing(null); }}>Year scorecard</button>
            <button type="button" className="primary" onClick={startCreate}><Plus size={18} aria-hidden /> Add goal</button>
          </div>
        </div>
        <div className="yg-fields two">
          <label>Log date (Pacific)
            <input type="date" value={today < year + '-01-01' ? year + '-01-01' : clampDateToYear(logDate, year, today)} min={year + '-01-01'} max={today < year + '-01-01' ? year + '-01-01' : (today < year + '-12-31' ? today : year + '-12-31')} disabled={today < year + '-01-01'}
              onChange={e => setLogDate(e.target.value)} />
          </label>
          <label>Optional note
            <input maxLength={MAX_NOTE} value={logNote} onChange={e => setLogNote(e.target.value)} placeholder="Where or with whom" />
          </label>
        </div>
      </section>

      {error && <p className="mt-4 text-red-800 font-semibold" role="alert">{error} <button type="button" className="underline" onClick={() => load()}>Check saved goals</button></p>}
      {message && <p className="mt-4 text-emerald-800" role="status">{message}</p>}

      {showForm && <GoalForm form={form} setForm={setForm} editing={null} inFlight={inFlight} year={year} onSubmit={save} onCancel={() => setShowForm(false)} />}

      {scorecard && <section className="panel yg-scorecard" aria-label="Year scorecard">
        <div className="yg-scorecard-card">
          <p className="yg-muted">{summary.ended ? 'Final recap' : 'Running scorecard'} · Pacific time</p>
          <h2>{year} Goals</h2>
          <p>Overall score {summary.score.score}. {summary.met.length} met, {summary.missed.length} still open or missed.</p>
          <div className="yg-kpis">
            <div><strong>{summary.score.score}</strong><p className="yg-muted">Score</p></div>
            <div><strong>{summary.met.length}</strong><p className="yg-muted">Goals met</p></div>
            <div><strong>{summary.bestStreak.length || 0}</strong><p className="yg-muted">Best streak{summary.bestStreak.title ? ' · ' + summary.bestStreak.title : ''}</p></div>
            <div><strong>{summary.bestMonths[0]?.count || 0}</strong><p className="yg-muted">Best month{summary.bestMonths[0] ? ' · ' + summary.bestMonths[0].month : ''}</p></div>
          </div>
          <h3>Met</h3>
          {summary.met.length ? <ul>{summary.met.map(row => <li key={row.goal.id}>{row.goal.icon} {row.goal.title}: {row.progress.done}/{row.progress.target} · {row.hits.hits} of {row.hits.total} periods hit</li>)}</ul> : <p className="yg-muted">None yet.</p>}
          <h3>Missed or in progress</h3>
          {summary.missed.length ? <ul>{summary.missed.map(row => <li key={row.goal.id}>{row.goal.icon} {row.goal.title}: {row.progress.done}/{row.progress.target} · {row.hits.hits} of {row.hits.total} periods hit</li>)}</ul> : <p className="yg-muted">Every active goal is met.</p>}
          <h3>Areas</h3>
          <ul>{summary.areas.map(area => <li key={area.area}>{area.area}: {area.done}/{area.target} · {area.met}/{area.goals} goals · score {area.score}</li>)}</ul>
          <div className="yg-share yg-actions">
            <button type="button" className="primary" onClick={() => window.print()}><Share2 size={18} aria-hidden /> Print or screenshot</button>
            <button type="button" className="olt-quiet" onClick={() => setScorecard(false)}>Close scorecard</button>
          </div>
        </div>
      </section>}

      {goals?.length === 0 && <div className="panel p-8 mt-5 text-center">
        <Target className="mx-auto text-emerald-800" size={36} aria-hidden />
        <h2 className="mt-3">No {year} goals yet</h2>
        <p className="yg-muted">Add a yearly, quarterly, monthly or weekly goal to start the scorecard.</p>
      </div>}

      {groups.map(group => <section key={group.area} className="mt-5" aria-label={group.area + ' goals'}>
        <h2>{group.area}</h2>
        <div className="yg-grid mt-3">
          {group.goals.map(goal => {
            const progress = goalProgress(goal, logsByGoal[goal.id] || [], today);
            const blocked = failedIds.has(goal.id);
            const historyOpen = historyId === goal.id;
            const editOpen = editing?.id === goal.id;
            return <article className="panel yg-card" key={goal.id}>
              <Ring done={progress.done} target={progress.target} label={goal.title + ' ' + progress.done + ' of ' + progress.target} />
              <div>
                <h3>{goal.icon ? goal.icon + ' ' : ''}{goal.title}</h3>
                <div className="yg-meta">
                  <span>{goal.cadence} · {goal.period_target} per period · {yearlyTarget(goal)} this year</span>
                  <span className="yg-pace" data-pace={progress.pace}>{progress.pace}</span>
                </div>
                <p className="yg-muted mt-1">{progress.current.label}: {progress.current.done}/{progress.current.target} this period
                  {goal.cadence !== 'yearly' ? ' · ' + progress.hits.hits + ' of ' + progress.hits.total + ' ' + progress.hits.unit + ' hit' : ''}</p>
                {blocked && <p className="text-sm text-red-800" role="alert">Could not confirm all taps. Refresh before continuing.</p>}
                <div className="yg-card-actions">
                  <button type="button" className="primary yg-plus" aria-label={'Log ' + goal.title} disabled={blocked || inFlight || today < goal.year + '-01-01'} onClick={() => tap(goal)}>
                    <Plus size={26} aria-hidden />
                  </button>
                  <button type="button" className="olt-quiet" aria-expanded={historyOpen} onClick={() => { setHistoryId(historyOpen ? null : goal.id); setEditing(null); }}>History</button>
                  <button type="button" className="olt-quiet" aria-label={'Edit ' + goal.title} aria-expanded={editOpen} onClick={() => startEdit(goal)}><Pencil size={16} aria-hidden /> Edit</button>
                  <button type="button" className="olt-quiet" onClick={() => archive(goal)}><Archive size={16} aria-hidden /> Archive</button>
                </div>
              </div>
              {editOpen && <GoalForm form={form} setForm={setForm} editing={goal} inFlight={inFlight} year={year} onSubmit={save} onCancel={() => setEditing(null)} panelRef={panelRef} />}
              {historyOpen && <section className="yg-history" aria-label={goal.title + ' history'} ref={panelRef} tabIndex={-1}>
                <div className="yg-hero-top">
                  <h2>{goal.title} history</h2>
                  <button type="button" className="olt-quiet" onClick={() => setHistoryId(null)}>Close history</button>
                </div>
                <ol>
                  {(logsByGoal[goal.id] || []).slice().sort((a, b) => b.logged_on.localeCompare(a.logged_on)).map(log =>
                    <li key={log.id}>
                      <span>{log.logged_on}{log.note ? ' · ' + log.note : ''}</span>
                      <button type="button" className="olt-quiet" disabled={inFlight} onClick={() => undo(log)}>Remove</button>
                    </li>)}
                </ol>
                {!(logsByGoal[goal.id] || []).length && <p className="yg-muted">No entries yet.</p>}
              </section>}
            </article>;
          })}
        </div>
      </section>)}

      {archived.length > 0 && <section className="mt-5">
        <button type="button" className="olt-quiet" onClick={() => setShowArchived(v => !v)}>{showArchived ? 'Hide archived' : 'Show archived (' + archived.length + ')'}</button>
        {showArchived && <ul className="panel mt-3 divide-y">
          {archived.map(goal => <li key={goal.id} className="p-4 flex flex-wrap gap-2 items-center justify-between">
            <span>{goal.icon} {goal.title} · logs kept</span>
            <button type="button" className="olt-quiet" onClick={() => archive(goal, true)}>Restore</button>
          </li>)}
        </ul>}
      </section>}
    </main>
  </>;
}
