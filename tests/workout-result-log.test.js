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
  assert.match(agent, /functions\.invoke\('olt-score'/);
  assert.doesNotMatch(agent, /submit_result_log|answer_result_clarification/);
  assert.match(page, /data-score-read/);
  assert.match(page, /id="score-feedback"/);
});

test('day cards show only the selected date’s private entries above the plan', () => {
  const source = page.slice(page.indexOf('const esc ='), page.indexOf('function historyHtml'));
  const state = { enabled: true, logs: [
    { session_date: '2026-11-01', result_text: '5 rounds <90s', division: 'scaled', status: 'pending' },
    { session_date: '2026-11-01', result_text: '3 sets', division: 'rx', clarification_answer: '75 & 85', status: 'logged' },
  ] };
  const day = { date: '2026-11-01', label: 'Today', personal: true, title: 'Plan' };
  // Supply the same day list used by the tab strip.
  const show = new Function('window', 'logPromptHtml', source + 'return day => { data = {days:[day]}; return dayHtml(day); }')({ logState: state }, () => '');
  assert.match(show(day), /Scaled.*5 rounds &lt;90s.*Rx.*3 sets.*75 &amp; 85.*Plan/s);
  const next = { ...day, date: '2026-11-02', label: 'Tomorrow' };
  assert.doesNotMatch(show(next), /My result|5 rounds|3 sets/);
  state.logs.push({ session_date: next.date, result_text: 'Row', division: 'rx', status: 'failed' });
  assert.match(show(next), /Row.*sync failed/s);
  state.enabled = false;
  assert.doesNotMatch(show(day), /My result|5 rounds/);
});
