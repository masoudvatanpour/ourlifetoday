const KEYS = {
  KIDS: 'olt_kids',
  GOALS: 'olt_goals',
  GOAL_LOGS: 'olt_goal_logs',
  REWARDS: 'olt_rewards',
  SCHOOL_ITEMS: 'olt_school_items',
};

// Keep family snapshots in memory. Never persist profiles across Google sessions.
let snapshot = {};
export function replaceSnapshot(next = {}) { snapshot = next; }
const get = key => snapshot[key];
const set = (key, value) => { snapshot[key] = value; };

export const generateId = () => `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// Daily stars and weekly trophies use the same stable IDs as the server upsert.
export const stableRewardId = (reward) => {
  if (reward?.id) return reward.id;
  const uniquePeriod = reward?.type === 'star' ? reward.forDate
    : reward?.type === 'trophy' ? reward.forWeek : null;
  return uniquePeriod ? `reward:${reward.kidId}:${reward.type}:${uniquePeriod}` : generateId();
};

// Kids
export const getKids = () => get(KEYS.KIDS) || [];
export const saveKid = (kid) => {
  const kids = getKids();
  const idx = kids.findIndex((k) => k.id === kid.id);
  if (idx >= 0) kids[idx] = kid;
  else kids.push(kid);
  set(KEYS.KIDS, kids);
  return kid;
};
export const deleteKid = (kidId) => {
  set(KEYS.KIDS, getKids().filter((k) => k.id !== kidId));
  set(KEYS.GOALS, (get(KEYS.GOALS) || []).filter((g) => g.kidId !== kidId));
  set(KEYS.GOAL_LOGS, (get(KEYS.GOAL_LOGS) || []).filter((l) => l.kidId !== kidId));
  set(KEYS.REWARDS, (get(KEYS.REWARDS) || []).filter((r) => r.kidId !== kidId));
  set(KEYS.SCHOOL_ITEMS, getSchoolItems().filter((i) => i.kidId !== kidId));
};

// Goals
export const getGoals = (kidId = null) => {
  const goals = get(KEYS.GOALS) || [];
  return kidId ? goals.filter((g) => g.kidId === kidId) : goals;
};
export const saveGoal = (goal) => {
  const goals = get(KEYS.GOALS) || [];
  const idx = goals.findIndex((g) => g.id === goal.id);
  if (idx >= 0) goals[idx] = goal;
  else goals.push(goal);
  set(KEYS.GOALS, goals);
  return goal;
};
export const deleteGoal = (goalId) => {
  set(KEYS.GOALS, (get(KEYS.GOALS) || []).filter((g) => g.id !== goalId));
  set(KEYS.GOAL_LOGS, (get(KEYS.GOAL_LOGS) || []).filter((l) => l.goalId !== goalId));
};

// Goal Logs
export const getGoalLogs = (kidId = null, startDate = null, endDate = null) => {
  const logs = get(KEYS.GOAL_LOGS) || [];
  return logs.filter((l) => {
    if (kidId && l.kidId !== kidId) return false;
    if (startDate && l.date < startDate) return false;
    if (endDate && l.date > endDate) return false;
    return true;
  });
};
export const toggleGoalLog = (goalId, kidId, date) => {
  const logs = get(KEYS.GOAL_LOGS) || [];
  const idx = logs.findIndex((l) => l.goalId === goalId && l.date === date);
  if (idx >= 0) {
    logs.splice(idx, 1);
  } else {
    logs.push({ id: generateId(), goalId, kidId, date, completed: true, completedAt: new Date().toISOString() });
  }
  set(KEYS.GOAL_LOGS, logs);
  return logs;
};
export const getGoalLogStatus = (goalId, date) => {
  const log = (get(KEYS.GOAL_LOGS) || []).find((l) => l.goalId === goalId && l.date === date);
  return log ? (log.status || 'approved') : null;
};
export const isGoalCompleted = (goalId, date) => getGoalLogStatus(goalId, date) === 'approved';

// Set (or clear, with status=null) a goal log's claim/approve/skip status.
export const setGoalLogStatus = (goalId, kidId, date, status) => {
  const logs = (get(KEYS.GOAL_LOGS) || []).filter((l) => !(l.goalId === goalId && l.date === date));
  if (status) logs.push({ id: generateId(), goalId, kidId, date, status, completed: status === 'approved', completedAt: new Date().toISOString() });
  set(KEYS.GOAL_LOGS, logs);
  return logs;
};

// Get completion data for a specific day
export const getDayCompletion = (kidId, date) => {
  // Inline applicability (kept dependency-free): active, one-off date match,
  // or weekday defaults include the day; legacy goals apply every day.
  const dow = new Date(date + 'T12:00:00').getDay();
  const goals = getGoals(kidId).filter((g) => g.active
    && (g.oneOffDate ? g.oneOffDate === date
      : !Array.isArray(g.daysOfWeek) || g.daysOfWeek.includes(dow)));
  const logs = getGoalLogs(kidId, date, date);
  const statusOf = (id) => { const l = logs.find((x) => x.goalId === id); return l ? (l.status || 'approved') : null; };
  const due = goals.filter((g) => statusOf(g.id) !== 'skipped');
  const completed = due.filter((g) => statusOf(g.id) === 'approved').length;
  const claimed = due.filter((g) => statusOf(g.id) === 'claimed').length;
  if (due.length === 0) return { total: 0, completed: 0, claimed: 0, rate: 0 };
  return { total: due.length, completed, claimed, rate: completed / due.length };
};

// Rewards
export const getRewards = (kidId) =>
  (get(KEYS.REWARDS) || []).filter((r) => r.kidId === kidId);
export const addReward = (reward) => {
  const rewards = get(KEYS.REWARDS) || [];
  const id = stableRewardId(reward);
  const existing = rewards.find((row) => row.id === id);
  if (existing) return existing;
  const r = { ...reward, id, earnedAt: reward.earnedAt || new Date().toISOString() };
  rewards.push(r);
  set(KEYS.REWARDS, rewards);
  return r;
};
export const hasDailyStarForDate = (kidId, date) =>
  (get(KEYS.REWARDS) || []).some(
    (r) => r.kidId === kidId && r.type === 'star' && r.forDate === date
  );

// School Week items
export const getSchoolItems = () => get(KEYS.SCHOOL_ITEMS) || [];
export const saveSchoolItem = (item) => {
  const items = getSchoolItems();
  const idx = items.findIndex((i) => i.id === item.id);
  if (idx >= 0) items[idx] = item;
  else items.push(item);
  set(KEYS.SCHOOL_ITEMS, items);
  return item;
};
export const deleteSchoolItem = (itemId) => {
  set(KEYS.SCHOOL_ITEMS, getSchoolItems().filter((i) => i.id !== itemId));
};
