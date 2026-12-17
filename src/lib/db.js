// Supabase is authoritative. The tracker reads a local snapshot and updates it after confirmed writes.
import { supabase } from './supabase';
import { addDays, today } from './dateUtils';
import {
  saveKid as lsSaveKid, deleteKid as lsDeleteKid,
  saveGoal as lsSaveGoal, deleteGoal as lsDeleteGoal,
  toggleGoalLog as lsToggleGoalLog, getGoalLogs as lsGetGoalLogs,
  addReward as lsAddReward,
  getSchoolItems as lsGetSchoolItems,
  saveSchoolItem as lsSaveSchoolItem, deleteSchoolItem as lsDeleteSchoolItem,
  saveSettings as lsSaveSettings, generateId,
} from './storage';

let familyId = null;
// The school_items table is added by a one-time SQL setup. Until it exists
// the board keeps working from the local cache instead of breaking sign-in.
let schoolSyncReady = false;
export const isSchoolSyncReady = () => schoolSyncReady;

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

  // Fetch in stable batches instead of silently accepting PostgREST's row cap.
  const paginate = async (builder) => {
    const rows = [];
    const size = 200;
    for (let from = 0; ; from += size) {
      const batch = unwrap(await query(builder().order('id').range(from, from + size - 1)));
      rows.push(...batch);
      if (batch.length < size) return rows;
    }
  };
  const kids = await paginate(() => client.from('kids').select('*').eq('family_id', family.id));
  const kidIds = kids.map((kid) => kid.id);
  const [goals, logs, rewards] = kidIds.length ? await Promise.all([
    paginate(() => client.from('goals').select('*').in('kid_id', kidIds)),
    paginate(() => client.from('goal_logs').select('*').in('kid_id', kidIds)
      .gte('date', addDays(today(), -400))),
    paginate(() => client.from('rewards').select('*').in('kid_id', kidIds)),
  ]) : [[], [], []];

  // School Week items sync when the table exists; before the one-time SQL
  // setup, keep whatever is cached locally rather than failing sign-in.
  let schoolItems = null;
  try {
    schoolItems = await paginate(() => client.from('school_items').select('*')
      .eq('family_id', family.id));
    schoolSyncReady = true;
  } catch {
    schoolSyncReady = false;
  }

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
  };
  Object.entries(snapshot).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)));
  if (schoolItems) {
    const remote = schoolItems.map((i) => ({
      id: i.id, kidId: i.kid_id, date: i.date, kind: i.kind, title: i.title,
      detail: i.detail || '', repeatsWeekly: i.repeats_weekly, done: i.done,
    }));
    // Upload anything created locally before sync was set up.
    const remoteIds = new Set(remote.map((i) => i.id));
    const localOnly = lsGetSchoolItems().filter((i) => !remoteIds.has(i.id));
    for (const item of localOnly) {
      try {
        unwrap(await client.from('school_items').upsert(schoolItemRow(item, family.id)));
        remote.push(item);
      } catch { /* stays local; retried next sign-in */ }
    }
    localStorage.setItem('olt_school_items', JSON.stringify(remote));
  }
  lsSaveSettings({ parentPin: family.parent_pin || '0000', initialized: true });
  familyId = family.id;
};

export const clearLocalData = () => {
  ['olt_kids', 'olt_goals', 'olt_goal_logs', 'olt_rewards', 'olt_game_unlocks', 'olt_school_items', 'olt_settings']
    .forEach((k) => localStorage.removeItem(k));
  familyId = null;
  schoolSyncReady = false;
};

// --- Write-through functions (same API as storage.js) ---

// Parent edits only reach the cache after Supabase confirms the affected row.
const requireFamily = () => {
  if (!familyId || !sb()) throw new Error('Family session is not ready');
  return familyId;
};

const confirmed = async (builder, family) => {
  unwrap(await builder.select('id').single());
  if (familyId !== family) throw new Error('Family session changed');
};

export const saveKid = async (kid) => {
  const family = requireFamily();
  await confirmed(sb().from('kids').upsert({
    id: kid.id, family_id: family, name: kid.name, pin: kid.pin,
    avatar: kid.avatar, color: kid.color, weekly_target: kid.weeklyTarget, age: kid.age,
  }), family);
  return lsSaveKid(kid);
};

export const deleteKid = async (kidId) => {
  const family = requireFamily();
  await confirmed(sb().from('kids').delete().eq('id', kidId).eq('family_id', family), family);
  lsDeleteKid(kidId);
};

export const saveGoal = async (goal) => {
  const family = requireFamily();
  await confirmed(sb().from('goals').upsert({
    id: goal.id, kid_id: goal.kidId, title: goal.title, icon: goal.icon,
    category: goal.category, active: goal.active, order: goal.order,
  }), family);
  return lsSaveGoal(goal);
};

export const deleteGoal = async (goalId) => {
  const family = requireFamily();
  await confirmed(sb().from('goals').delete().eq('id', goalId), family);
  lsDeleteGoal(goalId);
};

export const toggleGoalLog = async (goalId, kidId, date) => {
  const client = sb();
  const currentFamily = familyId;
  if (!client || !currentFamily) throw new Error('Sign in before changing a goal.');
  const wasCompleted = lsGetGoalLogs(kidId, date, date).some((l) => l.goalId === goalId);
  if (wasCompleted) {
    unwrap(await client.from('goal_logs').delete().eq('goal_id', goalId).eq('date', date));
  } else {
    // Another device may already have checked this item. Keep the original row.
    unwrap(await client.from('goal_logs').upsert(
      { id: generateId(), goal_id: goalId, kid_id: kidId, date },
      { onConflict: 'goal_id,date', ignoreDuplicates: true },
    ));
  }
  if (familyId !== currentFamily) throw new Error('The family session changed.');
  return lsToggleGoalLog(goalId, kidId, date);
};

export const addReward = async (reward) => {
  const client = sb();
  const currentFamily = familyId;
  if (!client || !currentFamily) throw new Error('Sign in before earning a reward.');
  const uniquePeriod = reward.type === 'star' ? reward.forDate
    : reward.type === 'trophy' ? reward.forWeek : null;
  const row = {
    id: uniquePeriod ? `reward:${reward.kidId}:${reward.type}:${uniquePeriod}` : generateId(),
    kid_id: reward.kidId, type: reward.type, icon: reward.icon,
    name: reward.name, for_date: reward.forDate || null, for_week: reward.forWeek || null,
    reason: reward.reason,
  };
  if (uniquePeriod) unwrap(await client.from('rewards').upsert(row, { onConflict: 'id', ignoreDuplicates: true }));
  else unwrap(await client.from('rewards').insert(row));
  if (familyId !== currentFamily) throw new Error('The family session changed.');
  return lsAddReward(reward);
};

export const saveSettings = async (settings) => {
  const family = requireFamily();
  if (!/^\d{4}$/.test(settings.parentPin)) throw new Error('Invalid PIN');
  await confirmed(sb().from('families').update({ parent_pin: settings.parentPin }).eq('id', family), family);
  lsSaveSettings(settings);
};

// --- School Week board ---
// Writes go to Supabase when the table exists; before the one-time setup
// (or if a write fails) the item still saves to the local cache and is
// uploaded on a later sign-in, so the board never loses an entry.
const schoolItemRow = (item, family) => ({
  id: item.id, family_id: family, kid_id: item.kidId || null,
  date: item.date, kind: item.kind, title: item.title,
  detail: item.detail || null, repeats_weekly: !!item.repeatsWeekly,
  done: !!item.done,
});

export const saveSchoolItem = async (item) => {
  const saved = lsSaveSchoolItem(item);
  if (schoolSyncReady && familyId && sb()) {
    try {
      unwrap(await sb().from('school_items').upsert(schoolItemRow(item, familyId)));
    } catch {
      schoolSyncReady = false;
    }
  }
  return saved;
};

export const deleteSchoolItem = async (itemId) => {
  lsDeleteSchoolItem(itemId);
  if (schoolSyncReady && familyId && sb()) {
    try {
      unwrap(await sb().from('school_items').delete()
        .eq('id', itemId).eq('family_id', familyId));
    } catch {
      schoolSyncReady = false;
    }
  }
};
