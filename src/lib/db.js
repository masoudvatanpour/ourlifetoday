// Supabase is authoritative. The tracker reads a local snapshot and updates it after confirmed writes.
import { supabase } from './supabase';
import { addDays, today } from './dateUtils';
import {
  saveKid as lsSaveKid, deleteKid as lsDeleteKid,
  saveGoal as lsSaveGoal, deleteGoal as lsDeleteGoal,
  toggleGoalLog as lsToggleGoalLog, getGoalLogs as lsGetGoalLogs,
  setGoalLogStatus as lsSetGoalLogStatus,
  addReward as lsAddReward,
  replaceSnapshot,
  saveSchoolItem as lsSaveSchoolItem, deleteSchoolItem as lsDeleteSchoolItem,
  generateId,
} from './storage';

let familyId = null;
// Purge pre-upgrade copies, including the old plaintext PIN fields.
// Unsynced school entries predate account scoping and must never auto-upload.
for (const key of ['olt_kids','olt_goals','olt_goal_logs','olt_rewards','olt_game_unlocks','olt_settings']) {
  try { localStorage.removeItem(key); } catch { /* Browser storage is optional. */ }
}

const sb = () => supabase; // null-safe accessor

// --- On login: pull all family data from Supabase into memory ---
const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export const loadFamilyData = async (userId, signal) => {
  if (!sb()) throw new Error('Supabase is not configured');
  const client = sb();
  const query = (builder) => signal ? builder.abortSignal(signal) : builder;

  let family = unwrap(await query(client.from('families').select('id')
    .eq('user_id', userId).maybeSingle()));
  if (!family) {
    const result = await query(client.from('families').insert({ user_id: userId })
      .select('id').single());
    // Two devices can create the same family at once. Only retry a duplicate.
    family = result.error?.code === '23505'
      ? unwrap(await query(client.from('families').select('id')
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
  const kids = await paginate(() => client.from('kids').select('id,name,age,color,avatar,weekly_target').eq('family_id', family.id));
  const kidIds = kids.map((kid) => kid.id);
  const [goals, logs, rewards] = kidIds.length ? await Promise.all([
    paginate(() => client.from('goals').select('*').in('kid_id', kidIds)),
    paginate(() => client.from('goal_logs').select('*').in('kid_id', kidIds)
      .gte('date', addDays(today(), -400))),
    paginate(() => client.from('rewards').select('*').in('kid_id', kidIds)),
  ]) : [[], [], []];

  const schoolItems = await paginate(() => client.from('school_items').select('*').eq('family_id', family.id));

  // Never replace cached family data with a partially loaded snapshot or
  // let a request from a previous session write into the new session.
  if (signal?.aborted) return;
  const snapshot = {
    olt_kids: kids.map((k) => ({
      id: k.id, name: k.name, avatar: k.avatar,
      color: k.color, weeklyTarget: k.weekly_target, age: k.age,
    })),
    olt_goals: goals.map((g) => ({
      id: g.id, kidId: g.kid_id, title: g.title, icon: g.icon,
      category: g.category, active: g.active, order: g.order,
      daysOfWeek: Array.isArray(g.days_of_week) ? g.days_of_week : null,
      oneOffDate: g.one_off_date || null,
    })),
    olt_goal_logs: logs.map((l) => ({
      id: l.id, goalId: l.goal_id, kidId: l.kid_id,
      date: l.date, status: l.status || 'approved',
      completed: (l.status || 'approved') === 'approved', completedAt: l.completed_at,
    })),
    olt_rewards: rewards.map((r) => ({
      id: r.id, kidId: r.kid_id, type: r.type, icon: r.icon,
      name: r.name, forDate: r.for_date, forWeek: r.for_week,
      reason: r.reason, earnedAt: r.earned_at,
    })),
  };
  snapshot.olt_school_items = schoolItems.map((i) => ({
      id: i.id, kidId: i.kid_id, date: i.date, kind: i.kind, title: i.title,
      detail: i.detail || '', repeatsWeekly: i.repeats_weekly, done: i.done,
  }));
  replaceSnapshot(snapshot);
  familyId = family.id;
};

export const clearLocalData = () => {
  replaceSnapshot();
  familyId = null;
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
    id: kid.id, family_id: family, name: kid.name,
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
  const row = {
    id: goal.id, kid_id: goal.kidId, title: goal.title, icon: goal.icon,
    category: goal.category, active: goal.active, order: goal.order,
    days_of_week: Array.isArray(goal.daysOfWeek) ? goal.daysOfWeek : null,
    one_off_date: goal.oneOffDate || null,
  };
  try {
    await confirmed(sb().from('goals').upsert(row), family);
  } catch (error) {
    // Pre-migration database: retry without the new columns so existing
    // goal editing keeps working until the migration runs.
    if (!/days_of_week|one_off_date|column|schema cache/i.test(error?.message || '')) throw error;
    const { days_of_week, one_off_date, ...legacy } = row;
    await confirmed(sb().from('goals').upsert(legacy), family);
  }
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

// Claim / approve / skip a goal for a date; status=null clears the log.
export const setGoalLogStatus = async (goalId, kidId, date, status) => {
  const client = sb();
  const currentFamily = familyId;
  if (!client || !currentFamily) throw new Error('Sign in before changing a goal.');
  if (!status) {
    unwrap(await client.from('goal_logs').delete().eq('goal_id', goalId).eq('date', date));
  } else {
    const row = { id: generateId(), goal_id: goalId, kid_id: kidId, date, status };
    const { error } = await client.from('goal_logs')
      .upsert(row, { onConflict: 'goal_id,date' });
    if (error) {
      // Pre-migration database has no status column: fall back to a plain
      // log row (counts as approved) so check-off still works.
      if (!/status|column|schema cache/i.test(error.message || '')) throw error;
      const { status: _status, ...legacy } = row;
      unwrap(await client.from('goal_logs')
        .upsert(legacy, { onConflict: 'goal_id,date', ignoreDuplicates: true }));
    }
  }
  if (familyId !== currentFamily) throw new Error('The family session changed.');
  return lsSetGoalLogStatus(goalId, kidId, date, status);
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

const schoolItemRow = (item, family) => ({
  id: item.id, family_id: family, kid_id: item.kidId || null,
  date: item.date, kind: item.kind, title: item.title,
  detail: item.detail || null, repeats_weekly: !!item.repeatsWeekly,
  done: !!item.done,
});

export const saveSchoolItem = async item => {
  const family = requireFamily();
  await confirmed(sb().from('school_items').upsert(schoolItemRow(item, family)), family);
  return lsSaveSchoolItem(item);
};

export const deleteSchoolItem = async id => {
  const family = requireFamily();
  await confirmed(sb().from('school_items').delete().eq('id', id), family);
  lsDeleteSchoolItem(id);
};
