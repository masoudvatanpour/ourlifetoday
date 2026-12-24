import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../lib/AuthContext';
import { Link } from 'react-router-dom';
import { Check, Trophy } from 'lucide-react';
import {
  getGoals, getGoalLogStatus, getDayCompletion, hasDailyStarForDate, getRewards,
} from '../lib/storage';
import { setGoalLogStatus, addReward } from '../lib/db';
import { goalAppliesOn } from '../lib/goalsBoard';
import { today, formatDateDisplay, getWeekDates, getWeekOf, getDayName, formatShort } from '../lib/dateUtils';
import GoalCheckItem from '../components/GoalCheckItem';
import CelebrationModal from '../components/CelebrationModal';

export default function Today() {
  const { currentKid } = useAuth();

  const todayStr = today();
  const [remainingOnly, setRemainingOnly] = useState(false);
  const [goals, setGoals] = useState([]);
  const [completedMap, setCompletedMap] = useState({});
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationData, setCelebrationData] = useState(null);
  const [allDone, setAllDone] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [saveError, setSaveError] = useState('');
  const [retryReward, setRetryReward] = useState(false);

  const loadData = useCallback(() => {
    if (!currentKid) return;
    const g = getGoals(currentKid.id).filter((g) => goalAppliesOn(g, todayStr)).sort((a, b) => a.order - b.order);
    setGoals(g);
    const map = {};
    g.forEach((goal) => { map[goal.id] = getGoalLogStatus(goal.id, todayStr); });
    setCompletedMap(map);
    const completion = getDayCompletion(currentKid.id, todayStr);
    setAllDone(completion.total > 0 && completion.completed === completion.total);
  }, [currentKid, todayStr]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleToggle = async (goalId) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setSaveError('');
    try {
      try {
        // Tap cycles: to-do -> claimed (kid) -> approved (parent) -> cleared.
        const status = getGoalLogStatus(goalId, todayStr);
        const next = !status ? 'claimed' : status === 'claimed' ? 'approved' : null;
        await setGoalLogStatus(goalId, currentKid.id, todayStr, next);
      } catch {
        setSaveError('That check-in didn’t save. Try again when you’re connected.');
        return;
      }
      loadData();
      const { total, completed } = getDayCompletion(currentKid.id, todayStr);
      if (total > 0 && completed === total && !allDone) await saveRewards();
      else setRetryReward(false);
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const saveRewards = async () => {
    try {
      await checkForRewards();
      setRetryReward(false);
    } catch {
      setSaveError('Your check-ins saved, but a reward couldn’t save.');
      setRetryReward(true);
    }
  };

  const retryRewardSave = async () => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setSaveError('');
    try {
      await saveRewards();
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const checkForRewards = async () => {
    let reward = { icon: '🌟', label: 'Daily Star!', detail: 'You completed all your goals today!' };
    const alreadyHasStar = hasDailyStarForDate(currentKid.id, todayStr);

    if (!alreadyHasStar) {
      await addReward({ kidId: currentKid.id, type: 'star', icon: '⭐', name: 'Daily Star', forDate: todayStr, reason: 'Completed all goals' });
    }

    // Check weekly target
    const weekDates = getWeekDates(todayStr);
    const weekTarget = currentKid.weeklyTarget || 5;
    let daysCompleted = 0;
    for (const d of weekDates) {
      if (d > todayStr) continue;
      const { total, completed } = getDayCompletion(currentKid.id, d);
      if (total > 0 && completed === total) daysCompleted++;
    }

    if (daysCompleted >= weekTarget) {
      const weekOf = getWeekOf(todayStr);
      const alreadyHasTrophy = getRewards(currentKid.id).some((r) => r.type === 'trophy' && r.forWeek === weekOf);
      if (!alreadyHasTrophy) {
        reward = {
          icon: '🏆',
          label: 'Trophy Earned!',
          detail: `You completed your goals ${daysCompleted} days this week!`,
        };
        await addReward({ kidId: currentKid.id, type: 'trophy', icon: '🏆', name: 'Weekly Trophy', forWeek: weekOf, reason: `Completed ${daysCompleted}/${weekTarget} days` });
      }
    }

    setCelebrationData({ icon: reward.icon, label: reward.label, detail: reward.detail });
    setShowCelebration(true);
  };

  if (!currentKid) return null;

  const completedCount = Object.values(completedMap).filter((s) => s === 'approved').length;
  const total = goals.length;
  const progress = total > 0 ? completedCount / total : 0;

  const days = getWeekDates(todayStr).map(date => {
    const { total, completed } = getDayCompletion(currentKid.id, date);
    return { date, perfect: date <= todayStr && total > 0 && completed === total };
  });
  const perfectDays = days.filter(day => day.perfect).length;
  const target = currentKid.weeklyTarget || 5;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{currentKid.name}’s day</h1>
          <p>{formatDateDisplay(todayStr)}</p>
        </div>
        <span className="avatar bg-emerald-50">{currentKid.avatar}</span>
      </header>
      <div className="today-layout">
        <section className="panel checklist" aria-busy={pending}>
          <header>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2>My checklist</h2>
              <button className="filter-toggle" aria-pressed={remainingOnly} onClick={() => setRemainingOnly(!remainingOnly)}>
                {remainingOnly ? 'Show all' : 'Remaining only'}
              </button>
            </div>
            <div aria-live="polite">{allDone ? 'All done!' : `${completedCount} of ${total} complete`}</div>
            <progress aria-label="Daily progress" value={progress} max="1" />
          </header>
          {saveError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-900">{saveError}</p>}
          {retryReward && (
            <button type="button" onClick={retryRewardSave} disabled={pending} className="rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white">
              Retry saving reward
            </button>
          )}
          {goals.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-6xl mb-4">📋</p>
              <p className="text-xl font-semibold">No goals yet!</p>
              <p className="text-sm mt-2"><Link className="underline" to="/parent/goals" state={{ kidId: currentKid.id }}>Set up your goals</Link></p>
            </div>
          ) : (
            remainingOnly && allDone ? <p className="p-6">Everything is checked off.</p> :
            goals.filter(g => !remainingOnly || completedMap[g.id] !== 'approved').map((goal) => (
              <GoalCheckItem
                key={goal.id}
                goal={goal}
                disabled={pending}
                completed={completedMap[goal.id] === 'approved'}
                status={completedMap[goal.id]}
                onToggle={() => handleToggle(goal.id)}
              />
            ))
          )}

        </section>
        <div className="space-y-4">
        <aside className="panel weekly">
          <Trophy aria-hidden />
          <h2>Weekly trophy</h2>
          <p>{perfectDays} of {target} perfect days</p>
          <ol>
            {days.map(({ date, perfect }) => (
              <li key={date} aria-current={date === todayStr ? 'date' : undefined}>
                {getDayName(date)}
                <span className={perfect ? 'perfect' : ''}>
                  {perfect ? <><Check size={17} aria-hidden /><span className="sr-only">Complete</span></> : formatShort(date).split(' ')[1]}
                </span>
              </li>
            ))}
          </ol>
          <small>{perfectDays >= target ? 'You reached your weekly goal!' : 'Finish all your goals in a day to earn a star.'}</small>
        </aside>
        <Link className="olt-quiet w-full" to="/parent/goals" state={{ kidId: currentKid.id }}>Manage my goals</Link>
        </div>
      </div>

      <CelebrationModal
        show={showCelebration}
        onClose={() => setShowCelebration(false)}
        title={celebrationData?.icon + ' ' + celebrationData?.label}
        subtitle={celebrationData?.detail}
        reward={celebrationData}
      />
    </>
  );
}
