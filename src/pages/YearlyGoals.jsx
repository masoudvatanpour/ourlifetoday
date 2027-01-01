import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, EyeOff, Pencil, Plus, Printer, RotateCcw, Share2, Target } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';
import {
  DEFAULT_YEAR, currentStreak, goalProgress, groupGoalsByArea, mergeYearChoices,
  overallScore, resolvePendingLog, scorecardCategory, shouldClearFailedLoads,
  visibleScorecardGoals, yearLogBounds, yearlyLoggingOpen, yearlyToday,
} from '../lib/yearlyGoals';
import CategoryArt from './YearlyGoalArt';
import YearlyGoalEditor from './YearlyGoalEditor';
import './YearlyGoals.css';

const goalFields = 'id,title,icon,area,year,cadence,period_target,archived_at,completed_at,created_at,updated_at';
const logFields = 'id,goal_id,logged_on,note,created_at';
const HIDDEN_KEY = 'olt:yearly-goals:scorecard-hidden:v1';

function localHidden() {
  try { return new Set(JSON.parse(window.localStorage.getItem(HIDDEN_KEY) || '[]')); }
  catch { return new Set(); }
}

function saveLocalHidden(ids) {
  try { window.localStorage.setItem(HIDDEN_KEY, JSON.stringify([...ids])); }
  catch { /* The current session still honors the choice. */ }
}

function Overview({ year, score, scorecard, onAdd, onShare, disabled }) {
  return <section className="yg-overview" aria-labelledby="yg-heading">
    <div>
      <h1 id="yg-heading">{year} {scorecard ? 'scorecard' : 'progress'}</h1>
      <p>{score.met} of {score.total} {score.total === 1 ? 'goal' : 'goals'} met</p>
      <div className="yg-actions yg-no-print">
        {scorecard ? <>
          <button type="button" onClick={onShare} disabled={disabled}><Share2 size={17} aria-hidden /> Share</button>
          <button type="button" onClick={() => window.print()} disabled={disabled}><Printer size={17} aria-hidden /> Print</button>
        </> : <button type="button" onClick={onAdd} disabled={disabled}><Plus size={18} aria-hidden /> Add goal</button>}
      </div>
    </div>
    <div className="yg-ring" role="img" aria-label={'Average progress ' + score.score + '%'}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="45" stroke="#497666" />
        <circle cx="50" cy="50" r="45" stroke="var(--lime)" pathLength="100"
          strokeDasharray={score.score + ' 100'} strokeLinecap={score.score ? 'round' : 'butt'} transform="rotate(-90 50 50)" />
      </svg>
      <strong>{score.score}%</strong>
      <span>Average</span>
    </div>
  </section>;
}

function GoalRow({ goal, logs, today, closedLabel, hidden, scorecard, disabled, blocked, onEdit, onTap, onComplete }) {
  const progress = goalProgress(goal, logs, today);
  const percent = Math.round(progress.ratio * 100);
  const milestone = goal.cadence === 'milestone';
  const current = !closedLabel && !milestone && goal.cadence !== 'yearly' && progress.current;
  const streak = current && goal.cadence === 'daily' ? currentStreak(goal, logs, today) : 0;
  const marked = progress.completed && progress.done < progress.target;
  const status = progress.met ? 'Met' : !closedLabel && progress.pace;
  const period = { daily: 'day', weekly: 'week', monthly: 'month', quarterly: 'quarter' }[goal.cadence];
  return <li className="yg-row">
    {goal.icon && !scorecard && goal.icon !== '🎯'
      ? <span aria-hidden="true" className="yg-icon">{goal.icon}</span>
      : <CategoryArt id={scorecardCategory(goal).id} />}
    <div className="yg-title">
      <h3>{goal.title}</h3>
      {!scorecard && <button type="button" className="yg-edit" aria-label={'Edit ' + goal.title} disabled={disabled}
        aria-haspopup="dialog" onClick={event => onEdit(goal, event.currentTarget)}><Pencil size={16} aria-hidden /></button>}
    </div>
    <div className="yg-details">
      <div className="yg-progress" role="progressbar" aria-label={goal.title + ' progress'} aria-valuenow={percent}>
        <span style={{ width: percent + '%' }} />
      </div>
      <div className="yg-meta">
        {marked ? <span>Marked complete</span>
          : <span>{progress.done} / {progress.target} {milestone ? 'by year end' : 'this year'}</span>}
        {!scorecard && period && <span>{current
          ? current.done + ' / ' + current.target + (goal.cadence === 'daily' ? ' today' : ' this ' + period)
          : goal.period_target + ' per ' + period}</span>}
        {!scorecard && streak > 0 && <span>{streak}-day streak</span>}
        {!marked && status && <span className="yg-pace" data-pace={status}>{status}</span>}
        {hidden && <span className="yg-hidden"><EyeOff size={14} aria-hidden /> Off scorecard</span>}
      </div>
    </div>
    {scorecard ? <strong className="yg-percent">{percent}%</strong> : !closedLabel &&
      <div className="yg-log">
        <button type="button" className="yg-plus" aria-label={'Log ' + goal.title} disabled={disabled || blocked} onClick={() => onTap(goal)}>+1</button>
        {milestone && (!progress.met || goal.completed_at) &&
          <button type="button" className="yg-mark" disabled={disabled || blocked} onClick={() => onComplete(goal, !goal.completed_at)}
            aria-label={(goal.completed_at ? 'Undo completion of ' : 'Mark done: ') + goal.title}>
            {goal.completed_at ? <RotateCcw size={17} aria-hidden /> : <Check size={19} aria-hidden />}
            {goal.completed_at ? 'Undo' : 'Done'}
          </button>}
      </div>}
  </li>;
}

export default function YearlyGoals() {
  const [today, setToday] = useState(yearlyToday);
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [savedYears, setSavedYears] = useState([]);
  const [goals, setGoals] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editor, setEditor] = useState(null);
  const [scorecard, setScorecard] = useState(false);
  const [hiddenIds, setHiddenIds] = useState(localHidden);
  const [localOnly, setLocalOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failedIds, setFailedIds] = useState(new Set());
  const lock = useRef(false);
  const loadAbort = useRef(null);
  const toastTimer = useRef(null);
  const viewButton = useRef(null);
  const opener = useRef(null);

  function openEditor(goal, button) {
    opener.current = button;
    setEditor({ goal });
  }

  useEffect(() => {
    if (editor || !opener.current) return;
    const target = opener.current.isConnected ? opener.current : viewButton.current;
    target?.focus({ preventScroll: true });
    opener.current = null;
  }, [editor]);

  const years = useMemo(() => mergeYearChoices(savedYears), [savedYears]);
  const inFlight = busy || loading;

  function flash(text) {
    setMessage(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(''), 2500);
  }

  useEffect(() => {
    const timer = setInterval(() => setToday(yearlyToday()), 60_000);
    return () => { clearInterval(timer); clearTimeout(toastTimer.current); };
  }, []);

  async function refresh() {
    if (lock.current) return;
    loadAbort.current?.abort();
    const controller = new AbortController();
    loadAbort.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError('');
    try {
      const bounds = yearLogBounds(year);
      const [goalRows, logRows, yearRows, hiddenRows] = await Promise.all([
        supabase.from('yearly_goals').select(goalFields).eq('year', year).order('area').order('title').abortSignal(signal),
        supabase.from('yearly_goal_logs').select(logFields).gte('logged_on', bounds.start).lte('logged_on', bounds.end)
          .order('logged_on', { ascending: false }).order('created_at', { ascending: false }).abortSignal(signal),
        supabase.from('yearly_goals').select('year').abortSignal(signal),
        supabase.from('yearly_goals').select('id,scorecard_hidden').eq('year', year).abortSignal(signal),
      ]);
      if (signal.aborted) return;
      if (goalRows.error || logRows.error || yearRows.error) throw new Error('load');
      // Only a missing column permits the old device fallback. A failed visibility
      // read must never turn private rows into a shareable scorecard.
      const fallback = ['42703', 'PGRST204'].includes(hiddenRows.error?.code);
      if (hiddenRows.error && !fallback) throw hiddenRows.error;
      const hidden = localHidden();
      const choices = new Map((hiddenRows.data || []).map(row => [row.id, row.scorecard_hidden]));
      for (const goal of goalRows.data) {
        if (!fallback && typeof choices.get(goal.id) !== 'boolean') throw new Error('visibility');
        if (choices.get(goal.id)) hidden.add(goal.id);
      }
      setLocalOnly(fallback);
      setHiddenIds(hidden);
      setGoals(goalRows.data);
      setLogs(logRows.data);
      setSavedYears([...new Set(yearRows.data.map(row => row.year))]);
      if (shouldClearFailedLoads(lock.current)) setFailedIds(new Set());
    } catch {
      if (!signal.aborted) {
        setGoals(null);
        setError('Could not load your goals. Try again.');
      }
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    return () => loadAbort.current?.abort();
  }, [year]);

  useEffect(() => {
    function pull(event) {
      event.preventDefault();
      if (!inFlight && !editor) refresh();
    }
    function beforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('olt-pull-refresh', pull);
    if (busy) window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('olt-pull-refresh', pull);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [year, inFlight, busy, editor]);

  const logsByGoal = useMemo(() => {
    const map = {};
    for (const log of logs) (map[log.goal_id] ||= []).push(log);
    return map;
  }, [logs]);

  const active = (goals || []).filter(goal => !goal.archived_at);
  const archived = (goals || []).filter(goal => goal.archived_at);
  const shown = scorecard ? visibleScorecardGoals(active, hiddenIds) : active;
  const score = overallScore(shown, logsByGoal, today);
  const groups = groupGoalsByArea(shown);
  const closedLabel = !yearlyLoggingOpen(year, today) ? 'Logging opens January 1, ' + year + '.'
    : today > year + '-12-31' ? 'Logging closed December 31, ' + year + '.' : '';

  function setVisibility(id, hidden) {
    const next = new Set(hiddenIds);
    const local = localHidden();
    if (hidden) next.add(id); else next.delete(id);
    if (hidden && localOnly) local.add(id); else local.delete(id);
    setHiddenIds(next);
    saveLocalHidden(local);
  }

  // A single write at a time. Never retry a log or a destructive action on ambiguity.
  async function write(action, failure) {
    if (lock.current || inFlight) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function tap(goal) {
    if (closedLabel || failedIds.has(goal.id)) return;
    return write(async () => {
      setLogs(old => [{ id: 'pending-' + goal.id, goal_id: goal.id, logged_on: today, pending: true }, ...old]);
      try {
        const { data, error } = await supabase.rpc('log_yearly_goal', {
          p_goal_id: goal.id, p_logged_on: today, p_note: null,
        });
        if (error || !data?.id) throw new Error('unconfirmed');
        setLogs(old => resolvePendingLog(old, goal.id, data));
        flash('Logged ' + goal.title + '.');
      } catch (error) {
        setFailedIds(old => new Set(old).add(goal.id));
        setLogs(old => old.filter(row => !row.pending));
        throw error;
      }
    }, 'Could not confirm that entry. Check saved goals before logging again.');
  }

  function setCompleted(goal, completed) {
    if (closedLabel || goal.cadence !== 'milestone') return;
    return write(async () => {
      const { data, error } = await supabase.rpc('set_yearly_goal_completed', { p_goal_id: goal.id, p_completed: completed });
      if (error || data?.id !== goal.id) throw new Error('unconfirmed');
      setGoals(old => old.map(item => item.id === goal.id ? { ...item, completed_at: data.completed_at } : item));
      flash(completed ? 'Marked done.' : 'Marked open.');
    }, 'Could not confirm that change. Check saved goals before trying again.');
  }

  function undo(log) {
    return write(async () => {
      const { data, error } = await supabase.rpc('undo_yearly_goal_log', { p_log_id: log.id });
      if (error || data !== log.id) throw new Error('unconfirmed');
      setLogs(old => old.filter(row => row.id !== log.id));
    }, 'Could not confirm removal. Close the editor and check your saved goals.');
  }

  function save(payload, hidden) {
    const goal = editor.goal;
    return write(async () => {
      if (goal) {
        const update = { ...payload, updated_at: new Date().toISOString() };
        if (payload.cadence !== 'milestone') update.completed_at = null;
        const changed = hidden !== hiddenIds.has(goal.id);
        if (changed && !localOnly) update.scorecard_hidden = hidden;
        const { data, error } = await supabase.from('yearly_goals')
          .update(update).eq('id', goal.id).select(goalFields).single();
        if (error || data?.id !== goal.id) throw new Error('update');
        setGoals(old => old.map(item => item.id === goal.id ? data : item));
        if (changed) setVisibility(goal.id, hidden);
        flash(changed && localOnly ? 'Scorecard choice saved on this device only.' : 'Goal updated.');
      } else {
        const { data, error } = await supabase.from('yearly_goals').insert(payload).select(goalFields).single();
        if (error || !data?.id) throw new Error('insert');
        setGoals(old => [...old, data]);
        setSavedYears(old => old.includes(data.year) ? old : [...old, data.year]);
        flash('Goal added.');
      }
      setEditor(null);
    }, 'Could not confirm the save. Check your goals before trying again.');
  }

  function archive(goal, restore = false) {
    if (!restore && !window.confirm('Archive this goal? You can restore it with its history later.')) return;
    return write(async () => {
      const { data, error } = await supabase.from('yearly_goals')
        .update({ archived_at: restore ? null : new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', goal.id).select(goalFields).single();
      if (error || data?.id !== goal.id) throw new Error('archive');
      setGoals(old => old.map(item => item.id === goal.id ? data : item));
      setEditor(null);
      flash(restore ? 'Goal restored.' : 'Goal archived.');
    }, 'Could not confirm the archive change. Check your goals before trying again.');
  }

  function deleteGoal(goal) {
    return write(async () => {
      // Owner RLS limits the delete. The foreign key removes only this goal's logs.
      const { data, error } = await supabase.from('yearly_goals').delete().eq('id', goal.id).select('id').single();
      if (error || data?.id !== goal.id) throw new Error('delete');
      setGoals(old => old.filter(item => item.id !== goal.id));
      setLogs(old => old.filter(log => log.goal_id !== goal.id));
      setVisibility(goal.id, false);
      setEditor(null);
      flash('Goal deleted.');
    }, 'Could not confirm deletion. Close the editor and check your goals before trying again.');
  }

  async function shareScorecard() {
    const lines = groups.flatMap(group => group.goals.map(goal => {
      const progress = goalProgress(goal, logsByGoal[goal.id] || [], today);
      if (progress.completed && progress.done < progress.target) return goal.title + ': Marked complete';
      return goal.title + ': ' + progress.done + '/' + progress.target + ' (' + Math.round(progress.ratio * 100) + '%)';
    }));
    const text = year + ' scorecard · ' + score.score + '% average progress · ' +
      score.met + ' of ' + score.total + (score.total === 1 ? ' goal' : ' goals') + ' met\n' + lines.join('\n');
    try {
      if (navigator.share) await navigator.share({ title: year + ' scorecard', text });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text); flash('Scorecard copied.'); }
      else window.print();
    } catch (error) {
      if (error.name !== 'AbortError') flash('Could not share the scorecard.');
    }
  }

  function chooseYear(next) {
    if (next === year || inFlight) return;
    setGoals(null);
    setLogs([]);
    setMessage('');
    setFailedIds(new Set());
    setLoading(true);
    setYear(next);
  }

  const add = event => openEditor(null, event.currentTarget);
  return <>
    <AppHeader title={year + ' Goals'} />
    <main className={'content yg-page' + (scorecard ? ' yg-scorecard' : '')}>
      <header className="yg-toolbar yg-no-print">
        <div role="group" aria-label="Goal view" className="yg-views">
          <button ref={viewButton} aria-pressed={!scorecard} onClick={() => setScorecard(false)}>My goals</button>
          <button aria-pressed={scorecard} onClick={() => setScorecard(true)}>Scorecard</button>
        </div>
        <select aria-label="Year" value={year} disabled={inFlight} onChange={e => chooseYear(Number(e.target.value))}>
          {years.map(choice => <option key={choice} value={choice}>{choice}</option>)}
        </select>
      </header>
      {(error || failedIds.size > 0) && !editor && <div className="yg-alert yg-no-print" role="alert">
        {error || 'Check your saved goals before logging again.'}
        <button type="button" className="olt-quiet" disabled={inFlight} onClick={refresh}>Check saved goals</button>
      </div>}
      {message && !editor && <p className="yg-toast yg-no-print" role="status">{message}</p>}
      {!goals && loading && <p className="panel yg-empty" role="status">Loading goals…</p>}
      {goals && <>
        {shown.length ? <>
          <Overview year={year} score={score} scorecard={scorecard} onAdd={add} onShare={shareScorecard} disabled={inFlight} />
          {closedLabel && !scorecard && <p className="yg-closed">{closedLabel}</p>}
          {groups.map(group => <section key={group.area} className="yg-group" aria-label={group.area + ' goals'}>
            <h2>{group.area}</h2>
            <ul className="panel yg-list">
              {group.goals.map(goal => <GoalRow key={goal.id} goal={goal} logs={logsByGoal[goal.id] || []}
                today={today} closedLabel={closedLabel} hidden={hiddenIds.has(goal.id)} scorecard={scorecard}
                disabled={inFlight} blocked={failedIds.has(goal.id)}
                onEdit={openEditor} onTap={tap} onComplete={setCompleted} />)}
            </ul>
          </section>)}
        </> : <section className="panel yg-empty">
          <Target size={36} aria-hidden />
          <h1>{scorecard ? 'No goals on this scorecard' : 'No active goals for ' + year}</h1>
          {scorecard && active.length > 0 && <p>Edit a goal and select “Include on scorecard” to show it here.</p>}
          <button type="button" className="primary yg-no-print" disabled={inFlight}
            onClick={scorecard ? () => setScorecard(false) : add}>{scorecard ? 'Back to my goals' : 'Add goal'}</button>
        </section>}
        {scorecard && shown.length > 0 && shown.length < active.length &&
          <p className="yg-footnote yg-no-print">{active.length - shown.length} hidden · Change visibility in Edit goal</p>}
        {!scorecard && archived.length > 0 && <details className="yg-archive">
          <summary>Archived goals ({archived.length})</summary>
          <ul className="panel yg-list">
            {archived.map(goal => <li key={goal.id}><span>{goal.title}</span>
              <button type="button" className="olt-quiet" disabled={inFlight} onClick={() => archive(goal, true)}>Restore</button>
            </li>)}
          </ul>
        </details>}
      </>}
      {editor && <YearlyGoalEditor goal={editor.goal} year={year} hidden={hiddenIds.has(editor.goal?.id)}
        logs={logsByGoal[editor.goal?.id] || []} busy={inFlight} error={error}
        onClose={() => { setEditor(null); setError(''); }}
        onSave={save} onUndo={undo} onArchive={archive} onDelete={deleteGoal} />}
    </main>
  </>;
}
