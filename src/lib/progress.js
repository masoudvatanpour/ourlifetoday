import { getGoals, getGoalLogs } from './storage.js';
import { getLastNDates } from './dateUtils.js';

// Reports use the current active goals across the whole window. Read the
// snapshot once, even for the 365-day heatmap.
export function getProgress(kidId, end, length = 30) {
  const dates = getLastNDates(length, end);
  const goals = getGoals(kidId).filter(goal => goal.active);
  const logs = getGoalLogs(kidId, dates[0], end);
  return summarizeProgress(dates, goals, logs);
}

export function summarizeProgress(dates, goals, logs) {
  const applies = (goal, date) => goal.oneOffDate ? goal.oneOffDate === date
    : !Array.isArray(goal.daysOfWeek) || goal.daysOfWeek.includes(new Date(date + 'T12:00:00').getDay());
  const byDay = new Map(dates.map(date => [date, new Set()]));
  const skippedByDay = new Map(dates.map(date => [date, new Set()]));
  const counts = new Map(goals.map(goal => [goal.id, 0]));
  const goalById = new Map(goals.map(goal => [goal.id, goal]));
  for (const { goalId, date, status } of logs) {
    const day = byDay.get(date);
    const goal = goalById.get(goalId);
    if (!day || !goal || !applies(goal, date)) continue;
    if (status === 'skipped') { skippedByDay.get(date).add(goalId); continue; }
    // Claimed is not done; only approved (or legacy status-less) counts.
    if (status && status !== 'approved') continue;
    if (day.has(goalId)) continue;
    day.add(goalId);
    counts.set(goalId, counts.get(goalId) + 1);
  }

  const days = dates.map(date => {
    const completed = byDay.get(date).size;
    const total = goals.filter(goal => applies(goal, date) && !skippedByDay.get(date).has(goal.id)).length;
    return { date, completed, total, rate: total ? completed / total : null };
  });
  const totalDays = days.filter(day => day.total > 0).length;
  let perfectDays = 0, streak = 0, bestStreak = 0;
  for (const day of days) {
    if (day.rate === 1) {
      perfectDays++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
    } else if (day.date !== dates.at(-1)) {
      // Today is still in progress. Yesterday's streak remains visible.
      streak = 0;
    }
  }
  const goalStats = goals.map(goal => ({
    ...goal, rate: totalDays ? counts.get(goal.id) / totalDays : 0,
  }));
  return {
    days, goalStats, totalDays, perfectDays, streak, bestStreak,
    rate: totalDays ? perfectDays / totalDays : 0,
  };
}
