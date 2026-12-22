import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { handle } from '../supabase/functions/olt-mcp/handler.js';

const token='olt_read_'+randomBytes(32).toString('hex');
const digest=createHash('sha256').update(token).digest('hex');
const url='https://example.test/functions/v1/olt-mcp';
const request=(payload, headers={})=>new Request(url,{method:'POST',
  headers:{'content-type':'application/json',authorization:'Bearer '+token,...headers},
  body:JSON.stringify(payload)});
const call=(name,args={})=>({id:1,jsonrpc:'2.0',method:'tools/call',params:{name,arguments:args}});

test('HTTP boundary rejects browser origins, signed-out calls, batches and extra arguments',async()=>{
  const valid=call('olt_read_shopping');
  let reads=0;
  const read=async()=>{reads++;return null;};
  for(const [req,status] of [
    [request(valid,{authorization:''}),401],[request(valid,{origin:'https://example.test'}),403],
    [request([valid]),400],[request({...valid,id:'x'.repeat(17000)}),400],
    [request(valid,{'content-type':'text/plain'}),415],[new Request(url),405]
  ]) assert.equal((await handle(req,read)).status,status);
  for(const body of [call('olt_read_history',{owner_id:'other'}),call('olt_read_goals',{offset:-1}),call('olt_add_expense')]){
    assert.equal((await (await handle(request(body),read)).json()).error.code,-32602);
  }
  assert.equal(reads,0);
  assert.equal((await handle(request(valid),read)).status,401);
});

test('studio grants enforce isolation, scopes, expiration, limits and revocation',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const a=randomUUID(),b=randomUUID();
  await db.exec(`
    create schema auth;
    create role authenticated; create role anon; create role service_role bypassrls;
    create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
    grant usage on schema auth to authenticated;
    create table studio_access(user_id uuid primary key);
    insert into studio_access values ('${a}'),('${b}');
    grant select on studio_access to authenticated;
    create table studio_list(owner_id uuid,title text,checked boolean,created_at timestamptz,id integer);
    insert into studio_list values ('${a}','Bread',false,now(),1),('${b}','Private',false,now(),2);
    create table personal_reminders(owner_id uuid,title text,due_date date,status text,slug uuid);
    create table rental_entries(owner_id uuid,title text,kind text,date date,priority text,done boolean,id uuid);
    create table workout_days(owner_id uuid,day date,title text,plan text);
    create table families(id uuid,user_id uuid);
    create table kids(id text,name text,family_id uuid);
    create table goals(id text,kid_id text,title text,active boolean);
    create table goal_logs(goal_id text,kid_id text,date date);
    create table studio_answers(owner_id uuid,question text,answer text,app text,id uuid,created_at timestamptz);
  `);
  await db.exec(readFileSync('supabase/migrations/20261219052100_studio_mcp.sql','utf8'));
  const role=(name,uid=a)=>db.exec(`reset role; set role ${name}; set test.uid='${uid}'`);
  const read=async (hash,op,offset)=>(await db.query('select olt_mcp_read($1,$2,$3) as result',[hash,op,offset])).rows[0].result;
  await role('authenticated');
  // Match PostgREST's implicit primary key in the returned columns.
  const create = () => db.query(`with inserted as (
    insert into studio_mcp(fingerprint,scopes) values($1,array['workouts'])
    returning expires_at,id,last_used,owner_id,scopes
  ) select id,scopes,last_used,expires_at from inserted`,[digest]);
  await assert.rejects(create(),/permission denied/);
  await db.exec('reset role');
  await db.exec(readFileSync('supabase/migrations/20261219192100_mcp_creation_returning.sql','utf8'));
  await role('authenticated');
  const {id,scopes}=(await create()).rows[0];
  assert.deepEqual(scopes,['workouts']);
  // This fixture has no entry table; create the unrelated table needed by the labels migration.
  await db.exec('reset role; create table entry_connections(label text);');
  await db.exec(readFileSync('supabase/migrations/20261222050325_connection_labels.sql','utf8'));
  await role('authenticated');
  assert.equal((await db.query('select label from studio_mcp')).rows[0].label,'MCP client');
  assert.equal((await db.query("update studio_mcp set label='Test client' where id=$1 returning label",[id])).rows[0].label,'Test client');
  await assert.rejects(db.query("update studio_mcp set scopes=array['history']"),/permission denied/);
  await assert.rejects(db.query('update studio_mcp set owner_id=$1',[b]),/permission denied/);
  await assert.rejects(read(digest,'shopping',0),/permission denied/);
  await assert.rejects(db.query('select fingerprint from studio_mcp'),/permission denied/);
  await role('authenticated',b);
  assert.equal((await db.query('select owner_id from studio_mcp')).rows.length,0);
  assert.equal((await db.query("update studio_mcp set label='Other' where id=$1 returning id",[id])).rows.length,0);
  assert.equal((await db.query('delete from studio_mcp returning id')).rows.length,0);
  await role('anon');
  await assert.rejects(read(digest,'shopping',0),/permission denied/);
  await role('service_role');
  assert.deepEqual(await read(digest,'discover',0),{scopes:['workouts']});
  assert.deepEqual(await read(digest,'shopping',0),{status:'denied'});
  await role('authenticated');
  assert.equal((await db.query('delete from studio_mcp where id=$1 returning id',[id])).rows.length,1);
  const replacement=(await db.query("insert into studio_mcp(fingerprint,scopes) values($1,array['shopping']) returning id,owner_id",[digest])).rows[0];
  assert.equal(replacement.owner_id,a);
  await role('service_role');
  assert.deepEqual(await read(digest,'history',0),{status:'denied'});
  const result=await handle(request(call('olt_read_shopping')),read);
  assert.deepEqual(JSON.parse((await result.json()).result.content[0].text).records,[{title:'Bread',checked:false}]);
  await role('postgres');
  await db.exec("update studio_mcp set scopes=array['goals','reminders','history','rentals','workouts']");
  await role('service_role');
  for (const op of ['goals','reminders','history','rentals','workouts']) assert.deepEqual(await read(digest,op,0),{items:[]});
  await db.exec("update studio_mcp set day_start=(now() at time zone 'UTC')::date,day_calls=300");
  assert.equal((await handle(request(call('olt_read_goals')),read)).status,429);
  await role('postgres');
  await db.exec("update studio_mcp set expires_at=now()");
  assert.equal(await read(digest,'discover',0),null);
  await db.exec("update studio_mcp set expires_at=now()+interval '1 day',day_calls=0");
  await role('authenticated');
  assert.equal((await db.query('delete from studio_mcp where id=$1 returning id',[replacement.id])).rows.length,1);
  await role('service_role');
  assert.equal(await read(digest,'discover',0),null);
});
