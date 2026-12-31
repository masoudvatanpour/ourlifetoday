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
});

test('reservation cards keep the last time until a change completes',async()=>{
  const {runInNewContext}=await import('node:vm');
  const date='2031-01-02', old={id:'demo',session_date:date,status:'booked',session_start:date+'T11:30:00-08:00'};
  const current={...old};
  const st={checkedAt:new Date(),sessions:[{date,starts_at:old.session_start,time_label:'11:30 AM'}],reservations:[current],lastConfirmed:{[date]:old}};
  const render=runInNewContext(page.slice(page.indexOf('function canUndoSkip'),page.indexOf('function logPromptHtml'))+';reserveHtml',{window:{reserveState:st},tabsHtml:()=>'',esc:String});
  const original=render();
  assert.match(original,/reserve-actions/);
  for(const status of ['cancel_requested','requested','booking']){
    current.status=status;
    current.session_start=date+'T17:30:00-08:00';
    current.detail='Cancellation claimed by worker';
    const html=render();
    assert.match(html,/role="status">11:30 AM/);
    assert.doesNotMatch(html,/queued|claimed|waiting for cancellation|5:30 PM/i);
  }
  current.status='booked';
  assert.match(render(),/role="status">5:30 PM/);
});
