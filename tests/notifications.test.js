import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createWorker, fingerprint } from '../scripts/agent/worker.js';
import { returnRoute } from '../src/lib/returnRoute.js';
import { aggregateNotifications, createNotificationHandler } from '../api/notifications.js';
import { workoutNotificationId } from '../src/lib/workoutNotifications.js';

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
    create table public.families(id uuid primary key,user_id uuid references auth.users);
    create table public.kids(id text primary key,family_id uuid references public.families);
    create schema agent_private;
    grant usage on schema agent_private to anon,authenticated;
  `);
  await db.exec(migration('20261218162000_rental_workspace.sql'));
  await db.exec(migration('20261218171000_workspace_access.sql'));
  await db.exec(migration('20261218163000_shared_goals.sql'));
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
  assert.equal(first.notification_count,5);
  assert.equal(first.apps.find(a=>a.app==='workouts').state,'not_configured');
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
  await db.exec("reset role");
  const workoutDate=(await rows("select current_date::text as d"))[0].d;
  const family=randomUUID(),otherFamily=randomUUID();
  await rows('insert into families(id,user_id) values($1,$2),($3,$4)',[family,alice,otherFamily,bob]);
  await rows("insert into school_items(id,family_id,date,title,detail,repeats_weekly,done) values('oneoff',$1,$3,'Private student title','Private school description',false,false),('recurring',$1,$3,'Weekly class','',true,false),('complete',$1,$3,'Completed item','',false,true),('foreign',$2,$3,'Other school title','',false,false)",[family,otherFamily,workoutDate]);
  await rows("insert into workout_settings(owner_id,enabled) values($1,true),($2,true)",[alice,bob]);
  await rows("insert into studio_access(user_id,package_key) values($1,repeat('a',64))",[alice]);
  await rows("insert into workout_days(owner_id,day,title,plan) values($1,$3,'Workout α','Synthetic secret plan'),($2,$3,'Other','Other secret')",[alice,bob,workoutDate]);
  await role('authenticated',alice);
  const readWorkouts=async()=> (await rows('select notification_snapshot($1) as result',[workoutDate]))[0].result;
  const plan=await workoutNotificationId({day:workoutDate,title:'Workout α',plan:'Synthetic secret plan'},true);
  // 60 reminders already exist; counts include the workout even when the list truncates.
  const initial=await readWorkouts();
  assert.equal(initial.apps.find(a=>a.app==='workouts').open_count,1);
  assert.equal(initial.notification_count,66);
  assert.equal(initial.apps.find(a=>a.app==='family').open_count,1);
  assert.doesNotMatch(JSON.stringify(initial),/Private student title|Private school description|Weekly class|Other school title/);
  assert.equal(initial.workout_import.allowed,true);
  assert.deepEqual(initial.workout_import.personal_days,[workoutDate]);
  assert.doesNotMatch(JSON.stringify(initial),/Synthetic secret plan|Other secret/);
  await rows('select acknowledge_workout_notification($1)',[plan]);
  assert.equal((await readWorkouts()).apps.find(a=>a.app==='workouts').open_count,0);
  // Same day, new plan: alert reappears.
  await rows("update workout_days set plan='updated' where day=$1",[workoutDate]);
  assert.equal((await readWorkouts()).apps.find(a=>a.app==='workouts').open_count,1);
  await assert.rejects(rows('select acknowledge_workout_notification($1)',[plan]),/workout changed/);
  const gymId='gym:'+workoutDate+':'+ '1'.repeat(64);
  await rows('select acknowledge_workout_notification($1)',[gymId]);
  assert.ok((await readWorkouts()).workout_import.seen_ids.includes(gymId));
  await rows("insert into notification_connections(client,fingerprint,scopes) values('muse',$1,array['workouts'])",[fingerprint(old)]);
  await role('anon');
  await assert.rejects(rows('select acknowledge_workout_notification($1)',[gymId]),/permission denied/);
  await db.exec("set request.headers='"+JSON.stringify({'x-agent-token':old})+"'");
  const scoped=(await rows('select worker_notification_snapshot($1) as result',[workoutDate]))[0].result;
  assert.deepEqual(scoped.apps.map(a=>a.app),['workouts']);
  assert.equal(scoped.notification_count,1);
  assert.equal(scoped.workout_import.allowed,true);
  await role('authenticated',bob);
  const otherAccount=await readWorkouts();
  assert.equal(otherAccount.workout_import.allowed,false);
  assert.equal(otherAccount.apps.find(a=>a.app==='workouts').open_count,1);
  assert.equal(otherAccount.apps.find(a=>a.app==='family').open_count,1);
  await assert.rejects(rows('select acknowledge_workout_notification($1)',[gymId]),/workout unavailable/);
  await assert.rejects(rows('select acknowledge_workout_notification($1)',[plan]),/workout changed/);
  await role('authenticated',alice);
  await rows("update workout_settings set enabled=false");
  assert.equal((await readWorkouts()).apps.find(a=>a.app==='workouts').state,'not_configured');
  assert.equal((await readWorkouts()).workout_import.allowed,false);
});

test('worker read mode passes only local date and refuses cross-account parameters',async()=>{
  const env={OLT_AGENT_TOKEN: token(), OLT_SUPABASE_URL:'https://abc.supabase.co', OLT_PUBLISHABLE_KEY:'sb_publishable_test'};
  const call=createWorker(env,async(url,opts)=>{
    assert.equal(url,'https://ourlifetoday.vercel.app/api/notifications');
    assert.equal(opts.headers.apikey,undefined);
    assert.equal(opts.redirect,'error');
    assert.equal(opts.headers['x-agent-token'],env.OLT_AGENT_TOKEN);
    assert.deepEqual(JSON.parse(opts.body),{p_today:date});
    return Response.json({attention_count:0,items:[]});
  },'notifications');
  assert.deepEqual(await call('notification_snapshot',{p_today:date}),{attention_count:0,items:[]});
  await assert.rejects(call('notification_snapshot',{p_today:date,owner_id:randomUUID()}),/Invalid notification read/);
  await assert.rejects(call('reply',{}),/Invalid notification read/);
  await assert.rejects(createWorker({...env,OLT_APP_URL:'https://unknown.example'},()=>assert.fail('must not send'),'notifications')('notification_snapshot',{p_today:date}),/Untrusted notification endpoint/);
});
test('login permits only the fixed notifications route',()=>{
  assert.equal(returnRoute('/notifications'),'/notifications');
  assert.equal(returnRoute('/notifications/'),'/notifications');
  assert.equal(returnRoute('/notifications/../goals'),'/apps/');
});

const exampleDay={date:'2026-12-19',label:'Tomorrow',dateLabel:'Dec 19',summary:'Synthetic workout',parts:[{kind:'Test',movements:[{name:'Example'}]}]};
function baseSnapshot(access={allowed:true,personal_days:[],seen_ids:[]}) {
  return {schema_version:2,local_date:date,notification_count:1,open_count:1,attention_count:0,
    apps:[{app:'reminders',state:'available',open_count:1,attention_count:0},{app:'workouts',state:'available',open_count:0,attention_count:0}],
    items:[{app:'reminders',id:'1',title:'Future reminder',due_date:'2026-12-20',needs_attention:false,status:'upcoming'}],
    truncated:false,workout_import:access};
}
test('combined badge counts every open reminder and each new gym workout just once',async()=>{
  const feed={days:[exampleDay,exampleDay,{...exampleDay,date:'2026-12-17'}],history:[{...exampleDay,date:'2026-12-01'}]};
  const first=await aggregateNotifications(baseSnapshot(),async()=>feed);
  assert.equal(first.notification_count,2);
  assert.equal(first.attention_count,1);
  assert.equal(first.items[0].title,'New gym workout');
  assert.equal(first.items[0].href,'/workout/?day=2026-12-19');
  assert.equal(first.workout_import,undefined);
  assert.doesNotMatch(JSON.stringify(first),/Synthetic workout|Example/);
  const id=first.items[0].id;
  const relabel={...feed,updated:'new import timestamp',days:[{...exampleDay,label:'Today',dateLabel:'Different label'}]};
  const acknowledged=baseSnapshot({allowed:true,personal_days:[],seen_ids:[id]});
  assert.equal((await aggregateNotifications(acknowledged,async()=>relabel)).notification_count,1);
  const changed={days:[{...exampleDay,parts:[{kind:'Updated'}]}]};
  assert.equal((await aggregateNotifications(acknowledged,async()=>changed)).notification_count,2);
  const override=baseSnapshot({allowed:true,personal_days:[exampleDay.date],seen_ids:[]});
  assert.equal((await aggregateNotifications(override,async()=>feed)).notification_count,1);
  const denied=await aggregateNotifications(baseSnapshot({allowed:false}),()=>assert.fail('Cannot read gym data without consent'));
  assert.equal(denied.notification_count,1);
  assert.equal(denied.workout_import,undefined);
  const partial=await aggregateNotifications(baseSnapshot(),async()=>{throw Error('Unavailable')});
  assert.equal(partial.partial,true);
  assert.equal(partial.apps[1].state,'import_unavailable');
});

test('notification API never returns file content or calls upstream before validating authentication',async()=>{
  const tokenForWorker=token();
  const env={VITE_SUPABASE_URL:'https://example.supabase.co',VITE_SUPABASE_ANON_KEY:'sb_publishable_test'};
  let sends=0,reads=0;
  const handler=createNotificationHandler({env,send:async(url,opts)=>{
    sends++;
    assert.equal(opts.redirect,'error');
    assert.equal(url,'https://example.supabase.co/rest/v1/rpc/worker_notification_snapshot');
    assert.equal(opts.headers['x-agent-token'],tokenForWorker);
    assert.deepEqual(JSON.parse(opts.body),{p_today:date});
    return Response.json(baseSnapshot());
  },readFeed:async()=>{reads++;return {days:[exampleDay]};}});
  async function request(headers={},body={p_today:date},method='POST') {
    const result={};
    const res={setHeader:(k,v)=>result[k]=v,status:n=>{result.code=n;return res;},end:()=>result,json:data=>({...result,data})};
    return handler({method,headers,body},res);
  }
  assert.equal((await request()).code,401);
  assert.equal((await request({'x-agent-token':tokenForWorker,authorization:'Bearer abc'})).code,401);
  assert.equal((await request({'x-agent-token':tokenForWorker},{p_today:date,owner_id:'someone'})).code,400);
  assert.equal((await request({'x-agent-token':tokenForWorker},{p_today:'2026-02-31'})).code,400);
  assert.equal(sends,0);assert.equal(reads,0);
  const result=await request({'x-agent-token':tokenForWorker});
  assert.equal(result.code,200);
  assert.equal(result['Cache-Control'],'private, no-store');
  assert.equal(result.data.notification_count,2);
  assert.equal(result.data.workout_import,undefined);
  assert.equal(reads,1);
  const blocked=createNotificationHandler({env,send:async()=>new Response('',{status:403}),readFeed:()=>assert.fail('Unauthorized gym read')});
  const res={setHeader:()=>{},status:n=>({end:()=>n})};
  assert.equal(await blocked({method:'POST',headers:{authorization:'Bearer abc'},body:{p_today:date}},res),403);
});
