import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, ListChecks, Plus, SlidersHorizontal, UsersRound } from 'lucide-react';
import { getKids, getGoals, getGoalLogs, generateId, hasDailyStarForDate } from '../lib/storage';
import { setGoalLogStatus, saveGoal, addReward } from '../lib/db';
import { dayState } from '../lib/goalsBoard';
import { formatDateDisplay, today } from '../lib/dateUtils';
import BackButton from '../components/BackButton';
import CelebrationModal from '../components/CelebrationModal';

// Single-screen Family Goals board: filter by kid, kids tap to claim,
// a parent approves (per item or Approve all), cartoons unlock per kid
// when every goal due today is approved. Approval happens in
// front of the parent.
export default function KidPicker() {
  const date = today();
  const [filter, setFilter] = useState('both');
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const [oneOff, setOneOff] = useState({});
  const busy = useRef(false);
  const kids = getKids();
  const shown = filter === 'both' ? kids : kids.filter((k) => k.id === filter);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => { refresh(); }, [refresh]);

  const run = async (action) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      await action();
      refresh();
    } catch {
      setError('That didn’t save. Try again when you’re connected.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  // After approvals, check each kid for cartoon unlock + Daily Star.
  const checkUnlock = async (kid) => {
    const state = dayState(getGoals(kid.id), getGoalLogs(kid.id, date, date), date);
    if (!state.unlocked) return;
    if (!hasDailyStarForDate(kid.id, date)) {
      await addReward({
        kidId: kid.id, type: 'star', icon: '⭐', name: 'Daily Star',
        forDate: date, reason: 'Completed all goals',
      });
    }
    setCelebration({
      icon: '📺', label: `${kid.name} unlocked cartoons!`,
      detail: 'All of today’s goals are approved. Cartoon time!',
    });
  };

  const claim = (kid, goal) => run(() => setGoalLogStatus(goal.id, kid.id, date, 'claimed'));
  const unclaim = (kid, goal) => run(() => setGoalLogStatus(goal.id, kid.id, date, null));
  const approve = (kid, goal) => run(async () => {
    await setGoalLogStatus(goal.id, kid.id, date, 'approved');
    await checkUnlock(kid);
  });
  const approveAll = (kid, items) => run(async () => {
    for (const { goal, status } of items) {
      if (status !== 'approved' && status !== 'skipped') {
        await setGoalLogStatus(goal.id, kid.id, date, 'approved');
      }
    }
    await checkUnlock(kid);
  });
  const skip = (kid, goal) => run(async () => {
    await setGoalLogStatus(goal.id, kid.id, date, 'skipped');
    await checkUnlock(kid);
  });
  const unskip = (kid, goal) => run(() => setGoalLogStatus(goal.id, kid.id, date, null));

  const addOneOff = (kid) => {
    const title = (oneOff[kid.id] || '').trim();
    if (!title) return;
    void run(async () => {
      await saveGoal({
        id: generateId(), kidId: kid.id, title, icon: '⭐', category: 'learning',
        active: true, order: getGoals(kid.id).length, daysOfWeek: null, oneOffDate: date,
      });
      setOneOff((o) => ({ ...o, [kid.id]: '' }));
    });
  };

  return (
    <>
      <BackButton />
      <main className="content family-overview" data-version={version}>
        <header className="page-head">
          <div><h1>Family Goals</h1><p>{formatDateDisplay(date)}</p></div>
          <Link className="primary" to="/parent"><SlidersHorizontal size={18} />Manage family</Link>
        </header>

        <div className="board-filter" role="group" aria-label="Show goals for">
          <button aria-pressed={filter === 'both'} onClick={() => setFilter('both')}>Both</button>
          {kids.map((kid) => (
            <button key={kid.id} aria-pressed={filter === kid.id} onClick={() => setFilter(kid.id)}>
              {kid.avatar} {kid.name}
            </button>
          ))}
        </div>

        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-900">{error}</p>}

        <div className="board-grid">
          {shown.map((kid) => {
            const state = dayState(getGoals(kid.id), getGoalLogs(kid.id, date, date), date);
            return (
              <section key={kid.id} className="panel board-kid" aria-busy={pending}>
                <header className="board-kid-head">
                  <span className="avatar" aria-hidden>{kid.avatar}</span>
                  <div>
                    <h2>{kid.name}</h2>
                    <p>{state.total ? `${state.approved} of ${state.total} approved` : 'No goals due today'}</p>
                  </div>
                </header>
                <div className={`cartoon-banner ${state.unlocked ? 'unlocked' : ''}`} role="status">
                  {state.unlocked
                    ? <>📺 Cartoon time! {kid.name} unlocked cartoons.</>
                    : <>🔒 Finish today’s goals to unlock cartoons</>}
                </div>
                <progress aria-label={`${kid.name} progress`} value={state.approved} max={state.total || 1} />
                <div className="board-items">
                  {state.items.map(({ goal, status }) => (
                    <div key={goal.id} className={`board-item status-${status || 'todo'}`}>
                      <span className="goal-icon" aria-hidden>{goal.icon}</span>
                      <span className="board-item-title">
                        <strong>{goal.title}</strong>
                        <small>
                          {status === 'approved' ? 'Approved ✓'
                            : status === 'claimed' ? 'Done — waiting for approval'
                            : status === 'skipped' ? 'Skipped today'
                            : 'Tap when done'}
                        </small>
                      </span>
                      {status === 'approved' && (
                        <button className="board-btn" disabled={pending} onClick={() => unclaim(kid, goal)}>Undo</button>
                      )}
                      {status === 'claimed' && (
                        <>
                          <button className="board-btn approve" disabled={pending} onClick={() => approve(kid, goal)}>
                            <Check size={16} /> Approve
                          </button>
                          <button className="board-btn" disabled={pending} onClick={() => unclaim(kid, goal)}>Undo</button>
                        </>
                      )}
                      {status === 'skipped' && (
                        <button className="board-btn" disabled={pending} onClick={() => unskip(kid, goal)}>Unskip</button>
                      )}
                      {!status && (
                        <>
                          <button className="board-btn claim" disabled={pending} onClick={() => claim(kid, goal)}>I did it!</button>
                          <button className="board-btn" disabled={pending} onClick={() => skip(kid, goal)}>Skip today</button>
                        </>
                      )}
                    </div>
                  ))}
                  {state.total === 0 && <p className="board-empty">Nothing due today. 🎉</p>}
                </div>
                {state.total > 0 && !state.unlocked && (
                  <button className="primary board-approve-all" disabled={pending}
                    onClick={() => approveAll(kid, state.items)}>
                    <Check size={18} /> Approve all for {kid.name}
                  </button>
                )}
                <form className="board-oneoff" onSubmit={(e) => { e.preventDefault(); addOneOff(kid); }}>
                  <input aria-label={`Add a goal for ${kid.name} today`} placeholder="Add for today only…"
                    value={oneOff[kid.id] || ''}
                    onChange={(e) => setOneOff((o) => ({ ...o, [kid.id]: e.target.value }))} />
                  <button type="submit" disabled={pending}><Plus size={16} /> Add</button>
                </form>
              </section>
            );
          })}
          {!kids.length && <Link className="panel p-6" to="/parent/kids" state={{ add: true }}>Add a profile to start →</Link>}
        </div>

        <div className="family-links">
          <Link to="/parent/kids"><UsersRound />Profiles</Link>
          <Link to="/parent/goals"><ListChecks />Manage goals &amp; defaults</Link>
          <Link to="/parent/school"><CalendarDays />School week</Link>
        </div>
      </main>
      <CelebrationModal
        show={!!celebration}
        onClose={() => setCelebration(null)}
        title={celebration ? `${celebration.icon} ${celebration.label}` : ''}
        subtitle={celebration?.detail}
        reward={celebration}
      />
    </>
  );
}
