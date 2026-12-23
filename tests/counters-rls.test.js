import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('private daily counts: owner access, zero floor, unique person/day labels, no cross-account or anonymous access', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const alice = randomUUID(), bob = randomUUID();
  await db.exec(`
    create role authenticated; create role anon; create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/20261221211551_daily_counters.sql','utf8'));
  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  const session = id => db.exec(`reset role; set role authenticated; set test.uid='${id}';`);
  await db.exec('set role anon');
  await assert.rejects(query('select id from public.daily_counters'), /permission denied/);
  await assert.rejects(query("select public.adjust_daily_counter($1,1)",[randomUUID()]), /permission denied/);
  await session(alice);
  const add = (day, person, label) => query('insert into public.daily_counters(day,person,label) values ($1,$2,$3) returning id,total',[day,person,label]);
  const [{id,total}] = await add('2026-12-21','Person 1','Snack');
  assert.equal(total,0);
  const delta = async (amount) => (await query('select public.adjust_daily_counter($1,$2) as total',[id,amount]))[0].total;
  assert.equal(await delta(-1),0);
  assert.equal(await delta(1),1);
  assert.equal(await delta(1),2);
  assert.equal(await delta(-1),1);
  await assert.rejects(delta(2), /Delta must be/);
  await assert.rejects(add('2026-12-21','person 1','SNACK'), /duplicate key/);
  await assert.rejects(add('2026-12-21','',' '), /check constraint/);
  assert.equal((await add('2026-12-21','Person 2','Snack'))[0].total,0);
  assert.equal((await add('2026-12-22','Person 1','Snack'))[0].total,0);
  await session(bob);
  assert.deepEqual(await query('select id from public.daily_counters'),[]);
  await assert.rejects(delta(1), /Counter unavailable/);
  assert.deepEqual(await query('delete from public.daily_counters where id=$1 returning id',[id]),[]);
  await assert.rejects(query('insert into public.daily_counters(owner_id,day,label) values ($1,$2,$3)',[alice,'2026-12-21','Other']), /permission denied/);
  await session(alice);
  assert.deepEqual(await query('select total from public.daily_counters where id=$1',[id]),[{total:1}]);
  assert.deepEqual(await query('delete from public.daily_counters where id=$1 returning id',[id]),[{id}]);
  assert.equal((await query('select id from public.daily_counters')).length,2);
});
