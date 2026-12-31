import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { returnRoute } from '../src/lib/returnRoute.js';
import { sections } from '../src/lib/apps.js';
import {
  DEFAULT_YEAR, expectedByDate, goalProgress, isoWeekStart, overallScore, paceStatus, paceTolerance,
  periodHits, periodsInYear, topWidgetGoals, widgetYear, yearlyTarget, yearlyToday, yearSummary,
} from '../src/lib/yearlyGoals.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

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
  assert.equal(paceStatus(mid, mid, 10), 'On pace');
  assert.equal(paceStatus(mid + 1.1, mid, 10), 'Ahead');
  assert.equal(paceStatus(mid - 1.1, mid, 10), 'Behind');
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
  assert.equal(summary.areas[0].area, 'Family');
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

test('2027 Goals is a signed-in My apps route and keeps Counters tap safety', () => {
  assert.equal(returnRoute('/2027-goals'), '/2027-goals');
  assert.equal(returnRoute('/2027-goals/'), '/2027-goals');
  assert.ok(sections.find(section => section.title === 'My apps').apps.some(app => app.href === '/2027-goals'));
  const page = read('src/pages/YearlyGoals.jsx');
  assert.match(page, /supabase\.rpc\('log_yearly_goal'/);
  assert.match(page, /Never retry an ambiguous increment/);
  assert.match(page, /America\/Los_Angeles|Pacific/);
  assert.doesNotMatch(page, /localStorage|sessionStorage|indexedDB/);
  assert.match(read('src/pages/Login.jsx'), /Sign in to 2027 Goals/);
  assert.match(read('supabase/migrations/20261231204500_yearly_goals.sql'), /log_yearly_goal/);
});
