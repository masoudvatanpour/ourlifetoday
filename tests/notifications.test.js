import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createWorker, fingerprint } from '../scripts/agent/worker.js';
import { returnRoute } from '../src/lib/returnRoute.js';

const date = '2026-12-18';
const token = () => 'olt_' + randomBytes(32).toString('hex');
const migration = file => readFileSync('supabase/migrations/'+file,'utf8');

test('notification feed is live, bounded, scoped and independently revoked', async t => {
  const db = new PGlite();
  t.after(()=>db.close());
  const alice=randomUUID(), bob=randomUUID(), prop=randomUUID(), key=token(), other=token(), old=token();
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'),('${bob}');
    create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
    create function auth.jwt() returns jsonb language sql as
      $$ select '{"app_metadata":{"provider":"google"}}'::jsonb $$;
    grant usage on schema auth to authenticated;
    create schema agent_private;
    grant usage on schema agent_private to anon,authenticated;
  `);
  await db.exec(migration('20261218162000_rental_workspace.sql'));
  await db.exec(migration('20261218172000_personal_reminders.sql'));
  await db.exec(migration('20261219005000_notification_snapshot.sql'));
  const rows = async (sql, params=[]) => (await db.query(sql,params)).rows;
  async function role(r, uid='') {
    await db.exec(`reset role; set role ${r}; set test.uid='${uid}';`);
  }
  const snap = async () => (await rows('select notification_snapshot($1) as result',[date]))[0].result;
  async function worker(key) {
    await role('anon');
    await db.exec("set request.headers='"+JSON.stringify({'x-agent-token':key})+"'");
    return (await rows('select worker_notification_snapshot($1) as result',[date]))[0].result;
  }
  await db.exec(`
    insert into rental_owners values ('${alice}');
    insert into rental_properties(id,owner_id,address,tenant_name,tenant_email) values
      ('${prop}','${alice}','Synthetic private address','Synthetic tenant','fake@example.invalid');
    insert into rental_entries(owner_id,property_id,kind,title,date,notes,amount,done) values
      ('${alice}','${prop}','Reminder','Check smoke alarm','2026-12-17','private notes',0,false),
      ('${alice}','${prop}','Reminder','Later reminder','2026-12-19','',0,false),
      ('${alice}','${prop}','Reminder','Completed rental','2026-12-17','',0,true),
      ('${alice}','${prop}','Maintenance','Past work log','2026-12-17','',50,false),
      ('${alice}','${prop}','Income','Rent collected','2026-12-17','',100,false);
    insert into personal_reminders(owner_id,title,due_date,status) values
      ('${alice}','Due today','2026-12-18','active'),
      ('${alice}','Undated',null,'active'),
      ('${alice}','Future task','2026-12-20','active'),
      ('${alice}','Completed','2026-12-17','completed'),
      ('${bob}','Other account',null,'active');
  `);
  await role('anon');
  await assert.rejects(snap(),/permission denied/);
  await assert.rejects(rows('select * from notification_connections'),/permission denied/);
  await assert.rejects(worker(old),/unauthorized/);
  await role('authenticated',alice);
  const first=await snap();
  assert.equal(first.attention_count,3);
  assert.equal(first.open_count,5);
  assert.equal(first.items.length,5);
  assert.equal(first.apps.find(a=>a.app==='rentals').attention_count,1);
  assert.doesNotMatch(JSON.stringify(first),/tenant|private address|private notes|Rent collected|Past work log|Completed|Other account/);
  assert.deepEqual(first.items.map(i=>i.title),['Check smoke alarm','Due today','Undated','Later reminder','Future task']);
  await assert.rejects(rows('select agent_private.notification_payload($1,$2,$3)',[bob,['reminders'],date]),/permission denied/);
  await rows('insert into notification_connections(client,fingerprint,scopes) values($1,$2,$3)', ['kylie',fingerprint(key),['reminders']]);
  await rows('insert into notification_connections(client,fingerprint,scopes) values($1,$2,$3)', ['chatgpt',fingerprint(other),['rentals']]);
  await assert.rejects(rows('select fingerprint from notification_connections'),/permission denied/);
  await assert.rejects(rows('update notification_connections set expires_at=now()'),/permission denied/);
  await assert.rejects(rows('select worker_notification_snapshot($1)',[date]),/permission denied/);
  const limited=await worker(key);
  assert.equal(limited.open_count,3);
  assert.equal(limited.attention_count,2);
  assert.deepEqual(limited.apps.map(a=>a.app),['reminders']);
  assert.doesNotMatch(JSON.stringify(limited),/smoke alarm|Other account/);
  const rentals=await worker(other);
  assert.equal(rentals.attention_count,1);
  assert.deepEqual(rentals.apps.map(a=>a.app),['rentals']);
  await role('authenticated',bob);
  assert.equal((await snap()).apps.find(a=>a.app==='rentals').state,'not_configured');
  assert.deepEqual((await snap()).items.map(i=>i.title),['Other account']);
  assert.deepEqual(await rows('select client from notification_connections'),[]);
  await rows("delete from notification_connections where client='kylie'");
  assert.equal((await worker(key)).open_count,3);
  await role('authenticated',alice);
  await rows("update personal_reminders set status='completed' where title='Due today'");
  assert.equal((await snap()).attention_count,2);
  await rows("delete from notification_connections where client='kylie'");
  await assert.rejects(worker(key),/unauthorized/);
  await db.exec("reset role; update notification_connections set expires_at=now()-interval '1 second'");
  await assert.rejects(worker(other),/unauthorized/);
  await db.exec(`reset role; insert into personal_reminders(owner_id,title)
    select '${alice}', 'Synthetic '||n from generate_series(1,60) n`);
  await role('authenticated',alice);
  const many=await snap();
  assert.equal(many.items.length,50);
  assert.equal(many.open_count,64);
  assert.equal(many.attention_count,62);
  assert.equal(many.truncated,true);
});

test('worker read mode passes only local date and refuses cross-account parameters',async()=>{
  const env={OLT_AGENT_TOKEN: token(), OLT_SUPABASE_URL:'https://abc.supabase.co', OLT_PUBLISHABLE_KEY:'sb_publishable_test'};
  const call=createWorker(env,async(url,opts)=>{
    assert.equal(url,'https://abc.supabase.co/rest/v1/rpc/worker_notification_snapshot');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.headers['x-agent-token'],env.OLT_AGENT_TOKEN);
    assert.deepEqual(JSON.parse(opts.body),{p_today:date});
    return Response.json({attention_count:0,items:[]});
  },'notifications');
  assert.deepEqual(await call('notification_snapshot',{p_today:date}),{attention_count:0,items:[]});
  await assert.rejects(call('notification_snapshot',{p_today:date,owner_id:randomUUID()}),/Invalid notification read/);
  await assert.rejects(call('reply',{}),/Invalid notification read/);
});
test('login permits only the fixed notifications route',()=>{
  assert.equal(returnRoute('/notifications'),'/notifications');
  assert.equal(returnRoute('/notifications/'),'/notifications');
  assert.equal(returnRoute('/notifications/../goals'),'/apps/');
});
