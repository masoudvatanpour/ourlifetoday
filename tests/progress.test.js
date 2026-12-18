import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeProgress } from '../src/lib/progress.js';

const dates = ['2026-01-01', '2026-01-02', '2026-01-03'];
const goals = [{ id: 'a' }, { id: 'b' }];
const perfect = date => goals.map(({ id }) => ({ date, goalId: id }));

test('an unfinished day preserves yesterday’s streak and counts each active goal once', () => {
  const stats = summarizeProgress(dates, goals, [
    ...perfect(dates[0]), ...perfect(dates[1]),
    { date: dates[2], goalId: 'a' }, { date: dates[2], goalId: 'a' },
    { date: dates[2], goalId: 'paused' }, { date: '2025-01-01', goalId: 'b' },
  ]);
  assert.deepEqual(stats.days.map(day => day.rate), [1, 1, 0.5]);
  assert.deepEqual(stats.goalStats.map(goal => goal.rate), [1, 2 / 3]);
  assert.equal(stats.streak, 2);
  assert.equal(stats.rate, 2 / 3);
});

test('a missed day resets a streak and a perfect today starts a new one', () => {
  const stats = summarizeProgress(dates, goals, [...perfect(dates[0]), ...perfect(dates[2])]);
  assert.equal(stats.streak, 1);
  assert.equal(stats.bestStreak, 1);
  assert.equal(stats.perfectDays, 2);
});

test('no active goals yields an empty heatmap and no perfect days', () => {
  const stats = summarizeProgress(dates, [], perfect(dates[0]));
  assert.equal(stats.totalDays, 0);
  assert.equal(stats.perfectDays, 0);
  assert.ok(stats.days.every(day => day.rate === null));
});
