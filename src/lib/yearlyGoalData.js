import { readPages } from './readPages.js';
import { yearLogBounds } from './yearlyGoals.js';

export const goalFields = 'id,title,icon,area,year,cadence,period_target,archived_at,completed_at,created_at,updated_at';
const hiddenKey = 'olt:yearly-goals:scorecard-hidden:v1';

export function localHidden() {
  try { return new Set(JSON.parse(localStorage.getItem(hiddenKey) || '[]')); }
  catch { return new Set(); }
}

export function saveLocalHidden(ids) {
  try { localStorage.setItem(hiddenKey, JSON.stringify([...ids])); }
  catch { /* The current session still honors the choice. */ }
}

async function readGoals(db, year, signal) {
  const fetchGoals = fields => readPages(() => db.from('yearly_goals').select(fields)
    .eq('year', year).order('area').order('title'), signal);
  try {
    const goals = await fetchGoals(goalFields + ',scorecard_hidden');
    if (goals.some(g => typeof g.scorecard_hidden !== 'boolean')) throw Error('Missing visibility');
    return { goals, localOnly: false };
  } catch (error) {
    // Never treat an unavailable or denied visibility read as permission to share.
    if (!['42703', 'PGRST204'].includes(error.code)) throw error;
    return { goals: await fetchGoals(goalFields), localOnly: true };
  }
}

export async function readGoalYear(db, year, signal) {
  const { start, end } = yearLogBounds(year);
  const [{ goals, localOnly }, logs, years] = await Promise.all([
    readGoals(db, year, signal),
    readPages(() => db.from('yearly_goal_logs').select('id,goal_id,logged_on,note,created_at')
      .gte('logged_on', start).lte('logged_on', end)
      .order('logged_on', { ascending: false }).order('created_at', { ascending: false }), signal),
    readPages(() => db.from('yearly_goals').select('year'), signal),
  ]);
  const hidden = localHidden();
  for (const goal of goals) if (goal.scorecard_hidden) hidden.add(goal.id);
  return { goals, logs, hidden, localOnly, years: [...new Set(years.map(row => row.year))] };
}
