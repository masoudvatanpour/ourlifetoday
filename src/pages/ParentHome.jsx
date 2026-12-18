import { getProgress } from '../lib/progress';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { getKids, getRewards } from '../lib/storage';
import { saveSettings } from '../lib/db';
import { getTheme } from '../lib/themes';
import { today, formatDateDisplay } from '../lib/dateUtils';

export default function ParentHome() {
  const navigate = useNavigate();
  const kids = getKids();
  const todayStr = today();
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinMessage, setPinMessage] = useState('');
  const changePin = async (event) => {
    event.preventDefault();
    if (savingPin) return;
    if (!/^\d{4}$/.test(pin) || pin === '0000') {
      setPinMessage('Choose four digits other than 0000.'); return;
    }
    if (pin !== pinConfirm) {
      setPinMessage('The PINs do not match.'); return;
    }
    setSavingPin(true);
    setPinMessage('');
    try {
      await saveSettings({ parentPin: pin });
      setPin('');
      setPinConfirm('');
      setPinMessage('Parent PIN changed.');
    } catch {
      setPinMessage('Could not confirm the PIN change. Check your connection and sign in again.');
    } finally {
      setSavingPin(false);
    }
  };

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
        <div><h1>Parent dashboard</h1><p>{formatDateDisplay(todayStr)}</p></div>
        <button className="primary" onClick={() => navigate('/parent/kids', { state: { add: true } })}>
          <Plus size={18} />Add kid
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
      <details className="panel mt-5 p-5">
        <summary className="cursor-pointer font-bold text-gray-800">Change parent PIN</summary>
        <form onSubmit={changePin} className="mt-4 space-y-3">
          <p className="text-sm text-gray-600">The PIN switches profiles on this device; it is not a substitute for your Google account sign-in.</p>
          {[
            { label: 'New parent PIN', value: pin, change: setPin },
            { label: 'Confirm new parent PIN', value: pinConfirm, change: setPinConfirm },
          ].map(({ label, value, change }) => <label key={label} className="block text-sm font-bold text-gray-700">{label}
            <input type="password" inputMode="numeric" autoComplete="off" maxLength={4}
              className="mt-1 block w-full rounded-xl border p-3" value={value}
              onChange={(event) => change(event.target.value.replace(/\D/g, '').slice(0, 4))} />
          </label>)}
          <button disabled={savingPin} className="rounded-xl bg-emerald-800 px-4 py-3 font-bold text-white" type="submit">Save parent PIN</button>
          <p role="status" className="text-sm text-gray-700">{pinMessage}</p>
        </form>
      </details>
    </>
  );
}
