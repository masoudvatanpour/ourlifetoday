import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, ListChecks, SlidersHorizontal, UsersRound } from 'lucide-react';
import { kidPaths } from '../lib/returnRoute';
import { useAuth } from '../lib/AuthContext';
import { getKids } from '../lib/storage';
import { getProgress } from '../lib/progress';
import { formatDateDisplay, today } from '../lib/dateUtils';
import BackButton from '../components/BackButton';

export default function KidPicker() {
  const { chooseProfile } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const next = kidPaths.includes(state?.profileNext) ? state.profileNext : '/today';
  const date = today();
  const profiles = getKids().map(kid => ({ kid, ...getProgress(kid.id, date, 7) }));
  const completed = profiles.reduce((n, p) => n + p.days.at(-1).completed, 0);
  const total = profiles.reduce((n, p) => n + p.goalStats.length, 0);

  return (
    <>
      <BackButton />
      <main className="content family-overview">
        <header className="page-head">
          <div><h1>Family Goals</h1><p>{formatDateDisplay(date)}</p></div>
          <Link className="primary" to="/parent"><SlidersHorizontal size={18} />Manage family</Link>
        </header>
        <section className="family-total">
          <div>
            <small>Today’s progress</small>
            <h2>{total ? `${completed} of ${total} goals complete` : 'Set your first goals'}</h2>
            <progress aria-label="Family goals today" value={completed} max={total || 1} />
          </div>
          <Link to="/parent/report">See family report <ArrowRight size={18} /></Link>
        </section>
        <h2>Choose a profile</h2>
        <div className="profile-grid">
          {profiles.map(({ kid, days, streak }) => {
            const day = days.at(-1);
            return (
              <button key={kid.id} className="panel profile" onClick={() => {
                chooseProfile(kid.id);
                navigate(next, { replace: true });
              }}>
                <span className="avatar" aria-hidden>{kid.avatar}</span>
                <strong>{kid.name}</strong>
                <p>{day.total ? `${day.completed} of ${day.total} done today` : 'No active goals'}</p>
                <div className="week-bars" aria-label="Last seven days">
                  {days.map(d => <i key={d.date} title={formatDateDisplay(d.date)}
                    style={{ '--fill': (d.rate || 0) * 100 + '%' }} />)}
                </div>
                <small>{streak ? `${streak === 7 ? '7+' : streak} day streak` : 'Open checklist'} <ArrowRight size={16} /></small>
              </button>
            );
          })}
          {!profiles.length && <Link className="panel p-6" to="/parent/kids" state={{ add: true }}>Add a profile to start →</Link>}
        </div>
        <div className="family-links">
          <Link to="/parent/kids"><UsersRound />Profiles</Link>
          <Link to="/parent/goals"><ListChecks />Manage goals</Link>
          <Link to="/parent/school"><CalendarDays />School week</Link>
        </div>
      </main>
    </>
  );
}
