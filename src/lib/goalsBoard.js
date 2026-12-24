// Family Goals board logic: weekday defaults, claim/approve, cartoon unlock.
// Pure helpers so the rules are testable without Supabase or React.

export const DEFAULT_GOALS = [
  { title: 'Homework', icon: '🎒✨', category: 'learning' },
  { title: 'Math', icon: '🧮💡', category: 'learning' },
  { title: 'Reading', icon: '🦉📖', category: 'learning' },
  { title: 'Piano', icon: '🎹🎶', category: 'learning' },
];

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const dayOfWeek = (dateStr) => new Date(dateStr + 'T12:00:00').getDay();

// A goal applies on a date when active and either it is a one-off for that
// exact date, or its weekday defaults include that day. Legacy goals with
// no daysOfWeek apply every day (back-compat before the migration).
export function goalAppliesOn(goal, dateStr) {
  if (!goal.active) return false;
  if (goal.oneOffDate) return goal.oneOffDate === dateStr;
  if (!Array.isArray(goal.daysOfWeek)) return true;
  return goal.daysOfWeek.includes(dayOfWeek(dateStr));
}

// Log status for a goal on a date: 'claimed' | 'approved' | 'skipped' | null.
// Legacy logs without a status count as approved.
export function logStatus(logs, goalId, dateStr) {
  const log = logs.find((l) => l.goalId === goalId && l.date === dateStr);
  if (!log) return null;
  return log.status || 'approved';
}

// Full state of one kid's board for a date.
export function dayState(goals, logs, dateStr) {
  const items = goals
    .filter((g) => goalAppliesOn(g, dateStr))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((goal) => ({ goal, status: logStatus(logs, goal.id, dateStr) }));
  const visible = items.filter((i) => i.status !== 'skipped');
  const approved = visible.filter((i) => i.status === 'approved').length;
  const claimed = visible.filter((i) => i.status === 'claimed').length;
  const total = visible.length;
  return {
    items,
    total,
    approved,
    claimed,
    remaining: total - approved,
    // Cartoon unlock is per kid: every goal due today approved.
    unlocked: total > 0 && approved === total,
  };
}

// Default goals missing for a kid (by title, case-insensitive), so seeding
// never duplicates a goal the parent already created or renamed away from.
export function missingDefaults(kidGoals) {
  const titles = new Set(kidGoals.map((g) => g.title.trim().toLowerCase()));
  return DEFAULT_GOALS.filter((d) => !titles.has(d.title.toLowerCase()));
}

export function daysLabel(goal) {
  if (goal.oneOffDate) return 'One-off';
  if (!Array.isArray(goal.daysOfWeek) || goal.daysOfWeek.length === 7) return 'Every day';
  if (!goal.daysOfWeek.length) return 'No days';
  return [...goal.daysOfWeek].sort((a, b) => a - b).map((d) => DAY_LABELS[d]).join(' ');
}
