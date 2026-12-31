import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';

const migration=name=>readFileSync('supabase/migrations/'+name,'utf8');
const digest=token=>createHash('sha256').update(token).digest('hex');
const secret=()=>'olt_'+randomBytes(32).toString('hex');

async function setup(t){
  const db=new PGlite();
  t.after(()=>db.close());
  const studio=randomUUID(), outsider=randomUUID();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values ('${studio}'), ('${outsider}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as
      $$select coalesce(nullif(current_setting('test.jwt',true),''),'{"app_metadata":{"provider":"google"}}')::jsonb$$;
    grant usage on schema auth to authenticated;
    create table studio_access(user_id uuid primary key references auth.users);
    insert into studio_access values ('${studio}');
    grant select on studio_access to authenticated,service_role;
    create table personal_reminders(owner_id uuid,title text,due_date date,status text default 'active',slug uuid default gen_random_uuid());
    create table rental_owners(owner_id uuid); create table rental_properties(id uuid,owner_id uuid,address text);
    create table rental_entries(owner_id uuid,property_id uuid,kind text,title text,date date,priority text,amount numeric,done boolean,id uuid);
    create table workout_days(owner_id uuid,day date,title text,plan text);
    create table workout_settings(owner_id uuid,enabled boolean);
    create table families(id uuid,user_id uuid); create table kids(id text,name text,family_id uuid);
    create table goals(id text,kid_id text,title text,active boolean,"order" integer);
    create table goal_logs(goal_id text,kid_id text,date date);
    create table studio_list(owner_id uuid,title text,checked boolean,created_at timestamptz,id integer);
    create table studio_answers(owner_id uuid,question text,answer text,app text,id uuid,created_at timestamptz);
    create table daily_counters(owner_id uuid,day date,person text,label text,total integer);
    create table library_tracker_items(owner_id uuid,status text,deadline date);
  `);
  for(const file of [
    '202612170001_agent_bridge.sql','202612180001_reminders.sql','20261219233000_workout_feed.sql',
    '20261218173000_studio_entries.sql','20261219052100_studio_mcp.sql',
    '20261221073721_iphone_widget_connections.sql','20261222000406_universal_widget_counters_scope.sql',
    '20261222034511_multi_entry_connections.sql','20261222050325_connection_labels.sql',
    '20261222053754_platform_connection_rate_limits.sql','20261222221500_workout_reservations.sql',
    '20261222230500_workout_reservations_class_type_default.sql','20261223090000_workout_reservations_requeue.sql',
    '20261223140000_workout_result_logs.sql','20261224220000_studio_connection_center_gate.sql',
  ]) await db.exec(migration(file));
  await db.exec(migration('20261224220000_studio_connection_center_gate.sql'));
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
  async function account(uid,op,args={},app='workout',agent='codex',provider='google'){
    await db.exec(`reset role; set role authenticated; set test.uid='${uid}'; set test.jwt='{"app_metadata":{"provider":"${provider}"}}'`);
    return (await q('select agent_account($1,$2,$3,$4) as r',[op,app,agent,{account:uid,...args}]))[0].r;
  }
  async function rpc(token,name,op,args={}){
    await db.exec("reset role; set role anon; set request.headers = '"+JSON.stringify({'x-agent-token':token})+"'");
    if(name==='workout_sync'||name==='reminders_sync')
      return (await q(`select public.${name}($1) as data, current_setting('response.status',true) as status`,[args]))[0];
    return (await q(`select public.${name}($1,$2) as data, current_setting('response.status',true) as status`,[op,args]))[0];
  }
  async function asOwner(sql,args=[]){
    await db.exec('reset role');
    return q(sql,args);
  }
  return {db,q,studio,outsider,account,rpc,asOwner};
}

test('non-Studio and non-Google accounts cannot pair Ask workers',async t=>{
  const {account,studio,outsider}=await setup(t);
  const fingerprint=digest(secret());
  await assert.rejects(account(outsider,'connect',{fingerprint}),/studio access required/);
  await assert.rejects(account(studio,'connect',{fingerprint},'workout','codex','email'),/studio access required/);
  assert.equal(await account(studio,'connect',{fingerprint,actions:false}),true);
  assert.ok((await account(studio,'status')).id);
});

test('revoking Studio membership drops worker, widget and add-only credentials',async t=>{
  const {db,studio,account,asOwner}=await setup(t);
  const worker=secret(), widget='olt_widget_'+randomBytes(32).toString('hex'), entry=secret();
  await account(studio,'connect',{fingerprint:digest(worker)});
  await db.exec(`
    reset role;
    insert into widget_connections(owner_id,fingerprint,scopes) values ('${studio}','${digest(widget)}',array['reminders']);
    insert into entry_connections(owner_id,fingerprint,scopes,label) values ('${studio}','${digest(entry)}',array['reminders'],'Synthetic');
    delete from studio_access where user_id='${studio}';
  `);
  assert.equal((await asOwner('select count(*)::int as n from agent_private.connections'))[0].n,0);
  assert.equal((await asOwner('select count(*)::int as n from widget_connections'))[0].n,0);
  assert.equal((await asOwner('select count(*)::int as n from entry_connections'))[0].n,0);
});

test('non-Studio worker tokens cannot sync workout or reminders or run reserve/log workers',async t=>{
  const {db,studio,outsider,account,rpc,asOwner}=await setup(t);
  const studioWorkout=secret(), studioReminders=secret(), outsiderWorkout=secret(), outsiderReminders=secret();
  await account(studio,'connect',{fingerprint:digest(studioWorkout),actions:false},'workout','muse');
  await account(studio,'connect',{fingerprint:digest(studioReminders),actions:false},'reminders','muse');
  await db.exec(`
    reset role;
    insert into agent_private.connections(owner_id,app,agent,fingerprint,allow_actions,allow_reservations,allow_result_logging)
      values
        ('${outsider}','workout','muse','${digest(outsiderWorkout)}',false,true,true),
        ('${outsider}','reminders','muse','${digest(outsiderReminders)}',false,false,false);
    update agent_private.connections set allow_reservations=true, allow_result_logging=true
      where fingerprint='${digest(studioWorkout)}';
  `);
  const feed={days:[{date:'2026-12-24',title:'Synthetic'}]};
  assert.equal((await rpc(studioWorkout,'workout_sync',null,{feed})).data.synced,1);
  assert.equal((await rpc(outsiderWorkout,'workout_sync',null,{feed:{days:[{date:'2026-12-24',title:'Hijack'}]}})).status,'403');
  assert.equal((await asOwner('select payload from workout_feed where id=1'))[0].payload.days[0].title,'Synthetic');
  assert.equal((await rpc(studioReminders,'reminders_sync',null,{items:[{slug:'one',title:'One'}]})).data.synced,1);
  assert.equal((await rpc(outsiderReminders,'reminders_sync',null,{items:[{slug:'two',title:'Two'}]})).status,'403');
  assert.equal((await asOwner("select title from reminders where slug='two'")).length,0);
  assert.equal((await rpc(outsiderWorkout,'workout_reserve_worker','claim')).status,'403');
  assert.equal((await rpc(outsiderWorkout,'workout_log_worker','claim')).status,'403');
  assert.equal((await rpc(studioWorkout,'workout_reserve_worker','claim')).data,null);
  assert.equal((await rpc(studioWorkout,'workout_log_worker','claim')).data,null);
});

test('reserve and log workers share the connection minute budget',async t=>{
  const {db,studio,account,rpc}=await setup(t);
  const token=secret();
  await account(studio,'connect',{fingerprint:digest(token)},'workout','muse');
  await db.exec(`reset role; update agent_private.connections set allow_reservations=true, allow_result_logging=true where fingerprint='${digest(token)}'`);
  // Minute budget is a calendar-minute bucket: if the minute rolls over
  // during the 12 calls, the budget legitimately resets, so retry once
  // in a fresh bucket instead of flaking. A non-429 within one minute
  // is a real failure.
  const minute=async()=>(await db.query("select date_trunc('minute',now())::text as m")).rows[0].m;
  for(let attempt=0;;attempt++){
    await db.exec(`reset role; update agent_private.connections set request_minute=null,request_minute_calls=0 where fingerprint='${digest(token)}'`);
    const start=await minute();
    for(let i=0;i<12;i++) assert.equal((await rpc(token,'workout_reserve_worker','claim')).data,null);
    const limited=await rpc(token,'workout_log_worker','claim');
    if(limited.status==='429') break;
    assert.notEqual(await minute(),start,'log worker not limited within the same minute bucket');
    assert.ok(attempt<3,'minute bucket kept rolling over');
  }
});

test('builder copies, worker boundaries and revocation are enforced by the database',async t=>{
  const {db,q,studio,outsider,account,asOwner}=await setup(t);
  await db.exec(`
    alter table auth.users add email text, add email_confirmed_at timestamptz default now(),
      add raw_app_meta_data jsonb default '{"provider":"google"}', add deleted_at timestamptz;
    update auth.users set email='builder@example.invalid' where id='${outsider}';
    alter table studio_access add package_key text not null default repeat('1',64);
    alter table studio_access enable row level security;
    create policy own on studio_access for select to authenticated using(user_id=auth.uid()
      and auth.jwt()->'app_metadata'->>'provider'='google');
  `);
  await db.exec(migration('20261226190000_studio_builders.sql'));
  const team=(action,details={},actor=studio)=>q('select studio_team($1,$2,$3) members',[action,actor,details]);
  const login=async id=>db.exec(`reset role; set role authenticated; set test.uid='${id}'`);
  const {makeCopies}=await import('../src/lib/studioCopies.js');
  const copies=await makeCopies([{href:'/studio/2',title:'Example'}],async id=>'app '+id);
  const grant={...copies,email:'builder@example.invalid'};
  await login(outsider);
  await assert.rejects(team('grant',grant),/Owner required/);
  await login(studio);
  await assert.rejects(team('grant',{...grant,files:{...copies.files,'classic-stories':'x'.repeat(60)}}));
  assert.equal((await team('grant',grant))[0].members.length,1);
  const second=randomUUID();
  await asOwner("insert into auth.users(id,email) values ($1,'second@example.invalid')",[second]);
  await login(studio);
  const secondCopies=await makeCopies([{href:'/studio/3'}],async ()=>'second app');
  assert.equal((await team('grant',{...secondCopies,email:'second@example.invalid'}))[0].members.length,2);
  await assert.rejects(team('revoke',{id:studio}),/Membership changed/);
  await login(outsider);
  await assert.rejects(team('list',{},outsider),/Owner required/);
  assert.deepEqual(await q('select package_key,studio_role from studio_access'),[{package_key:copies.key,studio_role:'builder'}]);
  assert.deepEqual((await q('select file_id from studio_copies order by file_id')).map(x=>x.file_id),['2','catalog']);
  const key=await crypto.subtle.importKey('raw',Buffer.from(copies.key,'hex'),'AES-GCM',false,['decrypt']);
  const bytes=Buffer.from(copies.files['2'],'base64');
  const read=id=>crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12),additionalData:Buffer.from(id)},key,bytes.subarray(12));
  assert.equal(Buffer.from(await read('2')).toString(),'app 2');
  await assert.rejects(read('1'));
  await assert.rejects(account(outsider,'connect',{fingerprint:digest(secret())}),/Owner required/);
  await account(outsider,'connect',{fingerprint:digest(secret())},'directory');
  await login(studio);
  const empty=await makeCopies([],()=>assert.fail());
  await team('refresh',{...empty,email:grant.email,id:outsider});
  assert.equal((await asOwner('select * from agent_private.connections')).length,1);
  await login(outsider);
  assert.deepEqual(await q('select file_id from studio_copies'),[{file_id:'catalog'}]);
  await login(studio);
  assert.equal((await team('revoke',{id:outsider}))[0].members.length,1);
  await login(second);
  assert.deepEqual((await q('select file_id from studio_copies order by file_id')).map(x=>x.file_id),['3','catalog']);
  await assert.rejects(team('grant',grant,second),/Owner required/);
  await login(studio);
  assert.deepEqual((await team('revoke',{id:second}))[0].members,[]);
  assert.equal((await asOwner('select * from agent_private.connections')).length,0);
  assert.equal((await asOwner('select * from studio_copies')).length,0);
  await login(outsider);
  assert.deepEqual(await q('select * from studio_access'),[]);
});

test('Super admin controls settings and each recipient can activate only their own assignment once',async t=>{
  const {db,q,studio,outsider,account,asOwner}=await setup(t);
  const other=randomUUID();
  await db.exec(`
    insert into auth.users values ('${other}');
    grant select on rental_owners to authenticated;
    alter table studio_access add studio_role text default 'owner';
    insert into studio_access values ('${outsider}','builder'),('${other}','builder');
    alter table studio_access enable row level security;
    create policy self on studio_access for select to authenticated using(user_id=auth.uid());
  `);
  await db.exec(migration('20261226203000_managed_connections.sql'));
  const login=id=>db.exec(`reset role;set role authenticated;set test.uid='${id}'`);
  const run=async(op,opts={},member=outsider)=>(await q('select managed_connections($1,$2,$3) as rows',[op,member,opts]))[0].rows;
  const options={kind:'mcp',scopes:['reminders'],label:'Reader'};
  await login(outsider);
  await assert.rejects(run('assign',options),/Access denied/);
  await assert.rejects(run('list',{},studio),/Access denied/);
  await assert.rejects(account(outsider,'connect',{fingerprint:digest(secret())},'directory'),/Super admin/);
  await assert.rejects(q("select agent_private.account_before_roles('status','directory','codex','{}')"),/permission denied/);
  for(const table of ['studio_mcp','widget_connections','entry_connections']){
    await assert.rejects(q("insert into "+table+"(fingerprint,scopes) values($1,array['reminders'])",[digest(secret())]),/row-level security/);
  }
  await login(studio);
  await assert.rejects(run('assign',{...options,scopes:['benefits']}),/Invalid scope/);
  await account(studio,'connect',{fingerprint:digest(secret())},'directory');
  await q("insert into studio_mcp(fingerprint,scopes) values($1,array['shopping'])",[digest(secret())]);
  for(const kind of ['mcp','widget','entries','worker']){
    await login(studio);
    const scopes=kind==='worker'?['codex']:['reminders'];
    const pending=(await run('assign',{...options,kind,scopes})).find(row=>row.pending);
    assert.ok(pending);
    const activation={id:pending.id,fingerprint:digest(secret())};
    await login(other);
    await assert.rejects(run('activate',activation,other),/Invalid activation/);
    await login(outsider);
    await assert.rejects(run('activate',{...activation,scopes:['history']}),/Invalid activation/);
    const rows=await run('activate',activation);
    assert.ok(rows.every(row=>!row.fingerprint&&!row.pending));
    await assert.rejects(run('activate',activation),/Invalid activation/);
    await assert.rejects(run('revoke',rows[0]),/Access denied/);
  }
  assert.deepEqual(await q("select scopes from studio_mcp"),[{scopes:['reminders']}]);
  assert.deepEqual(await q("update widget_connections set scopes=array['library'] returning scopes"),[]);
  assert.deepEqual(await q("update entry_connections set label='Other' returning label"),[]);
  assert.deepEqual(await q("delete from studio_mcp returning id"),[]);
  const worker=await account(outsider,'status',{},'directory');
  assert.ok(worker.active);
  await account(outsider,'ask',{connection:worker.id,question:'Hello'},'directory');
  await assert.rejects(account(outsider,'disconnect',{connection:worker.id},'directory'),/Super admin/);
  await login(studio);
  const records=await run('list');
  assert.equal(records.length,4);
  for(const row of records) await run('revoke',row);
  assert.deepEqual(await run('list'),[]);
  assert.deepEqual(await q('select scopes from studio_mcp'),[{scopes:['shopping']}]);
  assert.equal((await asOwner('select count(*)::int n from agent_private.connections'))[0].n,1);
});
