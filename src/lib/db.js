// Write-through layer: writes go to localStorage immediately + Supabase in background.
// All reads still use storage.js directly (fast, synchronous).
import { supabase } from './supabase';
import {
  saveKid as lsSaveKid, deleteKid as lsDeleteKid,
  saveGoal as lsSaveGoal, deleteGoal as lsDeleteGoal,
  toggleGoalLog as lsToggleGoalLog, getGoalLogs as lsGetGoalLogs,
  addReward as lsAddReward,
  addGameUnlock as lsAddGameUnlock, markGameUnlockUsed as lsMarkGameUnlockUsed,
  saveSettings as lsSaveSettings, generateId,
} from './storage';

let familyId = null;
export const setFamilyId = (id) => { familyId = id; };
export const getFamilyId = () => familyId;

const sb = () => supabase; // null-safe accessor

// --- On login: pull all family data from Supabase into localStorage ---
const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export const loadFamilyData = async (userId, signal) => {
  if (!sb()) throw new Error('Supabase is not configured');
  const client = sb();
  const query = (builder) => signal ? builder.abortSignal(signal) : builder;

  let family = unwrap(await query(client.from('families').select('id, parent_pin')
    .eq('user_id', userId).maybeSingle()));
  if (!family) {
    const result = await query(client.from('families').insert({ user_id: userId })
      .select('id, parent_pin').single());
    // Two devices can create the same family at once. Only retry a duplicate.
    family = result.error?.code === '23505'
      ? unwrap(await query(client.from('families').select('id, parent_pin')
        .eq('user_id', userId).single()))
      : unwrap(result);
  }

  const kids = unwrap(await query(client.from('kids').select('*').eq('family_id', family.id)));
  const kidIds = kids.map((kid) => kid.id);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 400);
  const [goals, logs, rewards, unlocks] = kidIds.length ? (await Promise.all([
    query(client.from('goals').select('*').in('kid_id', kidIds)),
    query(client.from('goal_logs').select('*').in('kid_id', kidIds)
      .gte('date', cutoff.toISOString().split('T')[0])),
    query(client.from('rewards').select('*').in('kid_id', kidIds)),
    query(client.from('game_unlocks').select('*').in('kid_id', kidIds)),
  ])).map(unwrap) : [[], [], [], []];

  // Never replace cached family data with a partially loaded snapshot or
  // let a request from a previous session write into the new session.
  if (signal?.aborted) return;
  const snapshot = {
    olt_kids: kids.map((k) => ({
      id: k.id, name: k.name, pin: k.pin, avatar: k.avatar,
      color: k.color, weeklyTarget: k.weekly_target, age: k.age,
    })),
    olt_goals: goals.map((g) => ({
      id: g.id, kidId: g.kid_id, title: g.title, icon: g.icon,
      category: g.category, active: g.active, order: g.order,
    })),
    olt_goal_logs: logs.map((l) => ({
      id: l.id, goalId: l.goal_id, kidId: l.kid_id,
      date: l.date, completed: true, completedAt: l.completed_at,
    })),
    olt_rewards: rewards.map((r) => ({
      id: r.id, kidId: r.kid_id, type: r.type, icon: r.icon,
      name: r.name, forDate: r.for_date, forWeek: r.for_week,
      reason: r.reason, earnedAt: r.earned_at,
    })),
    olt_game_unlocks: unlocks.map((u) => ({
      id: u.id, kidId: u.kid_id, weekOf: u.week_of, used: u.used, createdAt: u.created_at,
    })),
  };
  Object.entries(snapshot).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)));
  lsSaveSettings({ parentPin: family.parent_pin || '0000', initialized: true });
  familyId = family.id;
};

export const clearLocalData = () => {
  ['olt_kids', 'olt_goals', 'olt_goal_logs', 'olt_rewards', 'olt_game_unlocks', 'olt_settings']
    .forEach((k) => localStorage.removeItem(k));
  familyId = null;
};

// --- Write-through functions (same API as storage.js) ---

export const saveKid = (kid) => {
  lsSaveKid(kid);
  if (familyId && sb()) {
    sb().from('kids').upsert({
      id: kid.id, family_id: familyId, name: kid.name, pin: kid.pin,
      avatar: kid.avatar, color: kid.color, weekly_target: kid.weeklyTarget, age: kid.age,
    }).then();
  }
  return kid;
};

export const deleteKid = (kidId) => {
  lsDeleteKid(kidId);
  if (sb()) sb().from('kids').delete().eq('id', kidId).then();
};

export const saveGoal = (goal) => {
  lsSaveGoal(goal);
  if (sb()) {
    sb().from('goals').upsert({
      id: goal.id, kid_id: goal.kidId, title: goal.title, icon: goal.icon,
      category: goal.category, active: goal.active, order: goal.order,
    }).then();
  }
  return goal;
};

export const deleteGoal = (goalId) => {
  lsDeleteGoal(goalId);
  if (sb()) sb().from('goals').delete().eq('id', goalId).then();
};

export const toggleGoalLog = (goalId, kidId, date) => {
  const wasCompleted = lsGetGoalLogs(kidId, date, date).some((l) => l.goalId === goalId);
  const logs = lsToggleGoalLog(goalId, kidId, date);
  if (sb()) {
    if (wasCompleted) {
      sb().from('goal_logs').delete().eq('goal_id', goalId).eq('date', date).then();
    } else {
      sb().from('goal_logs').upsert({ id: generateId(), goal_id: goalId, kid_id: kidId, date }).then();
    }
  }
  return logs;
};

export const addReward = (reward) => {
  const saved = lsAddReward(reward);
  if (sb()) {
    sb().from('rewards').insert({
      id: saved.id, kid_id: saved.kidId, type: saved.type, icon: saved.icon,
      name: saved.name, for_date: saved.forDate || null, for_week: saved.forWeek || null,
      reason: saved.reason,
    }).then();
  }
  return saved;
};

export const addGameUnlock = (kidId, weekOf) => {
  const unlock = lsAddGameUnlock(kidId, weekOf);
  if (unlock && sb()) {
    sb().from('game_unlocks').upsert({
      id: unlock.id, kid_id: unlock.kidId, week_of: unlock.weekOf, used: false,
    }).then();
  }
  return unlock;
};

export const markGameUnlockUsed = (unlockId) => {
  lsMarkGameUnlockUsed(unlockId);
  if (sb()) sb().from('game_unlocks').update({ used: true }).eq('id', unlockId).then();
};

export const saveSettings = (settings) => {
  lsSaveSettings(settings);
  if (settings.parentPin && familyId && sb()) {
    sb().from('families').update({ parent_pin: settings.parentPin }).eq('id', familyId).then();
  }
};
