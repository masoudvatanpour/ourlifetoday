import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createWorker} from '../scripts/agent/worker.js';
import {handle as widget} from '../supabase/functions/olt-widgets/handler.js';
import {handle as mcp} from '../supabase/functions/olt-mcp/handler.js';
const migration=name=>readFileSync('supabase/migrations/'+name,'utf8');
const digest=token=>createHash('sha256').update(token).digest('hex');
const secret=prefix=>prefix+randomBytes(32).toString('hex');
test('metered RPCs preserve scope, count failures, reject quota, expire, revoke and re-run migration',async t=>{
  const db=new PGlite();t.after(()=>db.close());
  const a=randomUUID(),b=randomUUID(),worker=secret('olt_'),worker2=secret('olt_'),entry=secret('olt_'),w=secret('olt_widget_'),m=secret('olt_read_');
  await db.exec(`
    create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'),('${b}');
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
    grant usage on schema auth to authenticated;
    create table studio_access(user_id uuid primary key references auth.users);
    insert into studio_access values ('${a}'),('${b}');
    grant select on studio_access to authenticated,service_role;
    create table personal_reminders(owner_id uuid,title text,due_date date,status text default 'active',slug uuid default gen_random_uuid());
    create table rental_owners(owner_id uuid);create table rental_properties(id uuid,owner_id uuid,address text);
    create table rental_entries(owner_id uuid,property_id uuid,kind text,title text,date date,priority text,amount numeric,done boolean,id uuid);
    create table workout_days(owner_id uuid,day date,title text,plan text);
    create table workout_settings(owner_id uuid,enabled boolean);
    create table families(id uuid,user_id uuid);create table kids(id text,name text,family_id uuid);
    create table goals(id text,kid_id text,title text,active boolean,"order" integer);
    create table goal_logs(goal_id text,kid_id text,date date);
    create table studio_list(owner_id uuid,title text,checked boolean,created_at timestamptz,id integer);
    create table studio_answers(owner_id uuid,question text,answer text,app text,id uuid,created_at timestamptz);
    create table daily_counters(owner_id uuid,day date,person text,label text,total integer);
    create table library_tracker_items(owner_id uuid,status text,deadline date);
    grant select on personal_reminders,workout_days,workout_settings,daily_counters,library_tracker_items,studio_list to service_role;
  `);
  for(const file of ['202612170001_agent_bridge.sql','202612180001_reminders.sql','20261219233000_workout_feed.sql','20261218173000_studio_entries.sql','20261219052100_studio_mcp.sql',
    '20261221073721_iphone_widget_connections.sql','20261222000406_universal_widget_counters_scope.sql','20261222034511_multi_entry_connections.sql','20261222050325_connection_labels.sql'])
    await db.exec(migration(file));
  await db.exec(`
    insert into agent_private.connections(owner_id,app,agent,fingerprint,allow_actions)
      values ('${a}','directory','codex','${digest(worker)}',false),('${b}','directory','codex','${digest(worker2)}',false);
    insert into entry_connections(owner_id,fingerprint,scopes,label)
      values ('${a}','${digest(entry)}',array['reminders'],'Synthetic');
    insert into widget_connections(owner_id,fingerprint,scopes) values ('${a}','${digest(w)}',array['reminders']);
    insert into studio_mcp(owner_id,fingerprint,scopes) values ('${a}','${digest(m)}',array['shopping']);
  `);
  const file='20261222053754_platform_connection_rate_limits.sql';
  await db.exec(migration(file));await db.exec(migration(file));
  const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
  async function rpc(token,name,op,args={}){
    await db.exec("reset role; set role anon; set request.headers = '"+JSON.stringify({'x-agent-token':token})+"'");
    return (await q(`select public.${name}($1,$2) as data,current_setting('response.status',true) as status,current_setting('response.headers',true) as headers`,[op,args]))[0];
  }
  // Every allowed claim (including empty) and invalid action counts.
  // Minute budget is a calendar-minute bucket: if the minute rolls over
  // during the 12 calls, the budget legitimately resets, so retry in a
  // fresh bucket instead of flaking. A non-429 within one minute fails.
  const minute=async()=>(await q("select date_trunc('minute',now())::text as m"))[0].m;
  let result;
  for(let attempt=0;;attempt++){
    await db.exec(`reset role; update agent_private.connections set request_minute=null,request_minute_calls=0 where fingerprint='${digest(worker)}'`);
    const start=await minute();
    for(let i=0;i<12;i++) assert.equal((await rpc(worker,'agent_worker','claim')).data,null);
    result=await rpc(worker,'agent_worker','claim');
    if(result.status==='429') break;
    assert.notEqual(await minute(),start,'worker not limited within the same minute bucket');
    assert.ok(attempt<3,'minute bucket kept rolling over');
  }
  assert.ok(Number(JSON.parse(result.headers)[0]['Retry-After'])>=1);
  assert.equal((await rpc(worker2,'agent_worker','claim')).data,null);
  await db.exec("reset role; set role anon; set request.headers = '"+JSON.stringify({'x-agent-token':worker})+"'");
  assert.equal((await q("select public.workout_sync('{\"feed\":{\"days\":[]}}') as data,current_setting('response.status',true) as status"))[0].status,'429');
  await assert.rejects(q("select agent_private.workout_sync_metered_body('{}')"),/permission denied/);
  await assert.rejects(q("select agent_private.worker_metered_body('claim','{}')"),/permission denied/);
  // Separate valid credentials and scopes. Invalid write counts; no payload leak.
  result=await rpc(entry,'add_entry','goal',{title:'Synthetic',target:'x'});assert.equal(result.status,'403');
  result=await rpc(entry,'add_entry','reminder',{title:'Synthetic'});assert.equal(result.data.status,'added');
  await db.exec('reset role');
  assert.equal((await q('select count(*)::int as n from personal_reminders'))[0].n,1);
  assert.equal((await q('select request_day_calls,last_used is not null as heartbeat from entry_connections'))[0].request_day_calls,2);
  await db.exec("update entry_connections set request_day_calls=120,request_day=(now() at time zone 'UTC')::date");
  result=await rpc(entry,'add_entry','reminder',{title:'Not added'});assert.equal(result.status,'429');
  await db.exec("reset role; update agent_private.connections set request_day_calls=360,request_day=(now() at time zone 'UTC')::date;");
  assert.equal((await rpc(worker2,'agent_worker','claim')).status,'429');
  await db.exec("reset role; set role service_role");
  const widgetRead=async kind=>(await q('select olt_widget_read($1,$2) as data',[digest(w),kind]))[0].data;
  assert.equal(await widgetRead('counters'),null);
  assert.equal((await widgetRead('reminders')).kind,'reminders');
  await db.exec("reset role;update widget_connections set request_day_calls=240;set role service_role");
  assert.equal((await widgetRead('reminders')).rate_limited,true);
  assert.ok((await widgetRead('reminders')).retry_after>0);
  await db.exec("reset role;update studio_mcp set day_start=(now() at time zone 'UTC')::date,day_calls=300;set role service_role");
  const mcpResult=(await q("select olt_mcp_read($1,'discover',0) as data",[digest(m)]))[0].data;
  assert.equal(mcpResult.status,'limited');assert.ok(mcpResult.retry_after>0);
  await db.exec("reset role;set role anon");
  await assert.rejects(q('select connection_meter_snapshot()'),/permission denied/);
  await db.exec("reset role;set role authenticated;set test.uid='"+a+"'");
  const usage=(await q('select connection_meter_snapshot() as data'))[0].data;
  assert.equal(usage.length,4);
  assert.equal(usage.find(x=>x.kind==='entries').day_calls,120);
  assert.ok(usage.find(x=>x.kind==='worker').last_used);
  assert.ok(!JSON.stringify(usage).includes(digest(entry)));
  await db.exec("set test.uid='"+b+"'");
  assert.deepEqual((await q('select connection_meter_snapshot() as data'))[0].data.map(x=>x.kind),['worker']);
  await assert.rejects(q("select olt_widget_read($1,'reminders')",[digest(w)]),/permission denied/);
  await assert.rejects(q('select fingerprint from entry_connections'),/permission denied/);
  await db.exec("reset role;delete from agent_private.connections where fingerprint='"+digest(worker)+"';");
  assert.equal((await rpc(worker,'agent_worker','claim')).status,'401');
  await db.exec("reset role;update entry_connections set expires_at=now()-interval '1 second'");
  assert.equal((await rpc(entry,'add_entry','reminder',{title:'Denied'})).status,'401');
  await db.exec("reset role;delete from widget_connections;delete from studio_mcp;set role service_role");
  assert.equal(await widgetRead('reminders'),null);
  assert.equal((await q("select olt_mcp_read($1,'discover',0) as data",[digest(m)]))[0].data,null);
});
test('worker honors Retry-After without sending another request, then stops on auth error',async()=>{
  let now=10000,calls=0;
  const call=createWorker({OLT_AGENT_TOKEN:secret('olt_'),OLT_SUPABASE_URL:'https://example.supabase.co',OLT_PUBLISHABLE_KEY:'sb_publishable_test'},
    async()=>{calls++;return new Response(null,{status:calls===1?429:401,headers:{'Retry-After':'120'}});},false,()=>now);
  await assert.rejects(call('claim'),e=>e.status===429&&e.retryAfter===120);
  await assert.rejects(call('claim'),e=>e.status===429);assert.equal(calls,1);
  now+=120000;await assert.rejects(call('claim'),e=>e.status===401);
  await assert.rejects(call('claim'),e=>e.status===401);assert.equal(calls,2);
});
test('edge adapters forward exact retry-after seconds',async()=>{
  const wr=await widget(new Request('https://example.test/widgets?kind=reminders',{headers:{Authorization:'Bearer '+secret('olt_widget_')}}),async()=>({rate_limited:true,retry_after:4321}));
  assert.equal(wr.status,429);assert.equal(wr.headers.get('retry-after'),'4321');
  const mr=await mcp(new Request('https://example.test/olt-mcp',{method:'POST',headers:{Authorization:'Bearer '+secret('olt_read_'),'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'ping'})}),async()=>({status:'limited',retry_after:321}));
  assert.equal(mr.status,429);assert.equal(mr.headers.get('retry-after'),'321');
});
test('Vercel layout returns 429 and Retry-After when all scoped panel reads are limited',async t=>{
  const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async()=>new Response(null,{status:429,headers:{'Retry-After':'900'}});
  const {default:api}=await import('../api/widgets.js');
  let status,headers={},body;
  const res={setHeader:(key,value)=>{headers[key]=value;},status:code=>{status=code;return res;},json:value=>{body=value;}};
  await api({method:'GET',headers:{authorization:'Bearer '+secret('olt_widget_')},query:{kind:'layout',view:'dashboard'}},res);
  assert.equal(status,429);assert.equal(headers['Retry-After'],'900');assert.equal(body.error,'rate_limited');
});
