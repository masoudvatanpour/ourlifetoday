import { getProgress } from '../lib/progress';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { getKids, getRewards } from '../lib/storage';
import { getTheme } from '../lib/themes';
import { today, formatDateDisplay } from '../lib/dateUtils';

export default function ParentHome() {
  const navigate = useNavigate();
  const kids = getKids();
  const todayStr = today();
  const kidStats = useMemo(() => {
    return kids.map((kid) => {
      const { days, goalStats, perfectDays } = getProgress(kid.id, todayStr, 7);
      const todayComp = days.at(-1);
      const rewards = getRewards(kid.id);
      const stars = rewards.filter((r) => r.type === 'star').length;
      const trophies = rewards.filter((r) => r.type === 'trophy').length;

      const goalIssues = goalStats.filter(goal => goal.rate < 0.5);
      return { ...kid, todayComp, perfectDays7: perfectDays, stars, trophies, goalIssues };
    });
  }, [todayStr]);

  return (
    <>
      <header className="page-head">
        <div><h1>Family progress</h1><p>{formatDateDisplay(todayStr)}</p></div>
        <button className="primary" onClick={() => navigate('/parent/kids', { state: { add: true } })}>
          <Plus size={18} />Add profile
        </button>
      </header>
      <div className="summary-grid">
        {kidStats.map(kid => (
          <article key={kid.id} className="panel summary">
            <header>
              <span className={`avatar ${getTheme(kid.color).bgLight}`}>{kid.avatar}</span>
              <div><h2>{kid.name}</h2><small>Age {kid.age}</small></div>
            </header>
            <div className="flex justify-between mt-5">
              <strong>Today’s goals</strong>
              <strong>{kid.todayComp.completed} / {kid.todayComp.total}</strong>
            </div>
            <progress aria-label={`${kid.name} today`} value={kid.todayComp.rate ?? 0} max="1" />
            <dl>
              <div><dt>Perfect days</dt><dd>{kid.perfectDays7} / 7</dd></div>
              <div><dt>Stars</dt><dd>{kid.stars}</dd></div>
              <div><dt>Trophies</dt><dd>{kid.trophies}</dd></div>
            </dl>
            {kid.goalIssues.length > 0 && (
              <div className="attention">
                <strong>Under 50% in the last 7 days</strong>
                <p>{kid.goalIssues.map(g => g.title).join(' · ')}</p>
              </div>
            )}
            <button onClick={() => navigate('/parent/goals', { state: { kidId: kid.id } })}>
              Manage goals <ArrowRight size={16} />
            </button>
          </article>
        ))}
      </div>
      {!kids.length && <p className="panel p-6">Add your first child to set goals and track progress.</p>}
    </>
  );
}
