import { addDays, getLastNDates, today } from '../../lib/dateUtils.js';
import { goalScorecard } from '../../lib/yearlyGoals.js';
import { summarizeProgress } from '../../lib/progress.js';
import { displayCounters } from '../../lib/counters.js';
import { sortLibrary, needsAttention } from '../../lib/libraryTracker.js';
import { dailyScores } from '../../lib/dailyScores.js';
import { gymFeedStatus, isWorkoutFeed } from '../../lib/workoutFreshness.js';
import { plannerCard, readPlan, storageKey, timeline, timeOf } from '../../lib/familyPlanner.js';
import { mealCard, mealKey, readMeals, slots } from '../../lib/meals.js';

async function result(query, signal) {
  const { data, error } = await query.abortSignal(signal);
  if (error) throw error;
  return data;
}
async function pages(make, signal) {
  const rows = [];
  for (let start = 0; start < 20000; start += 500) {
    const part = await result(
      make()
        .order('id')
        .range(start, start + 499),
      signal,
    );
    rows.push(...part);
    if (part.length < 500) return rows;
  }
  throw Error('Too many rows');
}
export async function readCard(id, { db, day, uid, signal, city, catalog, studio }) {
  const read = (q) => result(q, signal);
  const from = (table, cols) => db.from(table).select(cols);
  const one = (q) => read(q.maybeSingle());
  switch (id) {
    case 'weather': {
      const response = await fetch('/api/forecast?city=' + encodeURIComponent(city), {
        signal,
        credentials: 'omit',
      });
      if (!response.ok) throw Error();
      const report = await response.json();
      if (!report.hours?.length) throw Error();
      return report;
    }
    case 'access': {
      const member = await one(from('studio_access', 'user_id').eq('user_id', uid));
      return member?.user_id === uid;
    }
    case 'training':
      return Boolean((await one(from('workout_settings', 'enabled')))?.enabled);
    case 'catalog': {
      const file = await catalog('catalog', signal);
      return { meals: !!file && !!mealCard(file), agenda: !!file && !!plannerCard(file) };
    }
    case 'reminders':
      return read(
        from('personal_reminders', 'slug,title,due_date')
          .eq('status', 'active')
          .order('due_date', { nullsFirst: false })
          .order('title')
          .limit(50),
      );
    case 'shopping':
      return read(
        from('studio_list', 'id,title')
          .eq('checked', false)
          .order('created_at', { ascending: false })
          .limit(50),
      );
    case 'library': {
      const items = await pages(() => from('library_tracker_items', 'id,title,status,deadline'), signal);
      return sortLibrary(items).sort(
        (a, b) => Number(needsAttention(b, day)) - Number(needsAttention(a, day)),
      );
    }
    case 'counters':
      return displayCounters(
        await read(
          from('daily_counters', 'id,day,person,label,total').eq('day', day).order('label').limit(50),
        ),
      );
    case 'family': {
      const kids = await read(from('kids', 'id,name').order('name'));
      if (!kids.length) return [];
      const ids = kids.map((k) => k.id),
        dates = getLastNDates(7, day);
      const [goals, logs] = await Promise.all([
        pages(
          () =>
            from('goals', 'id,kid_id,days_of_week,one_off_date').in('kid_id', ids).eq('active', true),
          signal,
        ),
        pages(
          () =>
            from('goal_logs', 'id,kid_id,goal_id,date,status')
              .in('kid_id', ids)
              .gte('date', dates[0])
              .lte('date', day),
          signal,
        ),
      ]);
      return kids.map((k) => ({
        ...k,
        days: summarizeProgress(
          dates,
          goals
            .filter((g) => g.kid_id === k.id)
            .map((g) => ({ id: g.id, daysOfWeek: g.days_of_week, oneOffDate: g.one_off_date })),
          logs.filter((l) => l.kid_id === k.id).map((l) => ({ ...l, goalId: l.goal_id })),
        ).days,
      }));
    }
    case 'goals': {
      const year = +day.slice(0, 4);
      const goals = await pages(
        () =>
          from('yearly_goals', 'id,title,area,year,cadence,period_target,completed_at,icon')
            .eq('year', year)
            .is('archived_at', null)
            .eq('scorecard_hidden', false),
        signal,
      );
      const logs = goals.length
        ? await pages(
            () =>
              from('yearly_goal_logs', 'id,goal_id,logged_on')
                .in(
                  'goal_id',
                  goals.map((g) => g.id),
                )
                .gte('logged_on', year + '-01-01')
                .lte('logged_on', day),
            signal,
          )
        : [];
      return goalScorecard(
        goals,
        new Set(),
        logs.reduce((groups, l) => {
          (groups[l.goal_id] ??= []).push(l);
          return groups;
        }, Object.create(null)),
        day,
        year,
      );
    }
    case 'workout': {
      const personal = await one(from('workout_days', 'title,plan').eq('day', day));
      if (!studio) return { personal };
      const [feed, booked, scores, logs] = await Promise.allSettled([
        one(from('workout_feed', 'payload')),
        read(
          from('workout_reservations', 'session_start,status')
            .eq('session_date', day)
            .in('status', ['booked', 'waitlisted', 'skipped'])
            .order('session_start'),
        ),
        read(from('workout_score_days', 'session_date,scores,checked_at').eq('session_date', day)),
        read(
          from('workout_result_logs', 'id,session_date,status,result_text')
            .eq('session_date', day)
            .eq('status', 'logged'),
        ),
      ]);
      const payload = feed.value?.payload;
      const live = isWorkoutFeed(payload);
      const status = gymFeedStatus({ source: live ? 'live' : 'unavailable', feed: payload });
      const plan = live
        ? [...payload.days, ...(payload.history || [])].find((d) => d.date === day)
        : null;
      return {
        personal,
        plan,
        bookings: booked.value || [],
        scores: dailyScores(scores.value || [], logs.value || []),
        warning:
          !personal && status.tone === 'warning'
            ? status.message
            : [booked, scores, logs].some((r) => r.status === 'rejected')
              ? 'Some class or result data is unavailable.'
              : '',
      };
    }
    default:
      throw Error('Unknown card');
  }
}

export function localPlan(id, uid, day, storage) {
  const raw = storage.getItem(id === 'agenda' ? storageKey(uid) : mealKey(uid));
  if (!raw) return [];
  if (id === 'agenda') {
    const plan = readPlan(JSON.parse(raw), day);
    return [day, addDays(day, 1)].flatMap((date) =>
      timeline(plan, date).map((item) => ({ title: item.title, date, time: timeOf(item) })),
    );
  }
  const { recipes, plan } = readMeals(JSON.parse(raw));
  return slots.flatMap((slot) => {
    const found = plan.find((p) => p.date === day && p.meal === slot);
    return found ? [{ slot, name: recipes.find((r) => r.id === found.recipeId).name }] : [];
  });
}

// Never replay an ambiguous write. Reconcile through a fresh read before enabling the row again.
export async function changeRow(db, id, row, delta, signal) {
  if (id === 'counters') {
    if (row.day !== today() || ![-1, 1].includes(delta)) throw Error();
    const total = await result(db.rpc('adjust_daily_counter', { p_id: row.id, p_delta: delta }), signal);
    if (!Number.isInteger(total)) throw Error();
    return { ...row, total };
  }
  if (id === 'shopping')
    await result(
      db
        .from('studio_list')
        .update({ checked: true })
        .eq('id', row.id)
        .eq('checked', false)
        .select('id')
        .single(),
      signal,
    );
  else if (id === 'reminders')
    await result(
      db
        .from('personal_reminders')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('slug', row.slug)
        .eq('status', 'active')
        .select('slug')
        .single(),
      signal,
    );
  else throw Error();
  return null;
}
