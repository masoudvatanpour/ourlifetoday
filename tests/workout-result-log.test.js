import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261223140000_workout_result_logs.sql', import.meta.url), 'utf8');
const page = readFileSync(new URL('../public/workout/index.html', import.meta.url), 'utf8');
const agent = readFileSync(new URL('../src/workout-agent.js', import.meta.url), 'utf8');

test('result log migration: queue, clarification, records, grants', () => {
  assert.match(migration, /allow_result_logging/);
  assert.match(migration, /needs_clarification/);
  assert.match(migration, /workout_personal_records/);
  assert.match(migration, /'snatch', 100/);
  assert.match(migration, /\[Masoud's Muse\] /);
  // Grants include WHERE/filter columns (owner_id, status, session_date).
  assert.match(migration, /grant select \(id, owner_id, client_request_id, session_date/);
  // Every insert supplies NOT NULL columns explicitly.
  assert.match(migration, /\(owner_id, client_request_id, session_date, session_start, division, result_text\)/);
  assert.match(migration, /\(owner_id, movement, record_lb, note, recorded_on\)/);
});

test('log tab, prompt timing, keyboard dictation, Rx/scaled', () => {
  assert.match(page, /data-day="log"/);
  assert.match(page, /90\*60000/);
  assert.doesNotMatch(page, /SpeechRecognition|data-log-mic/);
  assert.match(page, /keyboard mic/);
  assert.match(page, /<option value="rx">Rx<\/option>/);
  assert.match(page, /My 1RMs/);
  assert.match(agent, /submit_result_log/);
  assert.match(agent, /answer_result_clarification/);
  assert.match(page, /Skip this day/);
  assert.match(page, /Undo skip/);
});
