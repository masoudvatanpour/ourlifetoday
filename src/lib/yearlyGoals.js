import { today } from './dateUtils.js';

export const DEFAULT_YEAR = 2027;
export const CADENCES = ['milestone', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly'];
export const PRESET_AREAS = ['Family & Relationships', 'Health & Fitness', 'Work', 'Personal Growth'];
const LEGACY_AREAS = {
  Family: 'Family & Relationships',
  Health: 'Health & Fitness',
  Personal: 'Personal Growth',
};

export function normalizeArea(area) {
  const value = String(area || '').trim();
  return LEGACY_AREAS[value] || value;
}
const LEGACY_ICON_ART = {
  '🏔': 'trail', '💪': 'strength', '📚': 'learning', '🏃': 'vitality',
  '🧘': 'mind', '👨‍👩‍👧‍👦': 'family', '✈': 'travel', '🎨': 'music', '💼': 'work',
  '🌱': 'personal', '❤': 'family', '🏠': 'home', '🎵': 'music', '🧠': 'mind', '⭐': 'personal',
};
export const MAX_PERIOD_TARGET = 1000;
export const MAX_NOTE = 200;
export const MAX_TITLE = 120;
export const MAX_AREA = 40;
export const MAX_ICON = 16;
export const SCORECARD_CATEGORIES = [
  { id: 'trail', label: 'Trail & peaks', area: 'Outdoors' },
  { id: 'court', label: 'Court & play', area: 'Play' },
  { id: 'strength', label: 'Strength', area: 'Health' },
  { id: 'hydration', label: 'Hydration', area: 'Health' },
  { id: 'music', label: 'Music & making', area: 'Personal' },
  { id: 'family', label: 'Family time', area: 'Family' },
  { id: 'learning', label: 'Learning', area: 'Personal' },
  { id: 'money', label: 'Money', area: 'Work' },
  { id: 'home', label: 'Home', area: 'Family' },
  { id: 'travel', label: 'Travel', area: 'Personal' },
  { id: 'mind', label: 'Mind & rest', area: 'Health' },
  { id: 'work', label: 'Work & craft', area: 'Work' },
  { id: 'vitality', label: 'Vitality', area: 'Health' },
  { id: 'personal', label: 'Personal quest', area: 'Personal' },
];
// Pace is On pace when done is within max(1, 10% of the count expected by today)
// of that expected count. Ahead / Behind sit outside that band.
export const PACE_TOLERANCE_RATIO = 0.1;

export function yearlyToday(now = new Date()) {
  return today(now);
}

export function yearlyYear(now = new Date()) {
  return Number(yearlyToday(now).slice(0, 4));
}

export function addDaysKey(date, days) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
}

export function daysInYear(year) {
  return ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
}

export function dayOfYear(date) {
  const year = Number(date.slice(0, 4));
  return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(year + '-01-01T00:00:00Z')) / 86400000) + 1;
}

export function isoWeekStart(date) {
  const utc = new Date(date + 'T00:00:00Z');
  const weekday = utc.getUTCDay() || 7;
  return addDaysKey(date, 1 - weekday);
}

export function yearBounds(year) {
  return { start: year + '-01-01', end: year + '-12-31' };
}

export function clampDateToYear(date, year, todayKey = yearlyToday()) {
  const { start, end } = yearBounds(year);
  const latest = todayKey < end ? todayKey : end;
  if (!date || date < start) return start > latest ? start : (todayKey >= start && todayKey <= end ? todayKey : start);
  if (date > latest) return latest < start ? start : latest;
  return date;
}

export function periodsInYear(cadence, year) {
  if (cadence === 'yearly' || cadence === 'milestone') return 1;
  if (cadence === 'quarterly') return 4;
  if (cadence === 'monthly') return 12;
  if (cadence === 'daily') return daysInYear(year);
  if (cadence === 'weekly') {
    const { start, end } = yearBounds(year);
    let count = 0;
    for (let cursor = isoWeekStart(start); cursor <= end; cursor = addDaysKey(cursor, 7)) count += 1;
    return count;
  }
  throw new Error('Unknown cadence');
}

export function yearlyTarget(goal) {
  return goal.period_target * periodsInYear(goal.cadence, goal.year);
}

export function periodKey(cadence, date) {
  if (cadence === 'yearly' || cadence === 'milestone') return date.slice(0, 4);
  if (cadence === 'quarterly') return date.slice(0, 4) + '-Q' + Math.ceil(Number(date.slice(5, 7)) / 3);
  if (cadence === 'monthly') return date.slice(0, 7);
  if (cadence === 'weekly') return isoWeekStart(date);
  if (cadence === 'daily') return date;
  throw new Error('Unknown cadence');
}

export function listPeriods(cadence, year) {
  const { start, end } = yearBounds(year);
  if (cadence === 'yearly' || cadence === 'milestone') return [{ key: String(year), start, end, label: String(year) }];
  if (cadence === 'quarterly') {
    return [1, 2, 3, 4].map(q => {
      const month = (q - 1) * 3 + 1;
      const qStart = year + '-' + String(month).padStart(2, '0') + '-01';
      const nextStart = q === 4 ? (year + 1) + '-01-01' : year + '-' + String(month + 3).padStart(2, '0') + '-01';
      const qEnd = addDaysKey(nextStart, -1);
      return { key: year + '-Q' + q, start: qStart, end: qEnd, label: 'Q' + q };
    });
  }
  if (cadence === 'monthly') {
    return Array.from({ length: 12 }, (_, i) => {
      const month = String(i + 1).padStart(2, '0');
      const mStart = year + '-' + month + '-01';
      const mEnd = i === 11 ? end : addDaysKey(year + '-' + String(i + 2).padStart(2, '0') + '-01', -1);
      return { key: year + '-' + month, start: mStart, end: mEnd, label: mStart };
    });
  }
  if (cadence === 'daily') {
    const periods = [];
    for (let cursor = start; cursor <= end; cursor = addDaysKey(cursor, 1)) {
      periods.push({ key: cursor, start: cursor, end: cursor, label: cursor });
    }
    return periods;
  }
  const periods = [];
  for (let cursor = isoWeekStart(start); cursor <= end; cursor = addDaysKey(cursor, 7)) {
    const weekEnd = addDaysKey(cursor, 6);
    periods.push({
      key: cursor,
      start: cursor < start ? start : cursor,
      end: weekEnd > end ? end : weekEnd,
      weekStart: cursor,
      weekEnd,
      label: cursor,
    });
  }
  return periods;
}

export function periodLabel(cadence, period) {
  if (cadence === 'yearly') return 'This year';
  if (cadence === 'daily') return 'Today';
  if (cadence === 'quarterly') return period.label;
  if (cadence === 'monthly') {
    return new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
      .format(new Date(period.start + 'T00:00:00Z'));
  }
  const start = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(period.weekStart + 'T00:00:00Z'));
  return 'Week of ' + start;
}

export function logsInYear(logs, year) {
  const { start, end } = yearBounds(year);
  return (logs || []).filter(log => log.logged_on >= start && log.logged_on <= end);
}

export function countByPeriod(goal, logs) {
  const counts = new Map();
  for (const log of logsInYear(logs, goal.year)) {
    const key = periodKey(goal.cadence, log.logged_on);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

export function currentPeriod(goal, todayKey) {
  const periods = listPeriods(goal.cadence, goal.year);
  if (todayKey < periods[0].start) return periods[0];
  if (todayKey > periods[periods.length - 1].end) return periods[periods.length - 1];
  return periods.find(period => todayKey >= period.start && todayKey <= period.end) || periods[periods.length - 1];
}

export function periodProgress(goal, logs, todayKey) {
  const period = currentPeriod(goal, todayKey);
  const done = countByPeriod(goal, logs).get(period.key) || 0;
  return {
    period,
    done,
    target: goal.period_target,
    met: done >= goal.period_target,
    label: periodLabel(goal.cadence, period),
  };
}

export function expectedByDate(goal, todayKey) {
  const target = yearlyTarget(goal);
  const { start, end } = yearBounds(goal.year);
  if (todayKey < start) return 0;
  if (todayKey >= end) return target;
  if (goal.cadence === 'yearly') {
    return target * (dayOfYear(todayKey) / daysInYear(goal.year));
  }
  if (goal.cadence === 'daily') {
    return goal.period_target * dayOfYear(todayKey);
  }
  const periods = listPeriods(goal.cadence, goal.year);
  let expected = 0;
  for (const period of periods) {
    if (todayKey > period.end) {
      expected += goal.period_target;
      continue;
    }
    if (todayKey < period.start) break;
    const length = Math.round((Date.parse(period.end + 'T00:00:00Z') - Date.parse(period.start + 'T00:00:00Z')) / 86400000) + 1;
    const elapsed = Math.round((Date.parse(todayKey + 'T00:00:00Z') - Date.parse(period.start + 'T00:00:00Z')) / 86400000) + 1;
    expected += goal.period_target * (elapsed / length);
    break;
  }
  return expected;
}

export function paceTolerance(expected) {
  return Math.max(1, expected * PACE_TOLERANCE_RATIO);
}

export function paceStatus(done, expected) {
  const tolerance = paceTolerance(expected);
  if (done > expected + tolerance) return 'Ahead';
  if (done < expected - tolerance) return 'Behind';
  return 'On pace';
}

export function periodHits(goal, logs, todayKey) {
  const periods = listPeriods(goal.cadence, goal.year);
  const counts = countByPeriod(goal, logs);
  const started = periods.filter(period => period.start <= todayKey);
  const hits = started.filter(period => (counts.get(period.key) || 0) >= goal.period_target).length;
  return {
    hits,
    started: started.length,
    total: periods.length,
    unit: goal.cadence === 'yearly' ? 'year' : goal.cadence === 'quarterly' ? 'quarters'
      : goal.cadence === 'monthly' ? 'months' : goal.cadence === 'weekly' ? 'weeks' : 'days',
  };
}

export function yearlyLoggingOpen(year, todayKey = yearlyToday()) {
  return todayKey >= year + '-01-01';
}

export function goalProgress(goal, logs, todayKey = yearlyToday()) {
  const yearLogs = logsInYear(logs, goal.year);
  const sorted = yearLogs.slice().sort((a, b) => b.logged_on.localeCompare(a.logged_on) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
  if (goal.cadence === 'milestone') {
    const done = yearLogs.length;
    const target = goal.period_target;
    const completed = Boolean(goal.completed_at);
    const met = completed || done >= target;
    return {
      done,
      target,
      expected: null,
      pace: null,
      current: null,
      hits: null,
      completed,
      ratio: met ? 1 : (target ? Math.min(1, done / target) : 0),
      met,
      logs: sorted,
    };
  }
  const done = yearLogs.length;
  const target = yearlyTarget(goal);
  const expected = expectedByDate(goal, todayKey);
  const pace = paceStatus(done, expected);
  const current = periodProgress(goal, yearLogs, todayKey);
  const hits = periodHits(goal, yearLogs, todayKey);
  return {
    done,
    target,
    expected,
    pace,
    current,
    hits,
    ratio: target ? Math.min(1, done / target) : 0,
    met: done >= target,
    logs: sorted,
  };
}

export function groupGoalsByArea(goals) {
  const groups = [];
  const index = new Map();
  for (const goal of goals) {
    const area = normalizeArea(goal.area);
    if (!index.has(area)) {
      index.set(area, groups.length);
      groups.push({ area, goals: [] });
    }
    groups[index.get(area)].goals.push(goal);
  }
  const preset = new Map(PRESET_AREAS.map((area, i) => [area, i]));
  return groups.sort((a, b) => {
    const ai = preset.has(a.area) ? preset.get(a.area) : PRESET_AREAS.length;
    const bi = preset.has(b.area) ? preset.get(b.area) : PRESET_AREAS.length;
    return ai - bi || a.area.localeCompare(b.area);
  });
}

export function overallScore(goals, logsByGoal, todayKey = yearlyToday()) {
  const active = goals.filter(goal => !goal.archived_at);
  if (!active.length) return { score: 0, met: 0, total: 0, done: 0, target: 0 };
  let done = 0, target = 0, met = 0, ratio = 0;
  for (const goal of active) {
    const progress = goalProgress(goal, logsByGoal[goal.id] || [], todayKey);
    done += progress.done;
    target += progress.target;
    ratio += progress.ratio;
    if (progress.met) met += 1;
  }
  return {
    score: Math.round((ratio / active.length) * 100),
    met,
    total: active.length,
    done,
    target,
  };
}

function monthKey(date) {
  return date.slice(0, 7);
}

export function bestMonths(logs, year) {
  const counts = new Map();
  for (const log of logsInYear(logs, year)) {
    const key = monthKey(log.logged_on);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => b.count - a.count || a.month.localeCompare(b.month));
}

export function longestStreak(goal, logs) {
  const periods = listPeriods(goal.cadence, goal.year);
  const counts = countByPeriod(goal, logs);
  let best = 0, current = 0, bestEnd = null, runEnd = null;
  for (const period of periods) {
    if ((counts.get(period.key) || 0) >= goal.period_target) {
      current += 1;
      runEnd = period;
      if (current > best) {
        best = current;
        bestEnd = runEnd;
      }
    } else current = 0;
  }
  return { length: best, end: bestEnd };
}

export function yearSummary(goals, logsByGoal, todayKey = yearlyToday(), year = DEFAULT_YEAR) {
  const scoped = goals.filter(goal => goal.year === year);
  const active = scoped.filter(goal => !goal.archived_at);
  const archived = scoped.filter(goal => goal.archived_at);
  const rows = active.map(goal => {
    const logs = logsByGoal[goal.id] || [];
    const progress = goalProgress(goal, logs, todayKey);
    const hits = goal.cadence === 'milestone' ? null : periodHits(goal, logs, year + '-12-31');
    return {
      goal,
      progress,
      hits,
      missedPeriods: hits ? hits.total - hits.hits : 0,
      streak: goal.cadence === 'milestone' ? { length: 0, end: null } : longestStreak(goal, logs),
      currentStreak: goal.cadence === 'milestone' ? 0 : currentStreak(goal, logs, todayKey),
      days: goal.cadence === 'daily' ? dailyDayStats(goal, logs, todayKey) : null,
      bestMonths: bestMonths(logs, year).slice(0, 3),
    };
  });
  const met = rows.filter(row => row.progress.met);
  const missed = rows.filter(row => !row.progress.met);
  const allLogs = active.flatMap(goal => logsByGoal[goal.id] || []);
  const areas = groupGoalsByArea(active).map(group => {
    const areaRows = rows.filter(row => normalizeArea(row.goal.area) === group.area);
    const done = areaRows.reduce((sum, row) => sum + row.progress.done, 0);
    const target = areaRows.reduce((sum, row) => sum + row.progress.target, 0);
    return {
      area: group.area,
      goals: areaRows.length,
      met: areaRows.filter(row => row.progress.met).length,
      done,
      target,
      score: areaRows.length ? Math.round(areaRows.reduce((sum, row) => sum + row.progress.ratio, 0) / areaRows.length * 100) : 0,
    };
  });
  const ended = todayKey > year + '-12-31';
  return {
    year,
    ended,
    running: !ended,
    score: overallScore(active, logsByGoal, todayKey),
    met,
    missed,
    rows,
    archived: archived.length,
    bestMonths: bestMonths(allLogs, year).slice(0, 3),
    bestStreak: rows.reduce((best, row) => row.streak.length > best.length ? { ...row.streak, title: row.goal.title } : best, { length: 0, title: '' }),
    areas,
  };
}

export function widgetYear(todayKey = yearlyToday()) {
  const year = Number(todayKey.slice(0, 4));
  return year < DEFAULT_YEAR ? DEFAULT_YEAR : year;
}

export function yearLogBounds(year) {
  return { start: year + '-01-01', end: year + '-12-31' };
}

export function yearChoices(now = new Date()) {
  // Yearly goals start in 2027; never offer earlier years.
  const last = Math.min(2100, Math.max(DEFAULT_YEAR, yearlyYear(now)) + 2);
  const years = [];
  for (let year = DEFAULT_YEAR; year <= last; year += 1) years.push(year);
  return years.sort((a, b) => b - a);
}

export function mergeYearChoices(savedYears = [], now = new Date()) {
  const years = new Set(yearChoices(now));
  for (const value of savedYears) {
    const year = Number(value);
    if (Number.isInteger(year) && year >= DEFAULT_YEAR && year <= 2100) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}

export function oneTimeMilestone(goal) {
  return goal?.cadence === 'milestone' && Number(goal.period_target) === 1;
}

export function oneTimeGoal(goal) {
  return Boolean(goal) && yearlyTarget(goal) === 1;
}

export function oneTimeMilestoneLabel(progress) {
  return progress?.met ? 'Done' : 'Not done';
}

export function goalTargetLabel(goal) {
  const total = yearlyTarget(goal);
  if (goal.cadence === 'milestone') return goal.period_target + ' by year end';
  if (goal.cadence === 'yearly') return total + ' this year';
  if (goal.cadence === 'daily') return goal.period_target + ' per day · ' + total + ' this year';
  if (goal.cadence === 'weekly') return goal.period_target + ' per week · ' + total + ' this year';
  if (goal.cadence === 'monthly') return goal.period_target + ' per month · ' + total + ' this year';
  return goal.period_target + ' per quarter · ' + total + ' this year';
}

export function currentStreak(goal, logs, todayKey = yearlyToday()) {
  const { start, end } = yearBounds(goal.year);
  if (todayKey < start) return 0;
  const counts = countByPeriod(goal, logs);
  const hit = date => (counts.get(periodKey(goal.cadence, date)) || 0) >= goal.period_target;
  let cursor = todayKey > end ? end : todayKey;
  if (goal.cadence === 'daily' && cursor === todayKey && todayKey <= end && !hit(cursor)) {
    cursor = addDaysKey(cursor, -1);
  } else if (goal.cadence !== 'daily') {
    const periods = listPeriods(goal.cadence, goal.year);
    const current = currentPeriod(goal, todayKey);
    let index = periods.findIndex(period => period.key === current.key);
    if (index < 0) return 0;
    if ((counts.get(current.key) || 0) < goal.period_target) index -= 1;
    let length = 0;
    for (let i = index; i >= 0; i -= 1) {
      if ((counts.get(periods[i].key) || 0) >= goal.period_target) length += 1;
      else break;
    }
    return length;
  }
  let length = 0;
  while (cursor >= start && hit(cursor)) {
    length += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return length;
}

export function dailyDayStats(goal, logs, todayKey = yearlyToday()) {
  const periods = listPeriods('daily', goal.year);
  const counts = countByPeriod(goal, logs);
  const started = periods.filter(period => period.start <= todayKey);
  const hits = started.filter(period => (counts.get(period.key) || 0) >= goal.period_target).length;
  const missed = started.filter(period => period.start < todayKey && (counts.get(period.key) || 0) < goal.period_target).length;
  return { hits, started: started.length, missed, total: periods.length };
}

export function resolvePendingLog(logs, goalId, confirmed) {
  const index = logs.findIndex(row => row.pending && row.goal_id === goalId);
  if (index < 0) return [...logs, confirmed];
  const next = logs.slice();
  next[index] = confirmed;
  return next;
}

export function shouldClearFailedLoads(inFlight) {
  return !inFlight;
}

export function progressFromDone(goal, done, todayKey = yearlyToday()) {
  if (goal.cadence === 'milestone') {
    const target = goal.period_target;
    const count = Number(done) || 0;
    const completed = Boolean(goal.completed_at);
    const met = completed || count >= target;
    return {
      done: count,
      target,
      expected: null,
      pace: null,
      completed,
      ratio: met ? 1 : (target ? Math.min(1, count / target) : 0),
      met,
    };
  }
  const target = yearlyTarget(goal);
  const expected = expectedByDate(goal, todayKey);
  return {
    done,
    target,
    expected,
    pace: paceStatus(done, expected),
    ratio: target ? Math.min(1, done / target) : 0,
  };
}

export function widgetPaceSummary(rows) {
  const counts = { 'On pace': 0, Ahead: 0, Behind: 0 };
  for (const row of rows || []) if (Object.hasOwn(counts, row?.pace)) counts[row.pace] += 1;
  return [['On pace', 'on pace'], ['Ahead', 'ahead'], ['Behind', 'behind']]
    .filter(([pace]) => counts[pace])
    .map(([pace, label]) => counts[pace] + ' ' + label)
    .join(' · ');
}

export function topWidgetGoals(goals, logsByGoal, todayKey = yearlyToday(), limit = 4) {
  const year = widgetYear(todayKey);
  return goals
    .filter(goal => !goal.archived_at && goal.year === year)
    .map(goal => {
      const logs = logsByGoal[goal.id];
      const progress = Array.isArray(logs)
        ? goalProgress(goal, logs, todayKey)
        : progressFromDone(goal, Number(goal.done) || 0, todayKey);
      return { goal, progress };
    })
    .sort((a, b) => {
      const rank = { Behind: 0, 'On pace': 1, Ahead: 2 };
      const paceRank = item => item.progress.pace == null ? 1 : rank[item.progress.pace];
      return paceRank(a) - paceRank(b) || a.progress.ratio - b.progress.ratio
        || a.goal.title.localeCompare(b.goal.title);
    })
    .slice(0, limit);
}

export function cleanTitle(value) {
  return String(value || '').trim();
}

export function cleanArea(value) {
  return String(value || '').trim();
}

export function cleanIcon(value) {
  const icon = String(value || '').trim();
  return icon || null;
}

export function cleanNote(value) {
  const note = String(value || '').trim();
  return note || null;
}

export function validateGoalInput(input) {
  const title = cleanTitle(input.title);
  const area = cleanArea(input.area);
  const icon = cleanIcon(input.icon);
  const year = Number(input.year);
  const cadence = input.cadence;
  const period_target = Number(input.period_target);
  if (!title || title.length > MAX_TITLE) return 'Enter a goal title.';
  if (!area || area.length > MAX_AREA) return 'Enter an area.';
  if (icon && !SCORECARD_CATEGORIES.some(category => category.id === icon)) return 'Choose an image.';
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return 'Enter a valid year.';
  if (!CADENCES.includes(cadence)) return 'Choose a cadence.';
  if (!Number.isInteger(period_target) || period_target < 1 || period_target > MAX_PERIOD_TARGET) {
    return 'Enter a per-period target of at least 1.';
  }
  return '';
}


const CATEGORY_RULES = [
  ['hydration', /\b(water|hydrate|hydration|drink)\b/],
  ['music', /\b(song|songs|music|sing|guitar|piano|album|melody)\b/],
  ['court', /\b(volleyball|basketball|tennis|soccer|football|pickleball|badminton|sport|points? in one night)\b/],
  ['strength', /\b(deadlifts?|squats?|press|barbell|crossfit|pull[- ]?ups?|push[- ]?ups?|lifts?|lifting|strength|muscle|bench|clean and jerks?)\b/],
  ['trail', /\b(hike|hikes|hiking|trail|mountain|peak|summit|camp|camping|outdoors?)\b/],
  ['learning', /\b(read|reading|book|books|course|learn|language|study|class|certification)\b/],
  ['money', /\b(save|saving|invest|money|budget|debt|income|revenue)\b/],
  ['travel', /\b(travel|trip|flight|visit|country|countries|vacation)\b/],
  ['mind', /\b(meditat|sleep|mindful|journal|rest|yoga|stretch)\b/],
  ['home', /\b(home|house|garden|kitchen|renovat|organize|declutter)\b/],
  ['family', /\b(family|kids?|children|wife|husband|partner|date night)\b/],
  ['work', /\b(work|career|project|ship|launch|business|client|promotion)\b/],
];

export function scorecardCategory(goal) {
  const text = ((goal?.title || '') + ' ' + (goal?.area || '')).toLowerCase();
  const rule = CATEGORY_RULES.find(([, pattern]) => pattern.test(text));
  if (rule) return SCORECARD_CATEGORIES.find(category => category.id === rule[0]);
  const area = normalizeArea(goal?.area).toLowerCase();
  if (area === 'family & relationships') return SCORECARD_CATEGORIES.find(category => category.id === 'family');
  if (area === 'health & fitness') return SCORECARD_CATEGORIES.find(category => category.id === 'vitality');
  if (area === 'work') return SCORECARD_CATEGORIES.find(category => category.id === 'work');
  return SCORECARD_CATEGORIES.find(category => category.id === 'personal');
}

function bareIcon(value) {
  return String(value || '').replace(/\uFE0F/g, '').trim();
}

// Stored keys win. Legacy emoji map to the closest scene. Anything else uses
// the same title and area scene the scorecard already chose.
export function goalArtId(goal) {
  const icon = bareIcon(goal?.icon);
  if (SCORECARD_CATEGORIES.some(category => category.id === icon)) return icon;
  if (icon && icon !== '🎯' && LEGACY_ICON_ART[icon]) return LEGACY_ICON_ART[icon];
  return scorecardCategory(goal).id;
}

export function visibleScorecardGoals(goals, hiddenIds) {
  const hidden = hiddenIds instanceof Set ? hiddenIds : new Set(hiddenIds || []);
  return (goals || []).filter(goal => !goal.archived_at && !hidden.has(goal.id));
}

// All scorecard outputs use this flat, display-only snapshot. Keep IDs, notes,
// raw logs and any goals excluded from the scorecard out of export code.
export function goalScorecard(goals, hiddenIds, logsByGoal, todayKey, year) {
  const visible = visibleScorecardGoals(goals, hiddenIds).filter(goal => goal.year === year);
  const inYear = todayKey.startsWith(year + '-');
  const rows = groupGoalsByArea(visible).flatMap(group => group.goals.map(goal => {
    const progress = goalProgress(goal, logsByGoal[goal.id] || [], todayKey);
    const marked = progress.completed && progress.done < progress.target;
    const shown = Math.min(progress.done, progress.target);
    const once = oneTimeGoal(goal);
    return {
      title: goal.title,
      area: normalizeArea(goal.area),
      art: goalArtId(goal),
      percent: Math.round(progress.ratio * 100),
      count: once ? oneTimeMilestoneLabel(progress) : marked ? 'Marked complete' : shown + ' / ' + progress.target,
      status: once || marked ? '' : progress.met ? 'Met' : (inYear && progress.pace) || '',
    };
  }));
  return { year, rows, score: overallScore(visible, logsByGoal, todayKey) };
}
