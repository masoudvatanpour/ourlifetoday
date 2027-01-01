import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { scorecardPdf } from '../src/lib/yearlyGoalsPdf.js';
import { returnRoute } from '../src/lib/returnRoute.js';
import { sections } from '../src/lib/apps.js';
import {
  CADENCES, DEFAULT_YEAR, currentStreak, dailyDayStats, expectedByDate, goalProgress, goalTargetLabel,
  isoWeekStart, mergeYearChoices, overallScore, paceStatus, paceTolerance, periodHits, periodsInYear,
  progressFromDone, resolvePendingLog, scorecardCategory, groupGoalsByArea, shouldClearFailedLoads,
  goalArtId, normalizeArea, oneTimeGoal, oneTimeMilestone, oneTimeMilestoneLabel, topWidgetGoals, visibleScorecardGoals, goalScorecard, widgetYear, yearChoices,
  yearLogBounds, yearlyLoggingOpen, yearlyTarget, yearlyToday, yearSummary, validateGoalInput,
} from '../src/lib/yearlyGoals.js';

test('Pacific dates stay on the prior calendar day at 11:30 PM PT on New Year Eve', () => {
  assert.equal(yearlyToday(new Date('2027-01-01T07:30:00Z')), '2026-12-31');
  assert.equal(yearlyToday(new Date('2027-01-01T08:00:00Z')), '2027-01-01');
  assert.equal(yearlyToday(new Date('2028-01-01T07:30:00Z')), '2027-12-31');
  assert.equal(yearlyToday(new Date('2027-03-14T09:30:00Z')), '2027-03-14');
  assert.equal(yearlyToday(new Date('2027-11-07T09:30:00Z')), '2027-11-07');
});

test('cadence derives yearly totals from the per-period target, including ISO weeks', () => {
  assert.equal(periodsInYear('yearly', 2027), 1);
  assert.equal(periodsInYear('quarterly', 2027), 4);
  assert.equal(periodsInYear('monthly', 2027), 12);
  assert.equal(periodsInYear('weekly', 2027), 53);
  assert.equal(yearlyTarget({ cadence: 'yearly', period_target: 5, year: 2027 }), 5);
  assert.equal(yearlyTarget({ cadence: 'quarterly', period_target: 5, year: 2027 }), 20);
  assert.equal(yearlyTarget({ cadence: 'monthly', period_target: 2, year: 2027 }), 24);
  assert.equal(yearlyTarget({ cadence: 'weekly', period_target: 1, year: 2027 }), 53);
  assert.equal(isoWeekStart('2027-01-01'), '2026-12-28');
  assert.equal(isoWeekStart('2027-04-01'), '2027-03-29');
  assert.equal(isoWeekStart('2027-12-31'), '2027-12-27');
});

test('pace uses expected count by today and a documented tolerance', () => {
  const yearly = { cadence: 'yearly', period_target: 10, year: 2027 };
  assert.equal(paceTolerance(10), 1);
  assert.equal(paceTolerance(24), 24 * 0.1);
  const mid = expectedByDate(yearly, '2027-07-02');
  assert.ok(mid > 4 && mid < 6);
  assert.equal(paceStatus(mid, mid), 'On pace');
  assert.equal(paceStatus(mid + 1.1, mid), 'Ahead');
  assert.equal(paceStatus(mid - 1.1, mid), 'Behind');
  const daily = { id: 'd0', cadence: 'daily', period_target: 1, year: 2027 };
  const twoWeeks = expectedByDate(daily, '2027-01-14');
  assert.ok(twoWeeks >= 13 && twoWeeks <= 15);
  assert.equal(goalProgress(daily, [], '2027-01-14').pace, 'Behind');
  assert.equal(goalProgress(daily, [], '2027-01-01').pace, 'On pace');
  assert.equal(goalProgress(daily, [{ logged_on: '2027-01-01' }], '2027-01-02').pace, 'On pace');
  assert.equal(expectedByDate(yearly, '2026-12-31'), 0);
  assert.equal(expectedByDate(yearly, '2027-12-31'), 10);
  const monthly = { cadence: 'monthly', period_target: 2, year: 2027 };
  assert.equal(expectedByDate(monthly, '2027-01-31'), 2);
  assert.ok(expectedByDate(monthly, '2027-02-14') > 2);
  const quarterly = { cadence: 'quarterly', period_target: 5, year: 2027 };
  assert.equal(expectedByDate(quarterly, '2027-03-31'), 5);
  const weekly = { cadence: 'weekly', period_target: 1, year: 2027 };
  assert.ok(expectedByDate(weekly, '2027-01-03') > 0);
  assert.ok(expectedByDate(weekly, '2027-01-04') >= expectedByDate(weekly, '2027-01-03'));
});

test('period hits, goal cards and the year summary count met periods and streaks', () => {
  const goal = { id: 'g1', title: 'Hike', area: 'Family', cadence: 'monthly', period_target: 2, year: 2027 };
  const logs = [
    { logged_on: '2027-01-04' }, { logged_on: '2027-01-18' },
    { logged_on: '2027-02-02' }, { logged_on: '2027-02-20' },
    { logged_on: '2027-03-01' },
  ];
  const hits = periodHits(goal, logs, '2027-03-15');
  assert.equal(hits.hits, 2);
  assert.equal(hits.total, 12);
  const progress = goalProgress(goal, logs, '2027-03-15');
  assert.equal(progress.done, 5);
  assert.equal(progress.target, 24);
  assert.equal(progress.current.done, 1);
  assert.equal(progress.hits.hits, 2);
  const score = overallScore([goal], { g1: logs }, '2027-03-15');
  assert.ok(score.score > 0 && score.score < 100);
  const summary = yearSummary([{ ...goal, archived_at: null }], { g1: logs }, '2027-03-15', 2027);
  assert.equal(summary.running, true);
  assert.equal(summary.ended, false);
  assert.equal(summary.missed.length, 1);
  assert.equal(summary.areas[0].area, 'Family & Relationships');
  assert.ok(summary.bestMonths[0].count >= 2);
  const recap = yearSummary([{ ...goal, archived_at: null }], { g1: logs }, '2028-01-01', 2027);
  assert.equal(recap.ended, true);
});

test('widget ranking prefers behind goals and uses 2027 before that year starts', () => {
  assert.equal(widgetYear('2026-12-31'), DEFAULT_YEAR);
  const goals = [
    { id: 'a', title: 'Ahead goal', year: 2027, cadence: 'yearly', period_target: 2, archived_at: null },
    { id: 'b', title: 'Behind goal', year: 2027, cadence: 'yearly', period_target: 20, archived_at: null },
  ];
  const top = topWidgetGoals(goals, { a: [{ logged_on: '2027-01-02' }, { logged_on: '2027-01-03' }], b: [] }, '2027-06-01');
  assert.equal(top[0].goal.id, 'b');
  assert.equal(top[0].progress.pace, 'Behind');
});

test('Yearly Goals is a public listing with a signed-in own-account route', () => {
  assert.equal(sections.find(section => section.title === 'Public').apps.find(app => app.href === '/2027-goals').title, 'Yearly Goals');
  assert.equal(returnRoute('/2027-goals'), '/2027-goals');
  assert.equal(returnRoute('/2027-goals/'), '/2027-goals');
  assert.equal(returnRoute('/2027-goals?goal=11111111-1111-1111-1111-111111111111'), '/2027-goals?goal=11111111-1111-1111-1111-111111111111');
  assert.equal(returnRoute('/2027-goals?goal=not-a-goal'), '/apps/');
  assert.ok(sections.find(section => section.title === 'Public').apps.some(app => app.href === '/2027-goals'));
  assert.ok(!sections.find(section => section.title === 'My apps').apps.some(app => app.href === '/2027-goals'));
  const directory = readFileSync(new URL('../src/pages/AllApps.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(directory, /['"]Public['"]|publicApps/);
  assert.match(directory, /app\.href === '\/2027-goals'/);
});

test('year log bounds, year choices, pending resolve and failed-load recovery stay behavioral', () => {
  assert.deepEqual(yearLogBounds(2027), { start: '2027-01-01', end: '2027-12-31' });
  const choices = yearChoices(new Date('2026-12-31T20:00:00Z'));
  assert.deepEqual(choices, [2029, 2028, 2027]);
  const pending = [
    { id: 'keep', goal_id: 'g1', pending: false },
    { id: 'p1', goal_id: 'g1', pending: true },
    { id: 'p2', goal_id: 'g1', pending: true },
  ];
  const resolved = resolvePendingLog(pending, 'g1', { id: 'saved', goal_id: 'g1' });
  assert.deepEqual(resolved.map(row => row.id), ['keep', 'saved', 'p2']);
  assert.equal(shouldClearFailedLoads(false), true);
  assert.equal(shouldClearFailedLoads(true), false);
  const progress = progressFromDone({ cadence: 'yearly', period_target: 5, year: 2027 }, 1, '2027-06-01');
  assert.equal(progress.done, 1);
  assert.equal(progress.target, 5);
  assert.ok(['Ahead', 'On pace', 'Behind'].includes(progress.pace));
  const merged = mergeYearChoices([2021, 2026, 2031], new Date('2026-12-31T20:00:00Z'));
  assert.ok(!merged.includes(2021) && !merged.includes(2026));
  assert.ok(merged.includes(2031));
  assert.equal(merged[merged.length - 1], 2027);
});

test('daily cadence uses the real day count, including leap years', () => {
  assert.equal(CADENCES[0], 'milestone');
  assert.deepEqual(CADENCES.slice(1), ['daily', 'weekly', 'monthly', 'quarterly', 'yearly']);
  assert.equal(periodsInYear('daily', 2027), 365);
  assert.equal(periodsInYear('daily', 2028), 366);
  assert.equal(yearlyTarget({ cadence: 'daily', period_target: 1, year: 2027 }), 365);
  assert.equal(yearlyTarget({ cadence: 'daily', period_target: 1, year: 2028 }), 366);
  assert.equal(goalTargetLabel({ cadence: 'daily', period_target: 1, year: 2027 }), '1 per day · 365 this year');
  const daily = { cadence: 'daily', period_target: 1, year: 2027 };
  assert.equal(expectedByDate(daily, '2027-01-01'), 1);
  assert.equal(expectedByDate(daily, '2027-06-15'), 166);
  const logs = [{ logged_on: '2027-01-01' }, { logged_on: '2027-01-02' }];
  const hits = periodHits(daily, logs, '2027-01-03');
  assert.equal(hits.hits, 2);
  assert.equal(hits.started, 3);
  assert.equal(hits.unit, 'days');
  const stats = dailyDayStats(daily, logs, '2027-01-03');
  assert.equal(stats.hits, 2);
  assert.equal(stats.missed, 0);
  const missed = dailyDayStats(daily, [{ logged_on: '2027-01-02' }], '2027-01-03');
  assert.equal(missed.missed, 1);
  const progress = goalProgress({ ...daily, id: 'd1' }, logs, '2027-01-03');
  assert.equal(progress.current.label, 'Today');
  assert.equal(progress.pace, 'On pace');
});

test('daily streaks stay consecutive across month, year and Pacific DST dates', () => {
  const daily = { cadence: 'daily', period_target: 1, year: 2027 };
  const month = [{ logged_on: '2027-01-31' }, { logged_on: '2027-02-01' }, { logged_on: '2027-02-02' }];
  assert.equal(currentStreak(daily, month, '2027-02-02'), 3);
  const dst = [{ logged_on: '2027-03-13' }, { logged_on: '2027-03-14' }, { logged_on: '2027-03-15' }];
  assert.equal(currentStreak(daily, dst, '2027-03-15'), 3);
  const fall = [{ logged_on: '2027-11-06' }, { logged_on: '2027-11-07' }, { logged_on: '2027-11-08' }];
  assert.equal(currentStreak(daily, fall, '2027-11-08'), 3);
  const yearEdge = { cadence: 'daily', period_target: 1, year: 2027 };
  assert.equal(currentStreak(yearEdge, [{ logged_on: '2027-12-30' }, { logged_on: '2027-12-31' }], '2027-12-31'), 2);
  assert.equal(currentStreak(daily, [{ logged_on: '2027-01-01' }, { logged_on: '2027-01-02' }], '2027-01-03'), 2);
  const summary = yearSummary([{ ...daily, id: 'd1', title: 'Read', area: 'Personal', archived_at: null }], { d1: month }, '2027-02-02', 2027);
  assert.equal(summary.rows[0].days.hits, 3);
  assert.equal(summary.bestStreak.length, 3);
});

test('milestone goals count taps, meet by count or I did it, and skip pace', () => {
  const goal = { id: 'm1', title: 'Pull-ups', area: 'Health', cadence: 'milestone', period_target: 20, year: 2027, archived_at: null, completed_at: null };
  const logs = Array.from({ length: 12 }, (_, i) => ({ logged_on: '2027-03-01', created_at: '2027-03-01T18:00:00Z', id: 'l' + i }));
  const progress = goalProgress(goal, logs, '2027-06-01');
  assert.equal(progress.done, 12);
  assert.equal(progress.target, 20);
  assert.equal(progress.pace, null);
  assert.equal(progress.met, false);
  assert.equal(progress.ratio, 12 / 20);
  const counted = goalProgress(goal, [...logs, ...Array.from({ length: 8 }, (_, i) => ({ logged_on: '2027-04-01', id: 'm' + i }))], '2027-06-01');
  assert.equal(counted.met, true);
  assert.equal(counted.done, 20);
  const marked = goalProgress({ ...goal, completed_at: '2027-06-01T18:00:00Z' }, logs, '2027-06-01');
  assert.equal(marked.met, true);
  assert.equal(marked.ratio, 1);
  assert.equal(marked.done, 12);
  const undone = goalProgress({ ...goal, completed_at: null }, logs, '2027-06-01');
  assert.equal(undone.met, false);
  assert.equal(overallScore([goal], { m1: logs }, '2027-06-01').met, 0);
  assert.equal(overallScore([{ ...goal, completed_at: '2027-06-01T18:00:00Z' }], { m1: logs }, '2027-06-01').met, 1);
  const summary = yearSummary([goal], { m1: logs }, '2027-06-01', 2027);
  assert.equal(summary.missed.length, 1);
  assert.equal(summary.missed[0].progress.done, 12);
  const markedSummary = yearSummary([{ ...goal, completed_at: '2027-06-01T18:00:00Z' }], { m1: logs }, '2027-06-01', 2027);
  assert.equal(markedSummary.met.length, 1);
  const widget = progressFromDone(goal, 12, '2027-06-01');
  assert.equal(widget.pace, null);
  assert.equal(widget.done + '/' + widget.target, '12/20');
  assert.equal(progressFromDone({ ...goal, completed_at: '2027-06-01T18:00:00Z' }, 12, '2027-06-01').met, true);
  assert.equal(goalTargetLabel(goal), '20 by year end');
  assert.equal(yearlyLoggingOpen(2027, '2026-12-31'), false);
  assert.equal(yearlyLoggingOpen(2027, '2027-01-01'), true);
});

test('daily and milestone goals validate, and logging stays closed before the goal year', () => {
  assert.equal(validateGoalInput({ title: 'Read', area: 'Personal', year: 2027, cadence: 'daily', period_target: 1 }), '');
  assert.equal(validateGoalInput({ title: 'Pull-ups', area: 'Health', year: 2027, cadence: 'milestone', period_target: 20 }), '');
  assert.equal(validateGoalInput({ title: 'Nope', area: 'Health', year: 2027, cadence: 'hourly', period_target: 1 }), 'Choose a cadence.');
  assert.equal(yearlyLoggingOpen(2027, yearlyToday(new Date('2027-01-01T07:30:00Z'))), false);
  assert.equal(yearlyLoggingOpen(2027, yearlyToday(new Date('2027-01-01T08:00:00Z'))), true);
  const open = goalProgress({ id: 'm1', cadence: 'milestone', period_target: 20, year: 2027, completed_at: null }, [], '2027-06-01');
  assert.equal(open.pace, null);
  assert.equal(open.met, false);
  const done = goalProgress({ id: 'm1', cadence: 'milestone', period_target: 20, year: 2027, completed_at: '2027-06-01T18:00:00Z' }, [], '2027-06-01');
  assert.equal(done.met, true);
  assert.equal(done.ratio, 1);
});


test('legacy area labels group with the renamed built-in areas', () => {
  assert.equal(normalizeArea('Family'), 'Family & Relationships');
  assert.equal(normalizeArea('Health'), 'Health & Fitness');
  assert.equal(normalizeArea('Personal'), 'Personal Growth');
  assert.equal(normalizeArea('Work'), 'Work');
  assert.equal(normalizeArea(' Arts '), 'Arts');
  const goals = [
    { id: 'old', title: 'Visit', area: 'Family', cadence: 'yearly', period_target: 2, year: 2027, archived_at: null },
    { id: 'new', title: 'Dinner', area: 'Family & Relationships', cadence: 'yearly', period_target: 2, year: 2027, archived_at: null },
    { id: 'fit', title: 'Walk', area: 'Health', cadence: 'yearly', period_target: 2, year: 2027, archived_at: null },
  ];
  const groups = groupGoalsByArea(goals);
  assert.deepEqual(groups.map(group => group.area), ['Family & Relationships', 'Health & Fitness']);
  assert.deepEqual(groups[0].goals.map(goal => goal.id), ['old', 'new']);
  const summary = yearSummary(goals, {}, '2027-01-01', 2027);
  assert.equal(summary.areas[0].area, 'Family & Relationships');
  assert.equal(summary.areas[0].goals, 2);
  assert.equal(summary.areas[1].goals, 1);
  assert.equal(goalScorecard(goals, [], {}, '2027-01-01', 2027).rows[0].area, 'Family & Relationships');
});

test('legacy emoji and stored scene keys resolve to scorecard images', () => {
  assert.equal(goalArtId({ title: 'Summit', area: 'Outdoors', icon: '🏔️' }), 'trail');
  assert.equal(goalArtId({ title: 'Read', area: 'Personal', icon: '📚' }), 'learning');
  assert.equal(goalArtId({ title: 'Anything', area: 'Work', icon: 'music' }), 'music');
  assert.equal(goalArtId({ title: 'Weekend hikes', area: 'Family', icon: '🎯' }), 'trail');
  assert.equal(goalArtId({ title: 'Weekend hikes', area: 'Family', icon: '' }), 'trail');
  assert.equal(goalArtId({ title: 'Quiet goal', area: 'Health', icon: 'not-an-image' }), 'vitality');
  assert.equal(validateGoalInput({ title: 'Read', area: 'Personal Growth', year: 2027, cadence: 'daily', period_target: 1, icon: 'learning' }), '');
  assert.equal(validateGoalInput({ title: 'Read', area: 'Personal Growth', year: 2027, cadence: 'daily', period_target: 1, icon: '📚' }), 'Choose an image.');
  const card = goalScorecard([{ id: 'g', title: 'Quiet goal', area: 'Health', icon: '💪', cadence: 'yearly', period_target: 2, year: 2027 }], [], {}, '2027-01-02', 2027);
  assert.equal(card.rows[0].art, 'strength');
});

test('scorecard categories use goal meaning, not generic emoji, and hidden goals leave totals', () => {
  assert.equal(scorecardCategory({ title: 'Weekend hikes', area: 'Family' }).label, 'Trail & peaks');
  assert.equal(scorecardCategory({ title: 'Volleyball night points', area: 'Family' }).label, 'Court & play');
  assert.equal(scorecardCategory({ title: 'Heavier deadlifts and squats', area: 'Health' }).label, 'Strength');
  assert.equal(scorecardCategory({ title: 'Daily water', area: 'Health' }).label, 'Hydration');
  assert.equal(scorecardCategory({ title: 'Share songs', area: 'Personal' }).label, 'Music & making');
  const goals = [
    { id: 'visible', title: 'Weekend hikes', area: 'Family', cadence: 'quarterly', period_target: 3, year: 2027, archived_at: null },
    { id: 'hidden', title: 'Private quest', area: 'Personal', cadence: 'yearly', period_target: 1, year: 2027, archived_at: null },
  ];
  const visible = visibleScorecardGoals(goals, new Set(['hidden']));
  assert.deepEqual(visible.map(goal => goal.id), ['visible']);
  const summary = yearSummary(visible, {}, '2027-01-01', 2027);
  assert.equal(summary.rows.length, 1);
  assert.equal(summary.areas.length, 1);
  const groups = groupGoalsByArea(visible);
  assert.deepEqual(groups.map(group => group.area), ['Family & Relationships']);
  assert.deepEqual(groups[0].goals, [goals[0]]);
  assert.equal(summary.score.score, 0);
});

test('the scorecard and its exports use only visible goals for the selected year, in My goals order', () => {
  const base = { year: 2027, cadence: 'milestone', period_target: 2, area: 'Health' };
  const goals = [
    { ...base, id: 'a', title: 'Practice', area: 'Arts', completed_at: '2027-01-01' },
    { ...base, id: 'b', title: 'Walk', note: 'private' },
    { ...base, id: 'c', title: 'Visit', area: 'Family', cadence: 'yearly' },
    { ...base, id: 'd', title: 'Hidden', area: 'Hidden area' },
    { ...base, id: 'e', title: 'Archived', archived_at: '2027-01-01' },
    { ...base, id: 'f', title: 'Next year', year: 2028 },
  ];
  const logs = { b: [{ logged_on: '2027-01-01', note: 'private log' }] };
  const card = goalScorecard(goals, new Set(['d']), logs, '2027-01-02', 2027);
  assert.equal(card.year, 2027);
  assert.deepEqual(card.rows, [
    { title: 'Visit', area: 'Family & Relationships', art: 'travel', percent: 0, count: '0 / 2', status: 'On pace' },
    { title: 'Walk', area: 'Health & Fitness', art: 'vitality', percent: 50, count: '1 / 2', status: '' },
    { title: 'Practice', area: 'Arts', art: 'personal', percent: 100, count: 'Marked complete', status: '' },
  ]);
  assert.equal(card.score.score, 50);
  assert.equal(card.score.total, 3);
  assert.equal(card.score.met, 1);
  assert.equal(goalScorecard(goals, ['a', 'b', 'c', 'd'], logs, '2027-01-02', 2027).score.total, 0);
  const overflow = goalScorecard(
    [{ id: 'm3', title: 'Date nights', area: 'Family', year: 2027, cadence: 'milestone', period_target: 1, archived_at: null }],
    [],
    { m3: [{ logged_on: '2027-01-01' }, { logged_on: '2027-01-02' }, { logged_on: '2027-01-03' }] },
    '2027-01-03',
    2027,
  );
  assert.equal(overflow.rows[0].count, 'Done');
  assert.equal(overflow.rows[0].status, '');
});

test('one-time By year end goals use Done and Not done instead of a count', () => {
  const goal = { id: 'once', title: 'Run a marathon', area: 'Health', cadence: 'milestone', period_target: 1, year: 2027, archived_at: null, completed_at: null };
  assert.equal(oneTimeMilestone(goal), true);
  assert.equal(oneTimeMilestone({ ...goal, period_target: 20 }), false);
  assert.equal(oneTimeGoal({ cadence: 'yearly', period_target: 1, year: 2027 }), true);
  assert.equal(oneTimeGoal({ cadence: 'daily', period_target: 1, year: 2027 }), false);
  assert.equal(goalScorecard([{ id: 'y', title: 'Deadlift', area: 'Health', cadence: 'yearly', period_target: 1, year: 2027 }], [], {}, '2027-06-01', 2027).rows[0].count, 'Not done');
  assert.equal(oneTimeMilestoneLabel(goalProgress(goal, [], '2027-06-01')), 'Not done');
  assert.equal(oneTimeMilestoneLabel(goalProgress({ ...goal, completed_at: '2027-06-01T18:00:00Z' }, [], '2027-06-01')), 'Done');
  assert.equal(oneTimeMilestoneLabel(goalProgress(goal, [{ logged_on: '2027-06-01' }], '2027-06-01')), 'Done');
  const open = goalScorecard([goal], [], {}, '2027-06-01', 2027);
  assert.equal(open.rows[0].count, 'Not done');
  assert.equal(open.rows[0].status, '');
  const done = goalScorecard([{ ...goal, completed_at: '2027-06-01T18:00:00Z' }], [], {}, '2027-06-01', 2027);
  assert.equal(done.rows[0].count, 'Done');
  const counted = goalScorecard([{ ...goal, period_target: 20, title: 'Pull-ups' }], [], { once: Array.from({ length: 3 }, () => ({ logged_on: '2027-06-01' })) }, '2027-06-01', 2027);
  assert.equal(counted.rows[0].count, '3 / 20');
});

test('Save PDF produces a real single page for eight goals and paginates longer lists', async () => {
  const goals = Array.from({ length: 12 }, (_, i) => ({
    year: 2027, id: String(i), title: 'Goal ' + i, area: 'Custom area', cadence: 'yearly', period_target: 10,
  }));
  goals[0].title = 'W'.repeat(90);
  for (const [count, pages] of [[8, 1], [12, 2]]) {
    const bytes = await scorecardPdf(goalScorecard(goals.slice(0, count), [], {}, '2027-05-01', 2027));
    assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), '%PDF-');
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getTitle(), 'Yearly Goals');
    assert.equal(pdf.getPageCount(), pages);
  }
});

test('goal removal is an explicit edit-only confirmation and the scorecard is one read-only list', () => {
  const page = readFileSync(new URL('../src/pages/YearlyGoals.jsx', import.meta.url), 'utf8');
  const editor = readFileSync(new URL('../src/pages/YearlyGoalEditor.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /<X\b|yg-hide|Delete goal/);
  assert.match(editor, /goal && <>[\s\S]*confirmDelete\(true\)[\s\S]*Delete goal/);
  assert.match(editor, /confirming \?[\s\S]*Keep goal[\s\S]*onDelete\(goal\)[\s\S]*Delete permanently/);
  assert.match(page, /\.delete\(\)\.eq\('id', goal.id\)\.select\('id'\)\.single\(\)/);
  const list = page.slice(page.indexOf('function ScorecardList('), page.indexOf('function Overview('));
  assert.equal(list.match(/<CategoryArt/g).length, 1);
  assert.match(list, /<h2>\{row.title\}<\/h2>\s*<span [^>]*>\{row.area\}<\/span>/);
  assert.doesNotMatch(list, /<button|<section|yg-group/);
  assert.match(page, /goalScorecard\(goals, hiddenIds, logsByGoal, today, year\)/);
  assert.match(page, /download=\{card.year \+ '-Goals.pdf'\}/);
  assert.doesNotMatch(page, /window\.print\(/);
});
