import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261222221500_workout_reservations.sql', import.meta.url), 'utf8');
const page = readFileSync(new URL('../public/workout/index.html', import.meta.url), 'utf8');
const agent = readFileSync(new URL('../src/workout-agent.js', import.meta.url), 'utf8');

const classTypeDefault = readFileSync(new URL('../supabase/migrations/20261222230500_workout_reservations_class_type_default.sql', import.meta.url), 'utf8');

test('reserve migration is CrossFit-only with rolling defaults', () => {
  assert.match(migration, /class_type = 'CrossFit'/);
  // Both inserts (user request + rolling default) must supply the
  // NOT NULL class_type column, and the column defaults to CrossFit.
  assert.equal(migration.match(/session_date, class_type, coach, source, join_waitlist\)/g)?.length, 2);
  assert.match(migration, /class_type text not null default 'CrossFit'/);
  assert.match(classTypeDefault, /alter column class_type set default 'CrossFit'/);
  assert.match(migration, /local_time' = '11:30'/);
  assert.match(migration, /local_time' = '08:30'/);
  assert.match(migration, /allow_reservations/);
  assert.match(migration, /workout_reservations_one_active_day/);
  assert.match(migration, /grant select \(id, payload, updated_at\) on public\.workout_schedule/);
});

test('reserve tab and picture-left tiles', () => {
  assert.match(page, /data-day="reserve"/);
  assert.match(page, /\.move \{ display: flex; flex-wrap: nowrap;/);
  assert.doesNotMatch(page, /\.move \{ flex-wrap:wrap; \}/);
  assert.match(agent, /request_reservation/);
  assert.match(agent, /cancel_reservation/);
  assert.match(page, /Skip this day/);
  assert.match(agent, /skip_reservation/);
});
