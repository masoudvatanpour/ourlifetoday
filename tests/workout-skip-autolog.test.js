import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const migration = read('supabase/migrations/20261224153000_workout_skip_autolog.sql');
const page = read('public/workout/index.html');
const agent = read('src/workout-agent.js');
const cli = read('scripts/agent/index.js');
const digest = token => createHash('sha256').update(token).digest('hex');
const token = () => 'olt_' + randomBytes(32).toString('hex');

test('skip migration is additive and documents the Muse skip-first contract', () => {
  assert.match(migration, /strictly additive/);
  assert.match(migration, /skipped_at/);
  assert.match(migration, /status_before_skip/);
  assert.match(migration, /withdraw_state/);
  assert.match(migration, /auto_logged/);
  assert.match(migration, /correction_needed/);
  assert.match(migration, /check_skipped_first/);
  assert.match(migration, /too late to withdraw/);
  assert.match(migration, /interval '30 minutes'/);
  assert.match(migration, /studio_access/);
  assert.match(migration, /workout_day_status/);
  assert.match(migration, /request_minute_calls>=12/);
  assert.doesNotMatch(migration, /delete from public\.workout_reservations/i);
  assert.doesNotMatch(migration, /drop table/i);
  assert.match(page, /Skip this day/);
  assert.match(page, /Undo skip/);
  assert.match(page, /too late to withdraw/);
  assert.match(page, /min-height:var\(--control-h, 44px\)/);
  assert.match(page, /prefers-reduced-motion:reduce/);
  assert.match(page, /\.skip-action, \.undo-skip/);
  assert.doesNotMatch(page, /\/games\/tokens\.css|\/games\/primitives\.css/);
  assert.match(agent, /skip_reservation/);
  assert.match(agent, /unskip_reservation/);
  assert.match(cli, /workout-day/);
  assert.match(cli, /check skipped FIRST/);
});

async function setup(t) {
  const db = new PGlite();
  t.after(() => db.close());
  const studio = randomUUID();
  const outsider = randomUUID();
  const muse = token();
  await db.exec(`
    create role authenticated; create role anon; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${studio}'), ('${outsider}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as
      $$select coalesce(nullif(current_setting('test.jwt',true),''),'{}')::jsonb$$;
    grant usage on schema auth to authenticated, anon;
    create table public.studio_access(user_id uuid primary key);
    insert into public.studio_access values ('${studio}');
    grant select on public.studio_access to authenticated;
  `);
  for (const file of [
    'supabase/migrations/202612170001_agent_bridge.sql',
    'supabase/migrations/20261222221500_workout_reservations.sql',
    'supabase/migrations/20261222230500_workout_reservations_class_type_default.sql',
    'supabase/migrations/20261223090000_workout_reservations_requeue.sql',
    'supabase/migrations/20261223140000_workout_result_logs.sql',
    'supabase/migrations/20261224153000_workout_skip_autolog.sql',
  ]) await db.exec(read(file));
  await db.exec(read('supabase/migrations/20261224153000_workout_skip_autolog.sql'));
  await db.exec(`
    delete from public.workout_result_logs where client_request_id = 'seed-2026-12-23';
    insert into agent_private.connections(owner_id, app, agent, fingerprint, allow_actions, allow_reservations, allow_result_logging)
    values ('${studio}', 'workout', 'muse', '${digest(muse)}', false, true, true);
  `);
  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  const asUser = async (uid, jwt = { app_metadata: { provider: 'google' } }) => {
    await db.exec(`reset role; set role authenticated; set test.uid = '${uid}'; set test.jwt = '${JSON.stringify(jwt)}';`);
  };
  const asWorker = async secret => {
    await db.exec(`reset role; set role anon; set request.headers = '${JSON.stringify({ 'x-agent-token': secret })}';`);
  };
  const rpc = async (name, args) => (await query(`select public.${name}($1::jsonb) as r`, [args]))[0].r;
  const worker = async (name, op, args = {}) => (await query(`select public.${name}($1,$2::jsonb) as r`, [op, args]))[0].r;
  const dayStatus = async (secret, date) => {
    await asWorker(secret);
    return (await query(`select public.workout_day_status($1::jsonb) as r, current_setting('response.status', true) as status`, [{ date }]))[0];
  };
  async function insertReservation({ owner = studio, date, startSql, endSql, status = 'booked', id = randomUUID() }) {
    await db.exec('reset role');
    await db.exec(`
      insert into public.workout_reservations
        (id, owner_id, client_request_id, session_start, session_end, session_date, class_type, source, status)
      values ('${id}', '${owner}', 'test-${id}', ${startSql}, ${endSql}, '${date}', 'CrossFit', 'user', '${status}');
    `);
    return id;
  }
  return { db, studio, outsider, muse, query, asUser, asWorker, rpc, worker, dayStatus, insertReservation };
}

test('skip keeps the reservation row and undo restores status before class start', async t => {
  const ctx = await setup(t);
  const date = '2026-12-28';
  const id = await ctx.insertReservation({
    date, startSql: "now() + interval '3 hours'", endSql: "now() + interval '4 hours'",
  });
  await ctx.asUser(ctx.studio);
  const skipped = await ctx.rpc('skip_reservation', { id });
  assert.equal(skipped.status, 'skipped');
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.withdraw_state, 'pending');
  const rows = await ctx.query('select id, status, skipped_at is not null as skipped from workout_reservations where id=$1', [id]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'skipped');
  const undone = await ctx.rpc('unskip_reservation', { id });
  assert.equal(undone.status, 'booked');
  assert.equal(undone.skipped, false);
  assert.equal(undone.withdraw_state, 'none');
  const restored = await ctx.query('select status, skipped_at, withdraw_state from workout_reservations where id=$1', [id]);
  assert.deepEqual(restored, [{ status: 'booked', skipped_at: null, withdraw_state: 'none' }]);
});

test('undo skip is rejected after class start', async t => {
  const ctx = await setup(t);
  const id = await ctx.insertReservation({
    date: '2026-12-24', startSql: "now() - interval '10 minutes'", endSql: "now() + interval '50 minutes'",
  });
  await ctx.asUser(ctx.studio);
  const skipped = await ctx.rpc('skip_reservation', { id });
  assert.equal(skipped.status, 'skipped');
  await assert.rejects(ctx.rpc('unskip_reservation', { id }), /invalid or stale operation/);
  const rows = await ctx.query('select status from workout_reservations where id=$1', [id]);
  assert.equal(rows[0].status, 'skipped');
});

test('late-cancel skip still marks skipped and surfaces too late to withdraw', async t => {
  const ctx = await setup(t);
  const id = await ctx.insertReservation({
    date: '2026-12-26', startSql: "now() + interval '10 minutes'", endSql: "now() + interval '70 minutes'",
  });
  await ctx.asUser(ctx.studio);
  const skipped = await ctx.rpc('skip_reservation', { id });
  assert.equal(skipped.status, 'skipped');
  assert.equal(skipped.too_late_to_withdraw, true);
  assert.equal(skipped.withdraw_state, 'too_late');
  const row = (await ctx.query('select status, withdraw_state, skipped_at is not null as kept from workout_reservations where id=$1', [id]))[0];
  assert.equal(row.status, 'skipped');
  assert.equal(row.withdraw_state, 'too_late');
  assert.equal(row.kept, true);
});

test('Muse day status returns skip-first contract fields', async t => {
  const ctx = await setup(t);
  const date = '2026-12-29';
  const id = await ctx.insertReservation({
    date, startSql: "timestamptz '2026-12-29 19:30:00+00'", endSql: "timestamptz '2026-12-29 20:30:00+00'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('skip_reservation', { id });
  const result = await ctx.dayStatus(ctx.muse, date);
  assert.equal(result.status === '429', false);
  const body = result.r;
  assert.equal(body.reserved, true);
  assert.equal(body.skipped, true);
  assert.ok(body.class_start);
  assert.ok(body.class_end);
  assert.equal(body.result_sent, false);
  assert.equal(body.pending_withdraw, true);
  assert.equal(body.auto_logged, false);
  assert.equal(body.check_skipped_first, true);
});

test('auto-log is blocked when result_sent or auto_logged; later real result flags correction and keeps mixed loads', async t => {
  const ctx = await setup(t);
  await ctx.db.exec('reset role');
  const date = (await ctx.query("select (current_date - 1)::text as d"))[0].d;
  await ctx.insertReservation({
    date, startSql: "now() - interval '2 hours'", endSql: "now() - interval '1 hour'",
  });
  await ctx.asWorker(ctx.muse);
  const first = await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: date });
  assert.equal(first.auto_logged, true);
  await assert.rejects(ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: date }), /invalid or stale operation/);

  const mixed = 'Deadlift 5x3 at 225/155 lb, then 12 min AMRAP: 95/65 lb thrusters and pull-ups, 8+7 rounds';
  await ctx.asUser(ctx.studio);
  const submitted = await ctx.rpc('submit_result_log', {
    session_date: date, division: 'rx', result_text: mixed, client_request_id: 'real-after-auto',
  });
  assert.equal(submitted.correction_needed, true);
  const stored = (await ctx.query('select division, result_text from workout_result_logs where client_request_id=$1', ['real-after-auto']))[0];
  assert.equal(stored.division, 'rx');
  assert.equal(stored.result_text, mixed);
  const status = await ctx.dayStatus(ctx.muse, date);
  assert.equal(status.r.result_sent, true);
  assert.equal(status.r.auto_logged, true);
  assert.equal(status.r.correction_needed, true);
  assert.equal(status.r.correction_division, 'rx');
  assert.equal(status.r.correction_result_text, mixed);
  assert.doesNotMatch(status.r.correction_result_text, /190|average/i);

  const other = (await ctx.query("select current_date::text as d"))[0].d;
  await ctx.insertReservation({
    date: other, startSql: "now() - interval '3 hours'", endSql: "now() - interval '2 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('submit_result_log', {
    session_date: other, division: 'scaled', result_text: 'Scaled 3 rounds, 53 lb KB', client_request_id: 'already-sent',
  });
  await ctx.asWorker(ctx.muse);
  await assert.rejects(ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: other }), /invalid or stale operation/);
});

test('non-Studio users and non-Studio worker owners are rejected', async t => {
  const ctx = await setup(t);
  const id = await ctx.insertReservation({
    date: '2026-12-27', startSql: "now() + interval '5 hours'", endSql: "now() + interval '6 hours'",
  });
  await ctx.asUser(ctx.outsider);
  await assert.rejects(ctx.rpc('skip_reservation', { id }), /sign in required/);
  await assert.rejects(ctx.rpc('unskip_reservation', { id }), /sign in required/);
  await ctx.asUser(ctx.studio, { app_metadata: { provider: 'email' } });
  await assert.rejects(ctx.rpc('skip_reservation', { id }), /sign in required/);

  const stranger = token();
  await ctx.db.exec('reset role');
  await ctx.db.exec(`
    insert into agent_private.connections(owner_id, app, agent, fingerprint, allow_actions, allow_reservations, allow_result_logging)
    values ('${ctx.outsider}', 'workout', 'muse', '${digest(stranger)}', false, true, true);
  `);
  const denied = await ctx.dayStatus(stranger, '2026-12-27');
  assert.equal(denied.status, '403');
  await ctx.asWorker(stranger);
  await assert.rejects(ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: '2026-12-27' }), /unauthorized/);
});

test('skipped reserved day blocks auto-log', async t => {
  const ctx = await setup(t);
  const date = '2026-12-25';
  const id = await ctx.insertReservation({
    date, startSql: "now() + interval '2 hours'", endSql: "now() + interval '3 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('skip_reservation', { id });
  await ctx.asWorker(ctx.muse);
  await assert.rejects(ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: date }), /invalid or stale operation/);
});
