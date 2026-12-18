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
export const isGoalCompleted = (goalId, date) => {
  return (get(KEYS.GOAL_LOGS) || []).some((l) => l.goalId === goalId && l.date === date);
};

// Get completion data for a specific day
export const getDayCompletion = (kidId, date) => {
  const goals = getGoals(kidId).filter((g) => g.active);
  if (goals.length === 0) return { total: 0, completed: 0, rate: 0 };
  const logs = getGoalLogs(kidId, date, date);
  const completed = logs.filter((l) => goals.some((g) => g.id === l.goalId)).length;
  return { total: goals.length, completed, rate: completed / goals.length };
};

// Rewards
export const getRewards = (kidId) =>
  (get(KEYS.REWARDS) || []).filter((r) => r.kidId === kidId);
export const addReward = (reward) => {
  const rewards = get(KEYS.REWARDS) || [];
  const r = { ...reward, id: generateId(), earnedAt: new Date().toISOString() };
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
