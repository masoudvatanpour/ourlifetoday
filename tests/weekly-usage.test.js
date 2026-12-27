import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('weekly usage authorizes the owner and compares distinct accounts at Pacific boundaries', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql as
        'select current_setting(''test.viewer'',true)::uuid';
      create table auth.users(id uuid, created_at timestamptz, deleted_at timestamptz, is_anonymous boolean);
      create table studio_access(user_id uuid,studio_role text);
      create table families(id uuid,user_id uuid,created_at timestamptz);
      create table kids(id text,family_id uuid);
      create table goal_logs(kid_id text,status text,completed_at timestamptz);
      create table daily_counters(owner_id uuid,day date,total integer);
      create table personal_reminders(owner_id uuid,updated_at timestamptz,status text);
      create table workout_result_logs(owner_id uuid,created_at timestamptz,status text);
      create table agent_requests(owner_id uuid,created_at timestamptz);
      create table studio_list(owner_id uuid,created_at timestamptz);
      insert into studio_access values
        ('00000000-0000-0000-0000-000000000001','owner'),
        ('00000000-0000-0000-0000-000000000002','builder');
      create temp view boundary as select user_id,studio_role,
        date_trunc('week',now() at time zone 'America/Los_Angeles') as t from studio_access;
      insert into auth.users select user_id,t-interval '30 days',null,false from boundary;
      insert into daily_counters select user_id,t::date-7,2 from boundary;
      insert into daily_counters select user_id,t::date-8,1 from boundary where studio_role='owner';
      insert into workout_result_logs select user_id,(t-interval '1 second') at time zone 'America/Los_Angeles','logged' from boundary where studio_role='owner';
      insert into workout_result_logs select user_id,t at time zone 'America/Los_Angeles','failed' from boundary;
    `);
    await db.exec(readFileSync('supabase/migrations/20261227180000_weekly_usage.sql','utf8'));
    await db.exec('set role anon');
    await assert.rejects(db.query('select weekly_usage()'), /permission denied/);
    await db.exec("set role authenticated; set test.viewer='00000000-0000-0000-0000-000000000002'");
    await assert.rejects(db.query('select weekly_usage()'), /Report unavailable/);
    await db.exec("set test.viewer='00000000-0000-0000-0000-000000000001'");
    await assert.rejects(db.query('select weekly_usage(-1)'), /Invalid reporting week/);
    const read = async (n,exclude) => (await db.query('select weekly_usage($1,$2) as weeks',[n,exclude])).rows[0].weeks;
    const [week,prior] = await read(0,false);
    assert.deepEqual([week.active,week.returning,week.multi,week.logged,week.failed],[2,1,1,1,0]);
    assert.equal((await read(0,true))[0].active,1);
    assert.deepEqual((await read(1,false))[0],prior);
    assert.equal((await read(51,false))[0].active,0);
  } finally { await db.close(); }
});
