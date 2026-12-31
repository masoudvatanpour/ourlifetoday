import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('yearly goals stay owner-scoped, log atomically, and reject another account', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const alice = randomUUID(), bob = randomUUID();
  await db.exec(`
    create role authenticated; create role anon; create role service_role;
    create schema auth; create schema agent_private;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
    grant usage on schema auth to authenticated;
    create table public.widget_connections (
      owner_id uuid primary key,
      fingerprint text,
      scopes text[] not null check (cardinality(scopes) between 1 and 4),
      expires_at timestamptz default now() + interval '90 days',
      last_used timestamptz, hour_start timestamptz, hour_count integer default 0,
      request_minute timestamptz, request_minute_calls integer default 0,
      request_day date, request_day_calls integer default 0
    );
    create table public.studio_access(user_id uuid primary key, studio_role text);
    create function public.olt_widget_read(digest_hex text, widget_kind text) returns jsonb language sql as $$select null::jsonb$$;
    create function agent_private.retry_seconds(day boolean) returns integer language sql as $$select 60$$;
    create table public.personal_reminders(owner_id uuid, due_date date, status text);
    create table public.daily_counters(owner_id uuid, day date, person text, label text, total integer, id uuid default gen_random_uuid());
    create table public.library_tracker_items(owner_id uuid, status text, deadline date);
    create table public.workout_settings(owner_id uuid, enabled boolean);
    create table public.workout_days(owner_id uuid, day date, title text, plan text);
    create table agent_private.connection_offers(id uuid, recipient uuid, issuer uuid, kind text, label text, scopes text[], until_at timestamptz);
    create table public.entry_connections(id uuid, owner_id uuid, label text, scopes text[], expires_at timestamptz, fingerprint text);
    create table public.studio_mcp(id uuid, owner_id uuid, label text, scopes text[], expires_at timestamptz, fingerprint text);
    create table agent_private.connections(id uuid, owner_id uuid, app text, agent text, fingerprint text, allow_actions boolean, expires_at timestamptz);
    create table public.rental_owners(owner_id uuid);
    create function agent_private.managed_connections(operation text, member uuid, options jsonb) returns jsonb language sql as $$select '[]'::jsonb$$;
    create function public.managed_connections(operation text, member uuid, options jsonb) returns jsonb language sql as $$select '[]'::jsonb$$;
  `);
  await db.exec(readFileSync('supabase/migrations/20261231204500_yearly_goals.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261231233000_yearly_goals_daily_and_milestone.sql', 'utf8'));
  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  const session = id => db.exec(`reset role; set role authenticated; set test.uid='${id}';`);
  await db.exec('set role anon');
  await assert.rejects(query('select id from public.yearly_goals'), /permission denied/);
  await assert.rejects(query("select public.log_yearly_goal($1,'2027-01-02',null)", [randomUUID()]), /permission denied/);
  await session(alice);
  const [{ id }] = await query(`insert into public.yearly_goals(title,area,year,cadence,period_target)
    values ('Hike with the kids','Family',2026,'yearly',5) returning id`);
  const logged = await query(`select public.log_yearly_goal($1,'2026-12-31','trail') as row`, [id]);
  assert.equal(logged.length, 1);
  assert.ok(logged[0].row.id);
  assert.equal((await query('select count(*)::int as n from public.yearly_goal_logs'))[0].n, 1);
  await assert.rejects(query(`select public.log_yearly_goal($1,'2025-12-31',null)`, [id]), /goal year/);
  await query(`update public.yearly_goals set archived_at=now(), title='Hike together' where id=$1`, [id]);
  assert.equal((await query('select count(*)::int as n from public.yearly_goal_logs'))[0].n, 1);
  await session(bob);
  assert.deepEqual(await query('select id from public.yearly_goals'), []);
  await assert.rejects(query(`select public.log_yearly_goal($1,'2026-12-31',null)`, [id]), /Goal unavailable|row-level security|violates/);
  await session(alice);
  const logId = (await query('select id from public.yearly_goal_logs'))[0].id;
  assert.equal((await query('select public.undo_yearly_goal_log($1) as id', [logId]))[0].id, logId);
  assert.equal((await query('select count(*)::int as n from public.yearly_goal_logs'))[0].n, 0);

  const [{ id: dailyId }] = await query(`insert into public.yearly_goals(title,area,year,cadence,period_target)
    values ('Read','Personal',2026,'daily',1) returning id`);
  assert.ok(dailyId);
  const [{ id: mileId }] = await query(`insert into public.yearly_goals(title,area,year,cadence,period_target)
    values ('Pull-ups','Health',2026,'milestone',20) returning id`);
  await assert.rejects(query(`select public.log_yearly_goal($1,'2026-12-31',null)`, [mileId]), /Milestone goals need a value/);
  await assert.rejects(query(`select public.log_yearly_goal_value($1,12,'2026-12-31',null)`, [dailyId]), /only for milestone/);
  await assert.rejects(query(`select public.log_yearly_goal_value($1,-1,'2026-12-31',null)`, [mileId]), /zero or more|value/);
  const valued = await query(`select public.log_yearly_goal_value($1,12.5,'2026-12-30','gym') as row`, [mileId]);
  assert.equal(Number(valued[0].row.value), 12.5);
  await query(`select public.log_yearly_goal_value($1,9,'2026-12-31',null)`, [mileId]);
  assert.equal((await query('select max(value)::float as best from public.yearly_goal_logs where goal_id=$1', [mileId]))[0].best, 12.5);
  const valueLog = (await query('select id from public.yearly_goal_logs where goal_id=$1 and value=12.5', [mileId]))[0].id;
  assert.equal((await query('select public.undo_yearly_goal_log($1) as id', [valueLog]))[0].id, valueLog);
  await session(bob);
  await assert.rejects(query(`select public.log_yearly_goal_value($1,15,'2026-12-31',null)`, [mileId]), /Goal unavailable|row-level security|violates/);
});
