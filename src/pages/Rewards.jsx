import { useMemo } from 'react';
import { useAuth } from '../lib/AuthContext';
import { getTheme } from '../lib/themes';
import { getRewards } from '../lib/storage';
import { formatShort } from '../lib/dateUtils';

function TrophyCard({ reward }) {
  return (
    <div className="bg-white rounded-2xl p-3 flex flex-col items-center gap-1 shadow-sm border border-yellow-100 animate-fade-in">
      <span className="text-4xl">{reward.icon}</span>
      <p className="text-xs font-bold text-gray-700 text-center">{reward.name}</p>
      <p className="text-xs text-gray-400">{formatShort(reward.earnedAt?.split('T')[0])}</p>
    </div>
  );
}

export default function Rewards() {
  const { currentKid } = useAuth();
  const theme = getTheme(currentKid?.color);

  const { stars, trophies, gameWins } = useMemo(() => {
    if (!currentKid) return { stars: [], trophies: [], gameWins: [] };
    const all = getRewards(currentKid.id);
    const stars = all.filter((r) => r.type === 'star');
    const trophies = all.filter((r) => r.type === 'trophy');
    const gameWins = all.filter((r) => r.type === 'game_win');
    return { stars, trophies, gameWins };
  }, [currentKid]);

  if (!currentKid) return null;

  return (
    <>
      <header className="page-head">
        <div><h1>My rewards</h1><p>Stars and trophies you’ve earned</p></div>
      </header>

      <div className="space-y-5">
        {/* Star counter */}
        <div className={`bg-white rounded-3xl p-6 shadow-sm border-2 border-yellow-200`}>
          <div className="flex items-center gap-4">
            <div className="text-7xl">⭐</div>
            <div>
              <p className="text-5xl font-black text-yellow-500">{stars.length}</p>
              <p className="text-lg font-bold text-gray-600">Stars earned</p>
              <p className="text-sm text-gray-400">1 star per perfect day</p>
            </div>
          </div>
        </div>

        {/* Trophies */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-2xl">🏆</span>
            <h3 className="font-black text-gray-700 text-xl">Trophies ({trophies.length})</h3>
          </div>
          {trophies.length === 0 ? (
            <div className="text-center py-6 text-gray-400">
              <p className="text-4xl mb-2">🏅</p>
              <p className="font-medium">Reach your weekly goal to earn a trophy!</p>
              <p className="text-sm mt-1">Need {currentKid.weeklyTarget || 5} perfect days in a week</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {trophies.map((t) => <TrophyCard key={t.id} reward={t} />)}
            </div>
          )}
        </div>

        {gameWins.length > 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm">
            <h3 className="font-black text-gray-700 text-xl mb-4">Past game wins ({gameWins.length})</h3>
            <div className="grid grid-cols-3 gap-3">
              {gameWins.map((reward) => <TrophyCard key={reward.id} reward={reward} />)}
            </div>
          </div>
        )}

        <a href="/games/" className="block py-4 px-5 rounded-2xl bg-emerald-700 text-white text-center font-bold">
          All games 🎮
        </a>

        {/* Motivational message */}
        <div className={`${theme.bgMed} rounded-2xl p-4 text-center`}>
          <p className={`text-sm font-semibold ${theme.text}`}>
            {stars.length === 0
              ? '✨ Complete all your goals today to earn your first star!'
              : stars.length < 7
              ? `🌟 ${7 - stars.length} more stars to get a full week of stars!`
              : `🎉 You have ${stars.length} stars — you're incredible!`}
          </p>
        </div>
      </div>
    </>
  );
}
