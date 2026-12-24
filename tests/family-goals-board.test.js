import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dayState, goalAppliesOn, missingDefaults, daysLabel } from '../src/lib/goalsBoard.js';

// 2026-12-23 is a Wednesday (day 3); 2026-12-26 is a Saturday (day 6).
const WED = '2026-12-23';
const SAT = '2026-12-26';
const goal = (id, extra = {}) => ({ id, title: id, active: true, order: 0, ...extra });

test('weekday defaults: goal shows only on selected days, legacy goals every day', () => {
  assert.equal(goalAppliesOn(goal('piano', { daysOfWeek: [1] }), WED), false);
  assert.equal(goalAppliesOn(goal('piano', { daysOfWeek: [3] }), WED), true);
  assert.equal(goalAppliesOn(goal('legacy'), SAT), true);
  assert.equal(goalAppliesOn(goal('paused', { active: false }), WED), false);
  assert.equal(goalAppliesOn(goal('oneoff', { oneOffDate: WED }), WED), true);
  assert.equal(goalAppliesOn(goal('oneoff', { oneOffDate: WED }), SAT), false);
});

test('cartoon unlock needs every due goal approved, claimed is not enough', () => {
  const goals = [goal('homework'), goal('math', { order: 1 })];
  const claimed = dayState(goals, [
    { goalId: 'homework', date: WED, status: 'approved' },
    { goalId: 'math', date: WED, status: 'claimed' },
  ], WED);
  assert.equal(claimed.unlocked, false);
  assert.equal(claimed.approved, 1);
  assert.equal(claimed.claimed, 1);

  const approved = dayState(goals, [
    { goalId: 'homework', date: WED, status: 'approved' },
    { goalId: 'math', date: WED }, // legacy log counts approved
  ], WED);
  assert.equal(approved.unlocked, true);
});

test('skipped today does not block unlock and does not change defaults', () => {
  const goals = [goal('homework'), goal('piano', { order: 1, daysOfWeek: [3] })];
  const state = dayState(goals, [
    { goalId: 'homework', date: WED, status: 'approved' },
    { goalId: 'piano', date: WED, status: 'skipped' },
  ], WED);
  assert.equal(state.total, 1);
  assert.equal(state.unlocked, true);
  assert.equal(goalAppliesOn(goals[1], '2026-12-30'), true); // next Wed still due
});

test('no goals due means no unlock banner state', () => {
  const state = dayState([goal('piano', { daysOfWeek: [1] })], [], WED);
  assert.equal(state.total, 0);
  assert.equal(state.unlocked, false);
});

test('defaults seed homework/math/reading/piano without duplicating', () => {
  assert.deepEqual(missingDefaults([]).map((d) => d.title),
    ['Homework', 'Math', 'Reading', 'Piano']);
  assert.deepEqual(missingDefaults([{ title: 'math' }, { title: 'Reading ' }]).map((d) => d.title),
    ['Homework', 'Piano']);
  assert.equal(daysLabel(goal('x')), 'Every day');
  assert.equal(daysLabel(goal('x', { daysOfWeek: [1, 3] })), 'Mon Wed');
});

test('migration is idempotent and seeds Ava/Amy defaults only when missing', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261223173000_family_goals_board.sql', import.meta.url), 'utf8');
  const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists days_of_week/);
  assert.match(sql, /add column if not exists status text not null default 'approved'/);
  assert.match(schema, /status text not null default 'approved'/);
  assert.match(sql, /lower\(k\.name\) in \('ava', 'amy'\)/);
  assert.match(sql, /not exists/);
  assert.match(sql, /on conflict \(id\) do nothing/);
});
