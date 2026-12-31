import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { operations, validArgs } from '../supabase/functions/olt-mcp/operations.js';
const sql=p=>readFileSync(p,'utf8');

test('training scopes, repeated workouts, import privacy and permission changes',async t=>{
 const db=new PGlite(); t.after(()=>db.close());
 await db.exec(`
  create role service_role;create role anon;create role authenticated;
  create schema auth;create table auth.users(id uuid primary key);
  create function auth.jwt() returns jsonb language sql as $$ select current_setting('request.jwt.claims')::jsonb $$;
  create function auth.uid() returns uuid language sql as $$ select (auth.jwt()->>'sub')::uuid $$;
 `);
 await db.exec(sql('tests/delegated.fixture.sql'));
 for(const file of ['20261228234000_delegated_access','20261229180500_oauth_client_binding','20261229230000_mcp_operations']){
   await db.exec(sql('supabase/migrations/'+file+'.sql').replaceAll('public.','fixture.'));
 }
 await db.exec(`
  create table fixture.workout_score_days(owner_id uuid,session_date date,scores jsonb);
  create table fixture.workout_result_logs(owner_id uuid,session_date date,status text,division text,result_text text,id uuid,created_at timestamptz);
  create table fixture.workout_personal_records(owner_id uuid,movement text,record_lb numeric,recorded_on date);
  create table fixture.workout_schedule(id integer,payload jsonb,updated_at timestamptz);
  create table fixture.workout_reservations(owner_id uuid,session_date date,status text,session_start timestamptz,session_end timestamptz,
    skipped_at timestamptz,withdraw_state text,auto_logged boolean,correction_needed boolean,updated_at timestamptz,id uuid);
  insert into fixture.workout_feed values(1,'{"gym":"Example","days":[{"date":"2020-05-01","parts":[{"kind":"Metcon","name":"Tempo","movements":[{"name":"Row","total":"500m"}]}]}]}',now());
 `);
 await db.exec(sql('supabase/migrations/20261231220751_workout_intelligence.sql').replaceAll('public.','fixture.'));
 const value=async (q,...params)=>(await db.query('select '+q+' as v',params)).rows[0].v;
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const login=async n=>value("set_config('request.jwt.claims',$1,false)",JSON.stringify({sub:id(n),app_metadata:{provider:'google'}}));
 const action=(name,data={})=>value('fixture.workout_comparisons($1,$2)',name,data);
 const call=(name,args={},token='active')=>value('fixture.olt_delegated_call($1,$2,0,$3)',token,name,args);
 for(let n=1;n<=7;n++){
  await db.query('insert into auth.users values ($1)',[id(n)]);
  await db.query('insert into fixture.workout_settings values ($1,true)',[id(n)]);
 }
 await db.query("insert into fixture.studio_access values ($1,'owner')",[id(1)]);
 await login(1);
 assert.equal(await value("has_function_privilege('anon','fixture.workout_comparisons(text,jsonb)','execute')"),false);
 assert.equal(await value("has_function_privilege('authenticated','agent_private.training_read(uuid,text,jsonb,integer)','execute')"),false);
 const scopes=['gym_overview','workout_history','workout_progress','training_summary','gym_benchmarks','compare_athlete','get_workout_status'];
 await value("fixture.olt_client_grants('approve',null,$1,repeat('a',43),repeat('1',64))",scopes);
 assert.equal(await value("fixture.olt_exchange_v2('authorization_code',repeat('1',64),repeat('a',43),'active','refresh','https://chatgpt.com/oauth/client.json',false)"),'olt.read');
 assert.deepEqual((await call('discover')).scopes,scopes);
 assert.equal((await call('workouts')).status,'denied');
 assert.equal((await call('gym_overview')).items[0].archived_days,1);
 const row=(date,n)=>({date,title:'Sprint',kind:'time',sets:[[n,0]],unit:'',division:'rx'});
 const upload=rows=>action('import',{rows,mine:true});
 const rows=[row('2020-01-01',10),{...row('2021-01-01',8),title:'SPRINT!'}, {...row('2022-01-01',7),division:'scaled'},
  {...row('2023-01-01',6),variant:'short course'}];
 await upload(rows);await upload(rows);
 assert.equal((await action('status')).imports,4);
 await assert.rejects(upload([row('2020-02-01',9),{...row('2020-02-02',9),sets:[[2,60]]}]));
 await assert.rejects(action('import',{rows}));
 await assert.rejects(upload([row('2020-02-01',9),row('2020-02-01',9)]));
 const prog=await call('workout_progress',{workout:'sprint'});
 assert.equal(prog.items.length,3);
 assert.equal(prog.items[0].attempts,2);
 assert.equal(prog.items[0].improvement,120);
 assert.equal(prog.items[0].improvement_pct,20);
 assert.equal((await call('training_summary')).items[0].scored_parts,4);
 await db.query("insert into fixture.workout_score_days values($1,'2020-05-01',$2)",[id(1),JSON.stringify([{title:'Tempo',division:'Rx',type:'Rounds/Reps',sets:[{primaryScore:4,secondaryScore:9}],note:'OWNER NOTE'}])]);
 assert.equal((await call('workout_history',{movement:'Row'})).items[0].note,'OWNER NOTE');
 assert.equal((await call('get_workout_status',{date:'2020-05-01'})).items[0].result,'logged');
 assert.deepEqual((await call('compare_athlete')).items,[]);
 for(let n=2;n<=6;n++){
  await login(1);const code=(await action('invite',{label:'Coach'})).invite;
  await login(n);
  await assert.rejects(action('invite',{label:'Other'}));
  assert.equal((await action('inspect',{code})).viewer,'Coach');
  await assert.rejects(action('join',{code,viewer:'Coach',pool:true}));
  await action('join',{code,viewer:'Coach',alias:'Peer'+n,consent:true,direct:n===2,pool:true});
  await assert.rejects(action('inspect',{code}));
  await upload([row('2020-01-01',n+6),row('2021-01-01',8)]);
  if(n<6)assert.deepEqual((await call('gym_benchmarks')).items,[]);
 }
 assert.equal((await call('compare_athlete')).items.length,1);
 assert.equal((await call('compare_athlete',{alias:'peer2'})).items[0].comparison.outcome,'tie');
 assert.deepEqual((await call('compare_athlete',{alias:'peer3'})).items,[]);
 const pool=await call('gym_benchmarks');
 assert.equal(pool.items.length,2);
 assert.equal(pool.items[0].comparison.percentile_midrank,50);
 assert.equal(pool.items[1].comparison.median,600);
 assert.doesNotMatch(JSON.stringify(pool),/Peer|other_sets|OWNER NOTE/);
 await login(2);await action('revoke');
 assert.deepEqual((await call('gym_benchmarks')).items,[]);
 assert.deepEqual((await call('compare_athlete',{alias:'peer2'})).items,[]);
 await action('erase');assert.equal((await action('status')).imports,0);
 await login(1);
 await db.query("insert into fixture.workout_score_days values($1,'2020-05-02',$2)",[id(1),JSON.stringify([{title:'Tempo',division:'Rx',type:'Rounds/Reps',sets:[{primaryScore:5,secondaryScore:1}]}])]);
 await db.query("update fixture.workout_feed set payload=$1 where id=1",[{days:[
   {date:'2020-05-02',parts:[{kind:'Metcon',name:'Tempo',movements:[{name:'Row',total:'500m',note:'changed load'}]}]},
   {date:'2020-05-03',parts:[{name:'Rest',movements:null}]}
 ]}]);
 assert.equal((await call('workout_progress',{workout:'Tempo'})).items.length,2);
 const lift=(date,rep,unit,load)=>({date,kind:'weight',title:'Squat',unit,division:'rx',sets:[[rep,load]]});
 await upload([lift('2020-06-01',3,'lb',85),lift('2021-06-01',3,'lb',95),lift('2022-06-01',1,'lb',115),lift('2023-06-01',3,'kg',44)]);
 const squats=(await call('workout_progress',{workout:'Squat'})).items;
 assert.equal(squats.length,3);
 assert.equal(squats[0].improvement,10);
 const circuit=(date,a,b)=>({date,kind:'rounds',title:'Circuit',unit:'',division:'rx',sets:[[a,b]]});
 await upload([circuit('2020-07-01',2,18),circuit('2021-07-01',3,0)]);
 const rounds=(await call('workout_progress',{workout:'Circuit'})).items[0];
 assert.equal(rounds.vs_previous,'improved');
 assert.equal(rounds.improvement_pct,null);
 await db.query("insert into fixture.workout_result_logs(owner_id,session_date,status,division,result_text) values($1,'2020-04-01','logged','rx','Easy run')",[id(1)]);
 assert.equal((await call('workout_history',{movement:'run'})).items[0].origin,'legacy');
 assert.equal((await call('training_summary')).items[0].logged_days,13);
 await db.query("update agent_private.training_shares set expires=now()-interval '1 second'");
 assert.deepEqual((await call('gym_benchmarks')).items,[]);
 await db.query('update fixture.workout_settings set enabled=false where owner_id=$1',[id(1)]);
 assert.equal(await value('(select count(*)::int from agent_private.training_shares)'),0);
 assert.equal((await call('workout_history')).status,'denied');
});

import {parseTrainingCSV,example,columns} from '../src/lib/trainingImport.js';
test('personal CSV supports quoted names, units and distinct score formats without silently repairing bad data',()=>{
  const rows=parseTrainingCSV(example);
  assert.deepEqual(rows.map(x=>x.sets),[[[8,20]],[[4,8]],[[3,95],[3,105]]]);
  const read=x=>parseTrainingCSV(columns+'\n2024-02-29,'+x,'2025-01-01')[0];
  assert.equal(read('"Name, ""A""",rx,reps,30,').title,'Name, "A"');
  assert.deepEqual(read('Strength,Rx,kg,4×20.25,').sets,[[4,20.25]]);
  assert.equal(parseTrainingCSV('date,workout,division,type,score\n2024-02-01,Sprint,Rx,time,1:45')[0].unit,'');
  for(const bad of ['Sprint,Rx,time,9:75,','Lift,Rx,lb,8x,','Sprint,Pro,reps,45,','"Name,rx,reps,5,','Circuit,Rx,rounds,0+0,'])assert.throws(()=>read(bad));
  assert.throws(()=>parseTrainingCSV(example+'\n2025-04-10,SPRINT!,Rx,time,8:19,'));
  assert.throws(()=>parseTrainingCSV(example,'2023-02-01'));
});
test('MCP filters reject bad dates, identity overrides, aliases in pools and unsupported page sizes',()=>{
  for(const op of ['gym_overview','training_summary','workout_history','workout_progress','gym_benchmarks','compare_athlete']){
    assert.ok(operations[op] && validArgs(op,{}));
    assert.ok(validArgs(op,{from:'2024-02-29',to:'2026-01-01'}));
    for(const args of [null,{owner_id:'test'},{to:'2024-04-31'},{from:'2025-01-01',to:'2024-01-01'},{offset:1000}])assert.equal(validArgs(op,args),false);
  }
  assert.ok(validArgs('compare_athlete',{alias:'Test',division:'rx',offset:40}));
  assert.ok(!validArgs('gym_benchmarks',{alias:'Test'}));
});
