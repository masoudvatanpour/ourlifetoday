import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { portfolio } from '../src/lib/rentals.js';

test('monthly cash flow excludes scheduled rent and completed reminders', () => {
  const data = portfolio([{monthly_rent: '500'}], [
    {kind:'Income', amount:100, date:'2026-05-01'},
    {kind:'Expense', amount:10, date:'2026-05-03'},
    {kind:'Maintenance', amount:15, date:'2026-05-03'},
    {kind:'Income', amount:800, date:'2026-04-01'},
    {kind:'Reminder', date:'2026-05-02', done:true},
    {kind:'Reminder', date:'2026-05-04', done:false},
  ], '2026-05-10');
  assert.equal(data.net,75);
  assert.equal(data.rent,500);
  assert.equal(data.overdue,1);
});

test('family upgrade preserves profiles and rental access requires the assigned Google identity', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const alice = randomUUID(), bob = randomUUID();
  const sql = file => readFileSync('supabase/'+file,'utf8');
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as
      $$select current_setting('test.jwt',true)::jsonb$$;
    grant usage on schema auth to authenticated;
  `);
  await db.exec(sql('schema.sql'));
  await db.exec(`
    alter table families add column parent_pin text;
    alter table kids add column pin text;
    insert into families(user_id) values ('${alice}');
    insert into kids(id,family_id,name) select 'k',id,'Test' from families;
    insert into goals(id,kid_id,title) values ('g','k','Example');
    grant select on kids,families,goals to authenticated;
  `);
  await db.exec(sql('migrations/20261218162000_rental_workspace.sql'));
  await db.exec(sql('migrations/20261218163000_shared_goals.sql'));
  await db.exec(sql('migrations/20261218163100_retire_profile_codes.sql'));
  const query = async s => (await db.query(s)).rows;
  const session = (id,provider='google') => db.exec(`reset role; set role authenticated;
    set test.uid='${id}'; set test.jwt='{"app_metadata":{"provider":"${provider}"}}';`);
  await db.exec(`insert into rental_owners values ('${alice}'); set role anon;`);
  for (const table of ['rental_owners','rental_entries','rental_properties'])
    await assert.rejects(query('select * from '+table), /permission denied/);
  await session(alice);
  assert.deepEqual(await query('select id from kids'),[{id:'k'}]);
  assert.deepEqual(await query('select id from goals'),[{id:'g'}]);
  await assert.rejects(query('select pin from kids'),/does not exist/);
  await assert.rejects(query('select parent_pin from families'),/does not exist/);
  const [{id}] = await query("insert into rental_properties(address) values ('Example') returning id");
  await query(`insert into rental_entries(property_id,kind,date,title) values ('${id}','Reminder',current_date,'Task')`);
  await session(alice, 'email');
  assert.deepEqual(await query('select * from rental_properties'),[]);
  await session(bob);
  for (const table of ['rental_owners','rental_entries','rental_properties','goals','kids'])
    assert.deepEqual(await query('select * from '+table),[]);
  await assert.rejects(query(`insert into rental_owners values ('${bob}')`),/permission denied/);
  await assert.rejects(query(`insert into rental_properties(owner_id,address) values ('${alice}','other')`),/row-level security/);
  assert.deepEqual(await query('delete from rental_entries returning id'),[]);
  await session(alice);
  assert.equal((await query('select id from rental_entries')).length,1);
});

test('no arcade or PIN prompt inside Family Goals', () => {
  for (const file of ['components/NavBar','pages/Rewards','pages/KidPicker','pages/ParentKids','pages/ParentHome','pages/Today']) {
    assert.doesNotMatch(readFileSync('src/'+file+'.jsx','utf8'),/\/games\/|\bPIN\b|\/pin\//);
  }
});

import { returnRoute } from '../src/lib/returnRoute.js';
test('Google callback can only restore internal app destinations', () => {
  assert.equal(returnRoute('/rentals/finances'), '/rentals/finances');
  assert.equal(returnRoute('/today'), '/goals');
  for (const url of ['//example.org','https://example.org','/rentals/..','/parent?return=x',null])
    assert.equal(returnRoute(url), '/apps/');
});
