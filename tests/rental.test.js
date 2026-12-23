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
    create role authenticated; create role anon; create role service_role;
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
  await db.exec(sql('migrations/202612170001_agent_bridge.sql'));
  await db.exec(sql('migrations/20261218171000_workspace_access.sql'));
  await db.exec(sql('migrations/20261218172000_personal_reminders.sql'));
  await db.exec(sql('migrations/20261218173000_studio_entries.sql'));
  await db.exec(sql('migrations/20261218174000_studio_list.sql'));
  await db.exec(`insert into studio_access values ('${alice}',repeat('a',64))`);
  await db.exec(`insert into rental_owners values ('${alice}'); set role anon;`);
  for (const table of ['rental_owners','rental_entries','rental_properties','studio_access','workout_days','personal_reminders'])
    await assert.rejects(query('select * from '+table), /permission denied/);
  await session(alice);
  assert.deepEqual(await query('select id from kids'),[{id:'k'}]);
  assert.deepEqual(await query('select id from goals'),[{id:'g'}]);
  await assert.rejects(query('select pin from kids'),/does not exist/);
  await assert.rejects(query('select parent_pin from families'),/does not exist/);
  const [{id}] = await query("insert into rental_properties(address) values ('Example') returning id");
  await query(`insert into rental_entries(property_id,kind,date,title) values ('${id}','Reminder',current_date,'Task')`);
  assert.equal((await query('select * from studio_access')).length,1);
  await query("insert into studio_list(title) values ('Milk')");
  await query("update studio_list set checked=true");
  await assert.rejects(query("insert into studio_usage(input_tokens,output_tokens) values(1,2)"),/permission denied/);
  await query("insert into workout_days(day,title,plan) values(current_date,'Lift','5 sets')");
  await query("insert into personal_reminders(title) values('Personal')");
  await query("update personal_reminders set status='completed'");
  await query("insert into entry_connections(fingerprint,scopes) values(encode(sha256(convert_to('olt_'||repeat('a',64),'UTF8')),'hex'),array['reminders','goals','rentals'])");
  await session(alice, 'email');
  assert.deepEqual(await query('select * from studio_access'),[]);
  assert.deepEqual(await query('select * from rental_properties'),[]);
  await session(bob);
  for (const table of ['rental_owners','rental_entries','rental_properties','goals','kids'])
    assert.deepEqual(await query('select * from '+table),[]);
  for (const table of ['studio_access','workout_days']) assert.deepEqual(await query('select * from '+table),[]);
  assert.deepEqual(await query('select title from personal_reminders'),[]);
  assert.deepEqual(await query('select title from studio_list'),[]);
  await assert.rejects(query("insert into studio_list(title) values ('Other')"),/row-level security/);
  await assert.rejects(query("insert into entry_connections(fingerprint,scopes) values(repeat('b',64),array['reminders'])"),/row-level security/);
  await assert.rejects(query(`insert into studio_access values ('${bob}',repeat('b',64))`),/permission denied/);
  await assert.rejects(query(`insert into rental_owners values ('${alice}')`),/row-level security/);
  await query(`insert into rental_owners(owner_id) values ('${bob}')`);
  await query("insert into rental_properties(address) values ('Other home')");
  await assert.rejects(query(`insert into rental_properties(owner_id,address) values ('${alice}','other')`),/row-level security/);
  assert.deepEqual(await query('delete from rental_entries returning id'),[]);
  await session(alice);
  assert.equal((await query('select id from rental_entries')).length,1);
  const add = async (op,args) => (await db.query('select add_entry($1,$2) as r',[op,args])).rows[0].r.status;
  const anon = ch => db.exec(`reset role; set role anon; set request.headers='{"x-agent-token":"olt_${ch.repeat(64)}"}'`);
  await anon('b');
  await assert.rejects(add('reminder',{title:'Fake'}),/unauthorized/);
  await anon('a');
  // Exercise a legacy credential and receipt before applying the upgrade.
  assert.equal(await add('reminder',{title:'Call'}),'added');
  await db.exec('reset role');
  const [legacy] = await query('select owner_id,fingerprint,scopes,expires_at,day,calls from entry_connections');
  await db.exec(sql('migrations/20261222034511_multi_entry_connections.sql'));
  assert.deepEqual(await query('select owner_id,fingerprint,scopes,expires_at,day,calls from entry_connections'), [legacy]);
  await anon('a');
  assert.equal(await add('reminder',{title:'Call'}),'already_added');
  assert.equal(await add('goal',{title:'Read',target:'Test'}),'added');
  const expense={title:'Repair',date:'2026-12-18',target:'Exam',amount:24.38};
  assert.equal(await add('expense',{...expense,target:'Other'}),'need_unique_target');
  await assert.rejects(add('expense',{...expense,amount:-1}),/invalid amount/);
  await assert.rejects(add('expense',{...expense,owner_id:bob}),/invalid fields/);
  assert.equal(await add('expense',expense),'added');
  assert.equal(await add('rental_reminder',{title:'Check',date:expense.date,target:'Example'}),'added');
  await session(alice);
  assert.equal((await query('select title from personal_reminders')).length,2);
  await db.exec('reset role; create table studio_mcp(label_placeholder text);');
  await db.exec(sql('migrations/20261222050325_connection_labels.sql'));
  await session(alice);
  const [first] = await query('select id,label,scopes,expires_at from entry_connections');
  assert.equal(first.label,'AI client');
  assert.deepEqual(await query(`update entry_connections set label='Renamed' where id='${first.id}' returning label`),[{label:'Renamed'}]);
  await query(`update entry_connections set label='AI client' where id='${first.id}'`);
  const pair = async (ch,label,scopes) => (await db.query(
    "insert into entry_connections(fingerprint,label,scopes) values (encode(sha256(convert_to($1,'UTF8')),'hex'),$2,$3) returning id,label",
    ['olt_'+ch.repeat(64),label,scopes])).rows[0];
  const second = await pair('b','Second',['reminders']);
  const expired = await pair('c','Expired',['reminders']);
  await assert.rejects(pair('b','Duplicate',['reminders']),/unique constraint/);
  await assert.rejects(query('select fingerprint from entry_connections'),/permission denied/);
  await assert.rejects(query("update entry_connections set scopes=array['rentals']"),/permission denied/);
  await session(bob);
  assert.deepEqual(await query('select id,label from entry_connections'),[]);
  assert.deepEqual(await query(`update entry_connections set label='Other' where id='${first.id}' returning id`),[]);
  assert.deepEqual(await query(`delete from entry_connections where id='${first.id}' returning id`),[]);
  await db.exec('reset role');
  await query(`update entry_connections set expires_at=now()-interval '1 second' where id='${expired.id}'`);
  await anon('c');
  await assert.rejects(add('reminder',{title:'Expired'}),/unauthorized/);
  await anon('b');
  await assert.rejects(add('goal',{title:'Wrong scope',target:'Test'}),/unauthorized/);
  assert.equal(await add('reminder',{title:'Call'}),'added'); // separate receipt for same owner
  assert.equal(await add('reminder',{title:'Call'}),'already_added');
  await assert.rejects(add('reminder',{title:'Spoofed',owner_id:bob}),/invalid fields/);
  await assert.rejects(add('delete',{title:'Call'}),/unauthorized/);
  await db.exec('reset role');
  assert.deepEqual(await query('select label,calls from entry_connections order by label'),
    [{label:'AI client',calls:4},{label:'Expired',calls:0},{label:'Second',calls:1}]);
  await query(`update entry_connections set calls=59 where id='${first.id}'`);
  await anon('a');
  assert.equal(await add('reminder',{title:'Last allowed'}),'added');
  await assert.rejects(add('reminder',{title:'Over limit'}),/daily limit/);
  await anon('b');
  assert.equal(await add('reminder',{title:'Still under limit'}),'added');
  await session(alice);
  assert.equal((await query('select title from personal_reminders')).length,5);
  assert.deepEqual(await query(`delete from entry_connections where id='${first.id}' returning id`),[{id:first.id}]);
  assert.deepEqual(await query('select label from entry_connections order by label'),[{label:'Expired'},{label:'Second'}]);
  await anon('a');
  await assert.rejects(add('reminder',{title:'Revoked'}),/unauthorized/);
  await anon('b');
  assert.equal(await add('reminder',{title:'Call'}),'already_added'); // revocation didn't erase its receipts
  assert.equal(await add('reminder',{title:'After disconnect'}),'added');
  await session(alice);
  assert.equal((await query('select title from personal_reminders')).length,6);
  await session(bob);
  assert.deepEqual(await query('select title from personal_reminders'),[]);
});

test('no arcade or PIN prompt inside Family Goals', () => {
  for (const file of ['components/NavBar','pages/Rewards','pages/KidPicker','pages/ParentKids','pages/ParentHome','pages/Today']) {
    assert.doesNotMatch(readFileSync('src/'+file+'.jsx','utf8'),/\/games\/|\bPIN\b|\/pin\//);
  }
});

import { returnRoute } from '../src/lib/returnRoute.js';
test('Google callback can only restore internal app destinations', () => {
  assert.equal(returnRoute('/rentals/finances'), '/rentals/finances');
  assert.equal(returnRoute('/today'), '/today');
  for (const url of ['//example.org','https://example.org','/rentals/..','/parent?return=x',null])
    assert.equal(returnRoute(url), '/apps/');
});
