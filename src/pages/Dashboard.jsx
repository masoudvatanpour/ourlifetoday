import { getProgress } from '../lib/progress';
import { useMemo } from 'react';
import { useAuth } from '../lib/AuthContext';
import { getTheme } from '../lib/themes';
import { getRewards } from '../lib/storage';
import { getDayName, today } from '../lib/dateUtils';

function MiniBar({ value, color, label, isToday }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex flex-col items-center gap-1 flex-1">
      <span className="text-xs text-gray-500">{pct}%</span>
      <div className="w-full bg-gray-100 rounded-md overflow-hidden h-20 flex flex-col justify-end">
        <div
          className="w-full rounded-sm transition-all duration-700"
          style={{ height: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className={`text-xs font-semibold ${isToday ? 'text-gray-800' : 'text-gray-400'}`}>{label}</span>
    </div>
  );
}

export default function Dashboard() {
  const { currentKid } = useAuth();
  const theme = getTheme(currentKid?.color);
  const todayStr = today();

  const { days, streak, bestStreak, rate: monthRate, goalStats } = useMemo(
    () => getProgress(currentKid.id, todayStr), [currentKid.id, todayStr]);
  const rewards = getRewards(currentKid.id);
  const stars = rewards.filter(r => r.type === 'star').length;
  const trophies = rewards.filter(r => r.type === 'trophy').length;
  const goalRates = [...goalStats].sort((a, b) => b.rate - a.rate);

  return (
    <>
      <header className="page-head">
        <div><h1>My stats</h1><p>Streaks, rewards and daily progress</p></div>
      </header>

      <div className="space-y-4">
        {/* Top stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { emoji: '🔥', value: streak, label: 'Current streak', sub: 'in the last 30 days' },
            { emoji: '🏆', value: bestStreak, label: 'Best streak', sub: 'in the last 30 days' },
            { emoji: '⭐', value: stars, label: 'Total stars', sub: 'earned' },
            { emoji: '🥇', value: trophies, label: 'Trophies', sub: 'collected' },
          ].map(({ emoji, value, label, sub }) => (
            <div key={label} className={`bg-white rounded-2xl p-4 shadow-sm border ${theme.border}`}>
              <div className="text-3xl mb-1">{emoji}</div>
              <div className={`text-3xl font-black ${theme.textDark}`}>{value}</div>
              <div className="text-sm font-semibold text-gray-600">{label}</div>
              <div className="text-xs text-gray-400">{sub}</div>
            </div>
          ))}
        </div>

        {/* Monthly rate */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold text-gray-700">Perfect day rate</h3>
            <span className={`text-2xl font-black ${theme.textDark}`}>{Math.round(monthRate * 100)}%</span>
          </div>
          <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${monthRate * 100}%`, backgroundColor: theme.primaryHex }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-1">Last 30 days</p>
        </div>

        {/* Weekly bars */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <h3 className="font-bold text-gray-700 mb-4">Last 7 days</h3>
          <div className="flex gap-2">
            {days.slice(-7).map((d) => (
              <MiniBar
                key={d.date}
                value={d.rate ?? 0}
                color={theme.primaryHex}
                label={getDayName(d.date)}
                isToday={d.date === todayStr}
              />
            ))}
          </div>
        </div>

        {/* Per-goal breakdown */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <h3 className="font-bold text-gray-700 mb-3">Goal breakdown (30 days)</h3>
          <div className="space-y-3">
            {goalRates.map((g) => (
              <div key={g.id}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{g.icon}</span>
                    <span className="text-sm font-medium text-gray-700">{g.title}</span>
                  </div>
                  <span className="text-sm font-bold text-gray-600">{Math.round(g.rate * 100)}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${g.rate * 100}%`, backgroundColor: theme.primaryHex }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
