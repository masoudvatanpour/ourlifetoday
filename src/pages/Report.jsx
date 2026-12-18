import { getProgress } from '../lib/progress';
import { useMemo } from 'react';
import { useAuth } from '../lib/AuthContext';
import { getTheme } from '../lib/themes';
import { getDayName, today } from '../lib/dateUtils';

function InsightCard({ emoji, title, items, bg, textColor }) {
  return (
    <div className={`rounded-2xl p-4 ${bg}`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-2xl">{emoji}</span>
        <h3 className={`font-bold text-lg ${textColor}`}>{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="text-sm">Nothing to show yet — keep going!</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2 bg-white/60 rounded-xl p-2">
              <span className="text-xl">{item.icon}</span>
              <div className="flex-1">
                <p className={`text-sm font-semibold ${textColor}`}>{item.title}</p>
                <p className="text-xs">{Math.round(item.rate * 100)}% of days</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Report() {
  const { currentKid } = useAuth();
  const theme = getTheme(currentKid?.color);
  const todayStr = today();

  const analysis = useMemo(() => {
    const { days, goalStats: goalRates, perfectDays, totalDays, streak } = getProgress(currentKid.id, todayStr);
    const crushing = goalRates.filter((g) => g.rate >= 0.75).sort((a, b) => b.rate - a.rate);
    const steady = goalRates.filter((g) => g.rate >= 0.4 && g.rate < 0.75).sort((a, b) => b.rate - a.rate);
    const needsWork = goalRates.filter((g) => g.rate < 0.4).sort((a, b) => a.rate - b.rate);

    // Best/worst days of week
    const dayMap = { Mon: [], Tue: [], Wed: [], Thu: [], Fri: [], Sat: [], Sun: [] };
    days.forEach(({ date, rate }) => {
      if (rate !== null) dayMap[getDayName(date)].push(rate);
    });
    const dayAvgs = Object.entries(dayMap).map(([day, rates]) => ({
      day,
      avg: rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : 0,
      count: rates.length,
    })).filter((d) => d.count > 0).sort((a, b) => b.avg - a.avg);

    return { crushing, steady, needsWork, dayAvgs, perfectDays, totalDays, streak };
  }, [currentKid, todayStr]);

  const { crushing, steady, needsWork, dayAvgs, perfectDays, totalDays, streak } = analysis;
  const overallRate = totalDays ? Math.round((perfectDays / totalDays) * 100) : 0;

  const summaryMessage = () => {
    if (overallRate >= 80) return { text: `You're a SUPERSTAR, ${currentKid.name}! 🌟 Keep up the amazing work!`, color: 'text-green-700', bg: 'bg-green-50' };
    if (overallRate >= 50) return { text: `Nice work, ${currentKid.name}! 💪 You're doing well — keep pushing!`, color: 'text-blue-700', bg: 'bg-blue-50' };
    return { text: `You can do it, ${currentKid.name}! 🎯 A little more effort goes a long way!`, color: 'text-orange-700', bg: 'bg-orange-50' };
  };

  const msg = summaryMessage();

  return (
    <>
      <header className="page-head">
        <div><h1>My report</h1><p>How your goals went over the last 30 days</p></div>
      </header>

      <div className="space-y-4">
        {/* Summary banner */}
        <div className={`${msg.bg} rounded-2xl p-4 border-2 border-white shadow-sm`}>
          <p className={`text-lg font-bold ${msg.color}`}>{msg.text}</p>
          <div className="flex gap-4 mt-3">
            <div className="text-center">
              <p className={`text-3xl font-black ${msg.color}`}>{overallRate}%</p>
              <p className="text-xs text-gray-500">perfect day rate</p>
            </div>
            <div className="text-center">
              <p className={`text-3xl font-black ${msg.color}`}>{streak}</p>
              <p className="text-xs text-gray-500">day streak</p>
            </div>
            <div className="text-center">
              <p className={`text-3xl font-black ${msg.color}`}>{perfectDays}</p>
              <p className="text-xs text-gray-500">perfect days</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <InsightCard
            emoji="🚀"
            title="Crushing it!"
            items={crushing}
            bg="bg-green-50"
            textColor="text-green-800"
          />

          <InsightCard
            emoji="📈"
            title="Getting there..."
            items={steady}
            bg="bg-blue-50"
            textColor="text-blue-800"
          />

          <InsightCard
            emoji="🎯"
            title="Focus on these"
            items={needsWork}
            bg="bg-orange-50"
            textColor="text-orange-800"
          />

        </div>

        {/* Best days */}
        {dayAvgs.length > 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm">
            <h3 className="font-bold text-gray-700 mb-3">Best days of the week</h3>
            <div className="space-y-2">
              {dayAvgs.slice(0, 4).map(({ day, avg }, i) => (
                <div key={day} className="flex items-center gap-3">
                  <span className="text-lg">{['🥇', '🥈', '🥉', '4️⃣'][i]}</span>
                  <span className="w-10 font-semibold text-gray-700 text-sm">{day}</span>
                  <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${avg * 100}%`, backgroundColor: theme.primaryHex }}
                    />
                  </div>
                  <span className="text-sm font-bold text-gray-600 w-10 text-right">{Math.round(avg * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tip */}
        <div className={`${theme.bgMed} rounded-2xl p-4`}>
          <p className="text-sm font-semibold text-center text-gray-600">
            💬 Tip: {needsWork.length > 0
              ? `Try setting a reminder for "${needsWork[0].title}" — you can do it!`
              : crushing.length > 0
              ? `You're amazing at "${crushing[0].title}" — you're a true champion!`
              : 'Keep checking your goals every day — small steps lead to big wins!'}
          </p>
        </div>
      </div>
    </>
  );
}
