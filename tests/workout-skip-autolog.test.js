import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const digest = token => createHash('sha256').update(token).digest('hex');
const token = () => 'olt_' + randomBytes(32).toString('hex');
const SKIP_MIGRATION = 'supabase/migrations/20261224230000_workout_skip_autolog.sql';

const BASE_MIGRATIONS = [
  'supabase/migrations/202612170001_agent_bridge.sql',
  'supabase/migrations/20261222221500_workout_reservations.sql',
  'supabase/migrations/20261222230500_workout_reservations_class_type_default.sql',
  'supabase/migrations/20261223090000_workout_reservations_requeue.sql',
  'supabase/migrations/20261223140000_workout_result_logs.sql',
];

// Equivalent of PR #54: rename worker bodies and install 12/min + 360/day wrappers.
const PR54_METERING_FIXTURE = `
do $$
begin
  if to_regprocedure('agent_private.workout_reserve_worker_metered_body(text,jsonb)') is null then
    alter function agent_private.workout_reserve_worker(text,jsonb) rename to workout_reserve_worker_metered_body;
  end if;
  if to_regprocedure('agent_private.workout_log_worker_metered_body(text,jsonb)') is null then
    alter function agent_private.workout_log_worker(text,jsonb) rename to workout_log_worker_metered_body;
  end if;
end $$;
revoke all on function agent_private.workout_reserve_worker_metered_body(text,jsonb) from public,anon,authenticated,service_role;
revoke all on function agent_private.workout_log_worker_metered_body(text,jsonb) from public,anon,authenticated,service_role;

create or replace function agent_private.workout_reserve_worker(op text,args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  bucket timestamptz := date_trunc('minute',now());
  today date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then
    return agent_private.request_error(401,'unauthorized');
  end if;
  select * into c from agent_private.connections
    where fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now()
    for update;
  if not found then return agent_private.request_error(401,'unauthorized'); end if;
  if c.request_day=today and c.request_day_calls>=360 then
    return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
  end if;
  if c.request_minute=bucket and c.request_minute_calls>=12 then
    return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
  end if;
  update agent_private.connections set
    request_minute=bucket, request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
    request_day=today, request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
    last_used=now() where id=c.id;
  begin
    return agent_private.workout_reserve_worker_metered_body(op,args);
  exception when raise_exception then
    if sqlerrm in ('unauthorized','action denied') then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm = 'invalid or stale operation' then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
grant execute on function agent_private.workout_reserve_worker(text,jsonb) to anon;

create or replace function agent_private.workout_log_worker(op text,args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  bucket timestamptz := date_trunc('minute',now());
  today date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then
    return agent_private.request_error(401,'unauthorized');
  end if;
  select * into c from agent_private.connections
    where fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now()
    for update;
  if not found then return agent_private.request_error(401,'unauthorized'); end if;
  if c.request_day=today and c.request_day_calls>=360 then
    return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
  end if;
  if c.request_minute=bucket and c.request_minute_calls>=12 then
    return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
  end if;
  update agent_private.connections set
    request_minute=bucket, request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
    request_day=today, request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
    last_used=now() where id=c.id;
  begin
    return agent_private.workout_log_worker_metered_body(op,args);
  exception when raise_exception then
    if sqlerrm in ('unauthorized','action denied') then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm = 'invalid or stale operation' then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
grant execute on function agent_private.workout_log_worker(text,jsonb) to anon;
`;

async function setup(t, { withPr54 = false } = {}) {
  const db = new PGlite();
  t.after(() => db.close());
  const studio = randomUUID();
  const otherStudio = randomUUID();
  const outsider = randomUUID();
  const muse = token();
  await db.exec(`
    create role authenticated; create role anon; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${studio}'), ('${otherStudio}'), ('${outsider}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as
      $$select coalesce(nullif(current_setting('test.jwt',true),''),'{}')::jsonb$$;
    grant usage on schema auth to authenticated, anon;
    create table public.studio_access(user_id uuid primary key);
    insert into public.studio_access values ('${studio}'), ('${otherStudio}');
    grant select on public.studio_access to authenticated;
  `);
  for (const file of BASE_MIGRATIONS) await db.exec(read(file));
  await db.exec(`
    alter table agent_private.connections
      add column if not exists last_used timestamptz,
      add column if not exists request_minute timestamptz,
      add column if not exists request_minute_calls integer not null default 0,
      add column if not exists request_day date,
      add column if not exists request_day_calls integer not null default 0;
  `);
  await db.exec(read(SKIP_MIGRATION).includes('retry_seconds') ? `
    create or replace function agent_private.retry_seconds(daily boolean)
    returns integer language sql stable set search_path = '' as $$
      select greatest(1,ceil(extract(epoch from
        (case when daily then (((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC')
          else date_trunc('minute',now())+interval '1 minute' end - now())))::integer)
    $$;
    create or replace function agent_private.request_error(status_code integer, reason text, retry_seconds integer default null)
    returns jsonb language plpgsql set search_path = '' as $$
    begin
      perform set_config('response.status', status_code::text, true);
      if retry_seconds is not null then
        perform set_config('response.headers',jsonb_build_array(jsonb_build_object('Retry-After',retry_seconds::text))::text,true);
      end if;
      return jsonb_build_object('error',reason);
    end $$;
  ` : '');
  if (withPr54) await db.exec(PR54_METERING_FIXTURE);
  await db.exec(read(SKIP_MIGRATION));
  await db.exec(read(SKIP_MIGRATION));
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
  const worker = async (name, op, args = {}) => {
    const row = (await query(
      `select public.${name}($1,$2::jsonb) as r, current_setting('response.status', true) as status`,
      [op, args],
    ))[0];
    return row;
  };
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
  return { db, studio, otherStudio, outsider, muse, query, asUser, asWorker, rpc, worker, dayStatus, insertReservation };
}

function assertWorkerOk(row) {
  assert.equal(row.status === '400' || row.status === '403' || row.status === '429', false, JSON.stringify(row));
  assert.equal(row.r?.error, undefined);
}

function assertWorkerRejected(row) {
  assert.ok(['400', '403'].includes(row.status) || row.r?.error, JSON.stringify(row));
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

test('pending withdraw becomes too late once the 30-minute window opens', async t => {
  const ctx = await setup(t);
  const date = '2026-12-29';
  const id = await ctx.insertReservation({
    date, startSql: "now() + interval '3 hours'", endSql: "now() + interval '4 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('skip_reservation', { id });
  await ctx.db.exec('reset role');
  await ctx.db.exec(`update workout_reservations set session_start = now() + interval '10 minutes' where id='${id}'`);
  const result = await ctx.dayStatus(ctx.muse, date);
  assert.equal(result.r.skipped, true);
  assert.equal(result.r.pending_withdraw, false);
  assert.equal(result.r.too_late_to_withdraw, true);
  await ctx.asWorker(ctx.muse);
  const claimed = await ctx.worker('workout_reserve_worker', 'claim');
  assert.equal(claimed.r, null);
});

test('Muse day status returns skip-first contract fields', async t => {
  const ctx = await setup(t);
  const date = (await ctx.query("select (current_date + 1)::text as d"))[0].d;
  const id = await ctx.insertReservation({
    date, startSql: "current_date + interval '36 hours'", endSql: "current_date + interval '37 hours'",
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

test('auto-log retry is deduped; result_sent still blocks; later real result flags correction and keeps mixed loads', async t => {
  const ctx = await setup(t);
  await ctx.db.exec('reset role');
  const date = (await ctx.query("select (current_date - 1)::text as d"))[0].d;
  await ctx.insertReservation({
    date, startSql: "now() - interval '2 hours'", endSql: "now() - interval '1 hour'",
  });
  await ctx.asWorker(ctx.muse);
  const first = await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: date });
  assertWorkerOk(first);
  assert.equal(first.r.auto_logged, true);
  const retry = await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: date });
  assertWorkerOk(retry);
  assert.equal(retry.r.deduped, true);
  assert.equal(retry.r.auto_logged, true);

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

  await ctx.asWorker(ctx.muse);
  const cleared = await ctx.worker('workout_log_worker', 'mark_correction_done', { session_date: date });
  assertWorkerOk(cleared);
  const after = await ctx.dayStatus(ctx.muse, date);
  assert.equal(after.r.correction_needed, false);

  const other = (await ctx.query("select current_date::text as d"))[0].d;
  await ctx.insertReservation({
    date: other, startSql: "now() - interval '3 hours'", endSql: "now() - interval '2 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('submit_result_log', {
    session_date: other, division: 'scaled', result_text: 'Scaled 3 rounds, 53 lb KB', client_request_id: 'already-sent',
  });
  await ctx.asWorker(ctx.muse);
  assertWorkerRejected(await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: other }));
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
  assertWorkerRejected(await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: '2026-12-27' }));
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
  assertWorkerRejected(await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: date }));
});

test('skip_withdraw claim/complete keeps the skipped row and undo after withdraw re-enrolls', async t => {
  const ctx = await setup(t);
  const date = '2026-12-28';
  const id = await ctx.insertReservation({
    date, startSql: "now() + interval '3 hours'", endSql: "now() + interval '4 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('skip_reservation', { id });
  await ctx.asWorker(ctx.muse);
  const claimed = await ctx.worker('workout_reserve_worker', 'claim');
  assertWorkerOk(claimed);
  assert.equal(claimed.r.kind, 'skip_withdraw');
  assert.equal(claimed.r.skipped, true);
  assert.equal(claimed.r.id, id);
  const done = await ctx.worker('workout_reserve_worker', 'complete', {
    id, lease: claimed.r.lease, status: 'withdrawn',
  });
  assertWorkerOk(done);
  await ctx.db.exec('reset role');
  const row = (await ctx.query('select status, withdraw_state from workout_reservations where id=$1', [id]))[0];
  assert.equal(row.status, 'skipped');
  assert.equal(row.withdraw_state, 'withdrawn');
  await ctx.asUser(ctx.studio);
  const undone = await ctx.rpc('unskip_reservation', { id });
  assert.equal(undone.status, 'requested');
  assert.equal(undone.reenrolled, true);
});

test('double-skip is deduped and undo-when-not-skipped is rejected', async t => {
  const ctx = await setup(t);
  const id = await ctx.insertReservation({
    date: '2026-12-28', startSql: "now() + interval '3 hours'", endSql: "now() + interval '4 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('skip_reservation', { id });
  const again = await ctx.rpc('skip_reservation', { id });
  assert.equal(again.deduped, true);
  assert.equal(again.status, 'skipped');
  await ctx.rpc('unskip_reservation', { id });
  await assert.rejects(ctx.rpc('unskip_reservation', { id }), /invalid or stale operation/);
});

test('cross-owner skip is rejected', async t => {
  const ctx = await setup(t);
  const id = await ctx.insertReservation({
    date: '2026-12-28', startSql: "now() + interval '3 hours'", endSql: "now() + interval '4 hours'",
  });
  await ctx.asUser(ctx.otherStudio);
  await assert.rejects(ctx.rpc('skip_reservation', { id }), /invalid or stale operation/);
  await ctx.db.exec('reset role');
  const row = (await ctx.query('select status from workout_reservations where id=$1', [id]))[0];
  assert.equal(row.status, 'booked');
});

test('workout_day_status is rate limited at 12 calls per minute', async t => {
  const ctx = await setup(t);
  // Minute budget is a calendar-minute bucket: if the minute rolls over
  // during the 12 calls, the budget legitimately resets, so retry in a
  // fresh bucket instead of flaking. A non-429 within one minute fails.
  const minute = async () => (await ctx.query("select date_trunc('minute',now())::text as m"))[0].m;
  for (let attempt = 0; ; attempt++) {
    await ctx.db.exec('reset role; update agent_private.connections set request_minute=null, request_minute_calls=0');
    const start = await minute();
    for (let i = 0; i < 12; i++) {
      const ok = await ctx.dayStatus(ctx.muse, '2026-12-28');
      assert.notEqual(ok.status, '429');
    }
    const limited = await ctx.dayStatus(ctx.muse, '2026-12-28');
    if (limited.status === '429') break;
    assert.notEqual(await minute(), start, 'day_status not limited within the same minute bucket');
    assert.ok(attempt < 3, 'minute bucket kept rolling over');
  }
});

test('PR #54 metering wrappers keep skip_withdraw, mark_auto_logged and 12/min limits', async t => {
  const ctx = await setup(t, { withPr54: true });
  const date = (await ctx.query("select (now() + interval '3 hours')::date::text as d"))[0].d;
  const id = await ctx.insertReservation({
    date, startSql: "now() + interval '3 hours'", endSql: "now() + interval '4 hours'",
  });
  await ctx.asUser(ctx.studio);
  await ctx.rpc('skip_reservation', { id });
  await ctx.asWorker(ctx.muse);
  const claimed = await ctx.worker('workout_reserve_worker', 'claim');
  assertWorkerOk(claimed);
  assert.equal(claimed.r.kind, 'skip_withdraw');
  const done = await ctx.worker('workout_reserve_worker', 'complete', {
    id, lease: claimed.r.lease, status: 'withdrawn',
  });
  assertWorkerOk(done);

  await ctx.db.exec('reset role');
  const autoDate = (await ctx.query("select (current_date - 1)::text as d"))[0].d;
  await ctx.insertReservation({
    date: autoDate, startSql: "now() - interval '2 hours'", endSql: "now() - interval '1 hour'",
  });
  await ctx.asWorker(ctx.muse);
  const logged = await ctx.worker('workout_log_worker', 'mark_auto_logged', { session_date: autoDate });
  assertWorkerOk(logged);
  assert.equal(logged.r.auto_logged, true);

  await ctx.db.exec("reset role; update agent_private.connections set request_minute_calls=12, request_minute=date_trunc('minute',now())");
  await ctx.asWorker(ctx.muse);
  const limited = await ctx.worker('workout_reserve_worker', 'claim');
  assert.equal(limited.status, '429');
  const body = (await ctx.query(`select pg_get_functiondef('agent_private.workout_reserve_worker(text,jsonb)'::regprocedure) as def`))[0].def;
  assert.match(body, /workout_reserve_worker_metered_body/);
  const logBody = (await ctx.query(`select pg_get_functiondef('agent_private.workout_log_worker_metered_body(text,jsonb)'::regprocedure) as def`))[0].def;
  assert.match(logBody, /mark_auto_logged/);
});

test('reschedule holds one replacement until a verified cancellation, including an earlier target', async t => {
  const c = await setup(t);
  await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
  const run = (op, args) => c.worker('workout_reserve_worker', op, args);
  for (const outcome of ['cancelled','failed','late']) {
    const start = new Date(Date.now() + (outcome === 'cancelled' ? 48 : outcome === 'failed' ? 72 : 96)*3600000);
    const date = start.toISOString().slice(0,10);
    const old = await c.insertReservation({date, startSql: "now()+interval '5 days'", endSql: "now()+interval '121 hours'"});
    const session = {date, starts_at:start.toISOString(), ends_at:new Date(+start+3600000).toISOString(),class_type:'CrossFit'};
    await c.query("insert into workout_schedule(id,payload) values(1,$1) on conflict(id) do update set payload=excluded.payload",[{sessions:[session]}]);
    await c.asUser(c.outsider);
    await assert.rejects(c.rpc('request_reservation',session),/sign in required/);
    await c.asUser(c.studio);
    const request = {...session,client_request_id:randomUUID()};
    const result = await c.rpc('request_reservation',request);
    assert.equal(result.status,'awaiting_cancel');
    assert.equal((await c.rpc('request_reservation',request)).id,result.id);
    assert.equal((await c.rpc('request_reservation',session)).id,result.id);
    await c.asUser(c.otherStudio);
    assert.equal((await c.query('select id from workout_reservations where id=$1',[result.id])).length,0);
    if (outcome==='late') {
      await c.db.exec('reset role');
      await c.query("update workout_reservations set session_start=now()+interval '20 minutes',session_end=now()+interval '80 minutes' where id=$1",[old]);
      await c.asWorker(c.muse);
      assert.equal((await run('claim')).r,null);
      continue;
    }
    await c.asWorker(c.muse);
    const first = (await run('claim')).r;
    assert.equal(first.id,old);
    assert.equal(first.status,'cancel_requested');
    assert.equal((await run('claim')).r,null);
    assertWorkerOk(await run('complete',{id:old,lease:first.lease,status:outcome}));
    const second = (await run('claim')).r;
    if (outcome==='failed') {
      assert.equal(second,null);
    } else {
      assert.equal(second.id,result.id);
      assertWorkerOk(await run('complete',{id:second.id,lease:second.lease,status:'booked'}));
      assert.equal((await c.dayStatus(c.muse,date)).r.reserved,true);
    }
  }
});

test('one bus routes reservation, log and Ask, isolates owners and rejects replay after revocation', async t => {
  const c=await setup(t);
  await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
  await c.db.exec(`
    alter function agent_private.worker(text,jsonb) rename to worker_metered_body;
    alter table studio_access add column studio_role text default 'owner';
    create schema realtime;
    create table realtime.pings(data jsonb, event text, topic text);
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as
    $$insert into realtime.pings values ($1,$2,$3)$$;
  `);
  await c.db.exec(read('supabase/migrations/20261228224035_agent_bus.sql'));
  await c.db.exec(read('supabase/migrations/20261228224131_agent_bus_priority.sql'));
  const call=async(op,args={})=>(await c.worker('agent_bus',op,args)).r;
  await c.asWorker(c.muse);
  assert.match((await call('open')).topic,/^olt-/);
  assert.equal(await call('peek'),null);
  const id=await c.insertReservation({date:'2031-01-01',startSql:"now()+interval '3 hours'",endSql:"now()+interval '4 hours'",status:'requested'});
  assert.deepEqual(await c.query('select data,event from realtime.pings'),[{data:{},event:'wake'}]);
  await c.asUser(c.otherStudio);
  assert.equal((await c.query('select * from agent_bus_ticks')).length,0);
  await c.asUser(c.studio);
  assert.equal((await c.query('select agent_bus_health() h'))[0].h.events[0].state,'queued');
  await c.asWorker(c.muse);
  assert.equal((await call('peek')).kind,'reserve');
  const first=await call('claim');
  assert.equal(first.job.id,id);
  assert.equal(await call('claim'),null);
  const reply={kind:'reserve',id,lease:first.job.lease,status:'booked'};
  assert.ok((await call('complete',{...reply,lease:randomUUID()})).error);
  assert.ok((await call('complete',reply)).ok);
  assert.ok((await call('complete',reply)).duplicate);
  await c.db.exec(`reset role;
    update agent_private.connections set request_minute_calls=0;
    insert into agent_requests(connection_id,owner_id,app,agent,question)
      select id,owner_id,app,agent,'sample' from agent_private.connections;
    insert into workout_result_logs(owner_id,client_request_id,session_date,division,result_text)
      select owner_id,'sample',current_date,'scaled','sample' from agent_private.connections;`);
  await c.asWorker(c.muse);
  const seen=[];
  for(let i=0;i<2;i++){
    const {kind,job}=await call('claim');
    seen.push(kind);
    assert.ok((await call('complete',{kind,id:job.id,lease:job.lease,...(kind==='ask'?{answer:'ok'}:{status:'logged'})})).ok);
  }
  assert.deepEqual(seen.sort(),['ask','result']);
  await c.db.exec('reset role; delete from agent_private.connections');
  await c.asWorker(c.muse);
  assert.ok((await call('peek')).error);
});

test('bus safely releases a replacement, fences leases, and stops after three abandoned claims',async t=>{
  const c=await setup(t);
  await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
  await c.db.exec(`
    alter table studio_access add column studio_role text default 'owner';
    create schema realtime;
    create function realtime.send(jsonb,text,text,boolean) returns void language plpgsql as
    $$begin raise exception 'offline'; end$$;
  `);
  const date='2031-03-04';
  const old=await c.insertReservation({date,startSql:"now()+interval '3 hours'",endSql:"now()+interval '4 hours'"});
  await c.db.exec(read('supabase/migrations/20261228224035_agent_bus.sql'));
  await c.db.exec(read('supabase/migrations/20261228224131_agent_bus_priority.sql'));
  const call=async(op,args={})=>(await c.worker('agent_bus',op,args)).r;
  await c.asWorker(c.muse);
  await call('open');
  await c.db.exec('reset role');
  const s={date,starts_at:new Date(Date.now()+9*3600000).toISOString(),ends_at:new Date(Date.now()+10*3600000).toISOString(),class_type:'CrossFit'};
  await c.query('insert into workout_schedule(id,payload) values(1,$1)',[{sessions:[s]}]);
  await c.asUser(c.studio);
  const replacement=await c.rpc('request_reservation',s);
  assert.ok((await c.query('select agent_bus_health() h'))[0].h.routes[0].error);
  await c.asWorker(c.muse);
  const a=await call('claim');
  assert.equal(a.job.id,old);
  assert.equal(await call('claim'),null);
  assert.ok((await call('complete',{kind:a.kind,id:old,lease:a.job.lease,status:'cancelled'})).result.claim_again);
  let previous;
  for(let i=1;i<=3;i++){
    const b=await call('claim');
    assert.equal(b.attempt,i);
    assert.equal(b.job.id,replacement.id);
    if(previous)assert.ok((await call('complete',{...previous,status:'booked'})).error);
    previous={kind:b.kind,id:b.job.id,lease:b.job.lease};
    await c.db.exec("reset role; update workout_reservations set leased_until=now()-interval '1 second' where lease is not null");
    await c.asWorker(c.muse);
  }
  assert.equal(await call('claim'),null);
  await c.asUser(c.studio);
  assert.ok((await c.query('select agent_bus_health() h'))[0].h.events.some(x=>x.state==='stopped'));
});

test('native reservation executor is owner-bound, never leases Ask, fences the provider effect and hands off safely',async t=>{
  const c=await setup(t);
  await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
  await c.db.exec(`
    alter table studio_access add column studio_role text default 'builder';
    update studio_access set studio_role='owner' where user_id='${c.studio}';
    create schema realtime;
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$select null::void$$;
    create schema net; create table net.wakes(nonce text);
    create function net.http_post(url text,body jsonb,headers jsonb,timeout_milliseconds int) returns void language sql as
      $$insert into net.wakes values(headers->>'x-olt-wake')$$;
  `);
  await c.db.exec(read('supabase/migrations/20261228224035_agent_bus.sql'));
  await c.db.exec(read('supabase/migrations/20261228233753_pushpress_executor.sql'));
  const call=async(op,a={})=>(await c.query('select public.olt_pp_control($1,$2::jsonb) x',[op,a]))[0].x;
  const owner={user:c.studio,origin:'https://abcdefghijklmnopqrst.supabase.co'};
  await c.asUser(c.studio);
  await assert.rejects(call('register',owner),/permission denied/);
  await c.asUser(c.otherStudio);
  await assert.rejects(call('status',owner),/permission denied/);
  await c.db.exec('reset role; set role service_role');
  await assert.rejects(call('register',{...owner,user:c.otherStudio}),/denied/);
  assert.equal((await call('register',owner)).mode,'read');
  await assert.rejects(call('enable',owner),/check first/);
  const session=await call('check',owner);
  const binding='sample';
  await call('health',{...session,binding,expires:new Date(Date.now()+86400000).toISOString(),ms:250,calls:4});
  const id=await c.insertReservation({date:'2030-12-31',startSql:"now()+interval '5 hours'",endSql:"now()+interval '6 hours'",status:'requested'});
  assert.equal((await c.query('select * from net.wakes')).length,0);
  await c.db.exec("insert into agent_requests(connection_id,owner_id,app,agent,question) select id,owner_id,app,agent,'sample' from agent_private.connections where agent='muse'");
  await call('enable',{...owner,binding});
  const [wake]=await c.query('select * from net.wakes');
  const run=await call('start',wake);
  await assert.rejects(call('start',wake),/denied/);
  const job=await call('claim',run);
  assert.equal(job.id,id);
  assert.equal(await call('claim',run),null);
  await c.asWorker(c.muse);
  assert.equal((await c.worker('workout_reserve_worker','claim')).r,null);
  await c.db.exec('reset role');
  const details={run:run.run,id,lease:job.lease,expected:job.status};
  assert.equal(await call('fence',details),true);
  assert.equal(await call('fence',details),false);
  assert.equal((await call('finish',{...details,outcome:'booked',reason:'verified',calls:7,ms:800})).outcome,'booked');
  await assert.rejects(call('finish',{...details,outcome:'booked'}),/stale/);
  assert.equal((await call('status',owner)).history[0].outcome,'booked');
  await call('disable',owner);
  assert.equal((await call('status',owner)).mode,'off');
  await assert.rejects(call('claim',run),/inactive/);
  await c.asWorker(c.muse);
  assert.equal((await c.worker('agent_worker','claim')).r.question,'sample');
});

test('late cancellation requires explicit confirmation for the individual reservation',async t=>{
 const c=await setup(t);
 await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
 const migration=read('supabase/migrations/20261229060000_workout_cancel_confirmation.sql');
 await c.db.exec(migration.split('CREATE OR REPLACE FUNCTION public.olt_pp_control')[0]);
 const id=await c.insertReservation({date:'2031-01-02',startSql:"now()+interval '20 minutes'",endSql:"now()+interval '80 minutes'"});
 await c.asUser(c.studio);
 await assert.rejects(c.rpc('cancel_reservation',{id}),/late cancellation confirmation required/);
 await assert.rejects(c.rpc('cancel_reservation',{id,accept_late_cancel:'true'}),/late cancellation confirmation required/);
 assert.equal((await c.rpc('cancel_reservation',{id,accept_late_cancel:true})).status,'cancel_requested');
 await c.db.exec('reset role');
 assert.equal((await c.query('select late_cancel_accepted from workout_reservations where id=$1',[id]))[0].late_cancel_accepted,true);
});

test('owner can defer Ask and recover a stopped request once, with backoff and no leaked content',async t=>{
 const c=await setup(t);
 await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
 await c.db.exec(`
  alter function agent_private.worker(text,jsonb) rename to worker_metered_body;
  alter table studio_access add column studio_role text default 'builder';
  update studio_access set studio_role='owner' where user_id='${c.studio}';
  create schema realtime;
  create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$select null::void$$;
 `);
 await c.db.exec(read('supabase/migrations/20261228224035_agent_bus.sql'));
 await c.db.exec(read('supabase/migrations/20261228224131_agent_bus_priority.sql'));
 await c.db.exec(read('supabase/migrations/20261229144807_bus_operations.sql'));
 await c.db.exec("insert into agent_requests(connection_id,owner_id,app,agent,question) select id,owner_id,app,agent,'private question' from agent_private.connections");
 const control=async(action='status',id=null)=>(await c.query('select agent_bus_control($1,$2) as v',[action,id]))[0].v;
 const claim=async()=> (await c.worker('agent_bus','claim',{})).r;
 await c.asUser(c.otherStudio);
 await assert.rejects(control(),/unauthorized/);
 await c.asUser(c.studio);
 const snapshot=await control();
 assert.ok(!JSON.stringify(snapshot).includes('private question'));
 const {id}=snapshot.events[0];
 await assert.rejects(control('delay',randomUUID()),/unavailable/);
 assert.equal((await control('delay',id)).events[0].state,'scheduled');
 await c.asWorker(c.muse);
 assert.equal(await claim(),null);
 await c.asUser(c.studio);
 await control('release',id);
 for(let i=1;i<=3;i++){
   await c.asWorker(c.muse);
   assert.equal((await claim()).attempt,i);
   await c.asUser(c.studio);
   await assert.rejects(control('replay',id),/unavailable/);
   await c.db.exec("reset role; update agent_requests set leased_until=now()-interval '1 second'");
   await c.asWorker(c.muse);
   assert.equal(await claim(),null);
   await c.asUser(c.studio);
   assert.equal((await control()).events[0].state,i===3?'stopped':'backoff');
   await c.db.exec("reset role; update agent_requests set leased_until=now()-interval '3 minutes'");
 }
 await c.asUser(c.studio);
 assert.equal((await control('replay',id)).events[0].state,'queued');
 await assert.rejects(control('replay',id),/unavailable/);
 await c.asWorker(c.muse);
 assert.equal((await claim()).attempt,1);
 await c.db.exec("reset role; update agent_requests set leased_until=now()-interval '3 minutes'; update agent_private.bus_events set attempts=3");
 await c.asUser(c.studio);
 await assert.rejects(control('replay',id),/unavailable/);
});

test('platform services isolate alerts, schedule reminders and results, and destroy paired vault entries',async t=>{
 const c=await setup(t);
 await c.db.exec(read('supabase/migrations/20261228204500_workout_reschedule.sql'));
 await c.db.exec(`
  alter table studio_access add column studio_role text default 'builder';
  update studio_access set studio_role='owner' where user_id='${c.studio}';
  create schema realtime;
  create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$select null::void$$;
  create schema net;
  create function net.http_post(url text,body jsonb,headers jsonb,timeout_milliseconds int) returns void language sql as $$select null::void$$;
  create schema cron;
  create function cron.schedule(text,text,text) returns void language sql as $$select null::void$$;
  create schema vault;
  create table vault.secrets(id uuid primary key default gen_random_uuid(), test_value text);
  create view vault.decrypted_secrets as select id,test_value as decrypted_secret from vault.secrets;
  create function vault.create_secret(text) returns uuid language sql as $$insert into vault.secrets(test_value) values($1) returning id$$;
  create table workout_settings(enabled boolean);
  grant select on workout_settings to authenticated;
 `);
 for(const f of ['20261218162000_rental_workspace','20261218172000_personal_reminders','20261219220950_library_tracker','20261221213856_benefits_hub',
 '20261228224035_agent_bus','20261228233753_pushpress_executor','20261229144807_bus_operations','20261229162330_platform_services'])
   await c.db.exec(read('supabase/migrations/'+f+'.sql'));
 const [result]=await c.query("insert into workout_result_logs(owner_id,client_request_id,session_date,division,result_text) values($1,'demo',current_date,'scaled','demo') returning id",[c.studio]);
 await c.asUser(c.studio);
 const move=async(kind,mins)=>c.query('select agent_bus_schedule($1,$2,$3)',[kind,result.id,mins]);
 await assert.rejects(move('reserve',15),/denied/);
 await move('result',240);
 await c.asWorker(c.muse);
 assert.equal((await c.worker('agent_bus','claim',{})).r,null);
 await c.asUser(c.studio);
 await move('result',0);
 await c.asWorker(c.muse);
 assert.equal((await c.worker('agent_bus','claim',{})).r.kind,'result');
 await c.asUser(c.studio);
 await assert.rejects(move('result',15),/unavailable/);
 const schedule=async(op,args={})=>(await c.query('select reminder_schedule($1,$2::jsonb) x',[op,args]))[0].x;
 const start=(await c.query("select to_char((now() at time zone 'America/Los_Angeles')+interval '1 hour','YYYY-MM-DD\"T\"HH24:MI') v"))[0].v;
 const [row]=await schedule('create',{title:'example',start,cadence:'weekly'});
 await c.asUser(c.otherStudio);
 assert.deepEqual(await schedule('list'),[]);
 await assert.rejects(schedule('cancel',{id:row.id}),/unavailable/);
 await c.db.exec("reset role; update agent_private.reminder_schedules set local_start=local_start-interval '2 hours'; select agent_private.run_reminder_schedules(); update agent_private.reminder_schedules set local_start=local_start-interval '7 days'; select agent_private.run_reminder_schedules()");
 const feed=async()=>(await c.query('select notification_feed() f'))[0].f;
 await c.asUser(c.otherStudio);
 assert.deepEqual(await feed(),[]);
 await c.asUser(c.studio);
 const [alert]=await feed();
 assert.equal(alert.total,1);
 assert.equal(alert.category,'reminders');
 assert.ok(!JSON.stringify(alert).includes('example'));
 await c.query("insert into notification_marks(category,revision,muted_until) values('reminders',$1,null) on conflict(owner_id,category) do update set revision=excluded.revision",[alert.revision]);
 assert.equal((await feed())[0].seen,true);
 assert.deepEqual(await schedule('cancel',{id:row.id}),[]);
 const secret=async(op,actor=c.studio,token=null)=>(await c.query('select olt_pushpress_credential($1,$2,null,$3) s',[op,actor,token]))[0].s;
 await assert.rejects(secret('resolve'),/permission denied/);
 await c.db.exec('reset role;set role service_role');
 await assert.rejects(secret('resolve',c.otherStudio),/denied/);
 const control=async(op,args={})=>(await c.query('select olt_pp_control($1,$2::jsonb) r',[op,{user:c.studio,...args}]))[0].r;
 await control('register',{origin:'https://abcdefghijklmnopqrst.supabase.co'});
 const run=await control('check');
 await control('health',{...run,binding:digest('example123'),expires:new Date(Date.now()+86400000).toISOString(),ms:250,calls:4});
 await assert.rejects(secret('import',c.studio,'wrongvalue'),/check first/);
 assert.deepEqual(await secret('import',c.studio,'example123'),{source:'vault'});
 assert.equal((await secret('resolve')).credential,'example123');
 await control('disable');
 await c.db.exec('reset role');
 assert.deepEqual(await c.query('select id from vault.secrets'),[]);
});
