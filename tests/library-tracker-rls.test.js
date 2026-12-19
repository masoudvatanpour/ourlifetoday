import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
test('library rows remain private; owners can add, read, update and remove', async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const alice=randomUUID(), bob=randomUUID();
  await db.exec(`
    create role authenticated; create role anon; create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/20261219200000_library_tracker.sql','utf8'));
  const query=async (s,params=[]) => (await db.query(s,params)).rows;
  const session=id=>db.exec(`reset role; set role authenticated; set test.uid='${id}';`);
  await db.exec('set role anon;');
  await assert.rejects(query('select id from public.library_tracker_items'),/permission denied/);
  await session(alice);
  const [{id}]=await query("insert into public.library_tracker_items(title,account_label,status,deadline) values ('Example book','Family','loan','2026-12-20') returning id");
  assert.equal((await query("select count(id)::int as n from public.library_tracker_items where status='ready' or (status='loan' and deadline<='2026-12-22')"))[0].n,1);
  assert.deepEqual(await query("update public.library_tracker_items set deadline='2026-12-28' where id=$1 returning id",[id]),[{id}]);
  await assert.rejects(query("insert into public.library_tracker_items(title,account_label,status) values ('Example','Family','loan')"),/check constraint/);
  await session(bob);
  assert.deepEqual(await query('select id,title from public.library_tracker_items'),[]);
  assert.deepEqual(await query("update public.library_tracker_items set title='Other' where id=$1 returning id",[id]),[]);
  assert.deepEqual(await query('delete from public.library_tracker_items where id=$1 returning id',[id]),[]);
  await assert.rejects(query("insert into public.library_tracker_items(owner_id,title,account_label,status) values ($1,'Other','Family','ready')",[alice]),/permission denied/);
  await session(alice);
  assert.deepEqual(await query('delete from public.library_tracker_items where id=$1 returning id',[id]),[{id}]);
  assert.deepEqual(await query('select id from public.library_tracker_items'),[]);
});
