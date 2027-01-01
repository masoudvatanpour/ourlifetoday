import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as scoring from '../supabase/functions/olt-score/score.js';

const part=(scoreType,extra={})=>({scoreType,title:'Circuit',unit:'IMPERIAL',sets:1,divisions:['Rx','Scaled'],...extra});
const timed=part('FOR_TIME',{description:'Alternate rounds with a partner. 18 minute cap.'});
const input='Metcon Auto: 8 rounds\n17 with partner\n4 with 75 lb, rest with 55';
const suggestion=(sets,index=0)=>({missing:'none',modified:false,rows:[{index,sets}]});
const answer=plan=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(plan)}}]});

// Execute the actual handler with in-memory auth, model and provider adapters.
// No credentials, external requests, provider IDs or production data.
async function simulate({entry=input,plan,op='log',answer:entryFields,prior=[],anonymous=false,uncertain=false}={}){
 const calls=[],writes=[],gates=[];
 const db={
  auth:{getUser:async()=>({data:{user:anonymous?null:{id:'fixture'}}})},
  rpc:async(name,args)=>{
   if(name==='olt_pushpress_credential')return {data:{credential:'fake-token'}};
   gates.push(args.action);
   return {data:true};
  },
  from:()=>({upsert:async()=>({error:null})})
 };
 const fetch=async(url,options)=>{
  const body=JSON.parse(options.body);
  if(body.messages){
   calls.push('model');
   assert.equal(body.store,false);
   assert.equal(body.response_format.type,'json_schema');
   assert.equal(body.response_format.json_schema.strict,true);
   const {context,input:original,division}=JSON.parse(body.messages[1].content);
   assert.equal(original,entry);
   assert.equal(division,'scaled');
   assert.deepEqual(context[0].fields,['minutes','seconds']);
   assert.deepEqual(body.response_format.json_schema.schema.properties.rows.items.properties.sets.items.required,['minutes','seconds']);
   assert.doesNotMatch(options.body,/fake-token|private-id|stored-note/);
   return answer(plan);
  }
  const {query,variables:v}=body;
  const response=data=>Response.json({data});
  if(query.includes('getClassTypes')){
   calls.push('types');
   return response({getClassTypes:[{uid:'fixture',name:'CrossFit'}]});
  }
  if(query.includes('getWorkoutOfDay')){
   calls.push('form');
   return response({getWorkoutOfDay:[{uid:'private-id',classTypeId:1,parts:[{...timed,workoutPartUid:'fixture'}]}]});
  }
  if(query.includes('workoutGetScores')){
   calls.push('read');
   return response({workoutGetScores:{scores:prior.concat(writes.map(w=>({mine:true,id:42,sets:w.s,division:w.v,athleteComment:w.a}))) }});
  }
  if(query.includes('workoutLogScore')){
   calls.push('save');
   if(uncertain)throw Error('connection lost');
   writes.push(v);
   return response({workoutLogScore:{id:42}});
  }
  assert.fail('unexpected request');
 };
 let handler;
 const source=readFileSync('supabase/functions/olt-score/index.js','utf8').replace(/^import .*$/gm,'');
 const deno={serve:fn=>{handler=fn},env:{get:name=>({PUSHPRESS_POLICY_CONFIRMED:'yes',PUSHPRESS_PERMISSION:'reserve'})[name]}};
 const adapters={...scoring,createClient:()=>db,identity:()=>{},Deno:deno,fetch};
 Function(...Object.keys(adapters),source)(...Object.values(adapters));
 const req=new Request('https://example.test',{method:'POST',body:JSON.stringify({
  date:new Date().toISOString().slice(0,10),input:entry,division:'scaled',requestId:'fixture',op,answer:entryFields
 })});
 const original=globalThis.fetch;
 try{
  globalThis.fetch=fetch;
  const result=await (await handler(req)).json();
  return {calls,writes,gates,result};
 }finally{globalThis.fetch=original}
}

test('time-only partner form asks for a finish even if the model suggests the cap or round count',async()=>{
 for(const plan of [{missing:'time',modified:false,rows:[]},suggestion([{minutes:18,seconds:0}]),suggestion([{minutes:8,seconds:17}])]){
  const {calls,result}=await simulate({entry:input+'\n18 min cap',plan});
  assert.deepEqual(calls,['types','form','read','model']);
  assert.equal(result.question?.label,'Team finish time');
  assert.match(result.error,/Nothing sent/);
 }
});

test('supplemental time retains the original draft, sends once, verifies and syncs',async()=>{
 const {result,calls,writes,gates}=await simulate({entry:input+'\nFinish time: 14:09',plan:suggestion([{minutes:14,seconds:9}])});
 assert.deepEqual(calls,['types','form','read','model','save','read']);
 assert.deepEqual(gates,['start','check','verified']);
 assert.equal(result.error,null);
 assert.equal(writes[0].v,'Scaled');
 assert.deepEqual(writes[0].s,[{primaryScore:14,secondaryScore:9}]);
 assert.match(writes[0].a,/8 rounds\n17 with partner\n4 with 75 lb, rest with 55/);
});

test('signed out, read, prior results and uncertain writes have no unintended effects',async()=>{
 assert.deepEqual((await simulate({anonymous:true})).calls,[]);
 assert.deepEqual((await simulate({op:'read'})).calls,['types','form','read']);
 const args={entry:'Metcon Auto: 7:05',plan:suggestion([{minutes:7,seconds:5}])};
 const existing=await simulate({...args,prior:[{id:2,mine:true,athleteComment:'stored-note'}]});
 assert.equal(existing.writes.length,0);
 assert.match(existing.result.error,/skipped/);
 const failed=await simulate({...args,uncertain:true});
 assert.deepEqual(failed.calls.slice(-2),['save','read']);
 assert.equal(failed.gates.at(-1),'uncertain');
 assert.match(failed.result.error,/unconfirmed/);
});

test('whole rounds imply zero extras only for a rounds form, even with mixed loads in notes',async t=>{
 const mock=t.mock.method(globalThis,'fetch',async()=>answer(suggestion([{rounds:17,reps:55}])));
 const rows=await scoring.interpret([part('FOR_ROUNDS_REPS')],input,'scaled','fixture');
 assert.equal(mock.mock.callCount(),1);
 assert.deepEqual(rows[0].sets,[{primaryScore:8,secondaryScore:0}]);
});

test('accept spoken time, total seconds, reps and multi-set prescriptions',async t=>{
 let plan;
 t.mock.method(globalThis,'fetch',async()=>answer(plan));
 for(const entry of ['Metcon Auto: 7 minutes and 9 seconds','finished in 429 seconds']){
  plan=suggestion([{minutes:7,seconds:9}]);
  const [row]=await scoring.interpret([timed],entry,'rx','fixture');
  assert.deepEqual(row.sets,[{primaryScore:7,secondaryScore:9}]);
 }
 plan=suggestion([{reps:43}]);
 const [reps]=await scoring.interpret([part('FOR_REPS')],'Metcon Auto: 43 reps\n75 lb','rx','fixture');
 assert.equal(reps.sets[0].secondaryScore,null);
 const lift=part('FOR_WEIGHT',{title:'Squat',sets:3,description:'Back squats 5-3-1'});
 plan=suggestion([5,3,1].map(reps=>({reps,weight:80})));
 const [row]=await scoring.interpret([lift],'Strength: Squat 80','rx','fixture');
 assert.deepEqual(row.sets.map(s=>s.primaryScore),[5,3,1]);
});

test('reject unsupported fields, wrong form, invented scores and overlong set lists',async t=>{
 let plan;
 t.mock.method(globalThis,'fetch',async()=>answer(plan));
 for(plan of [suggestion([{minutes:5,seconds:4}]),suggestion([{reps:4,weight:75}]),suggestion([{reps:4}],9),suggestion([{reps:75}]),suggestion([{reps:4},{reps:4}])]){
  await assert.rejects(scoring.interpret([part('FOR_REPS')],'Metcon Auto: 4 reps\n75 lb','rx','fixture'));
 }
 await assert.rejects(scoring.interpret([part('OTHER')],input,'scaled','fixture'),/unsupported/);
});

test('explicit form entry rechecks the live schema and skips the model',async()=>{
 const {result:{revision}}=await simulate({op:'read'});
 const answer={index:0,revision,division:'Scaled',sets:[{minutes:12,seconds:7}]};
 const args={op:'manual',entry:'partner workout',answer};
 const {calls,writes}=await simulate(args);
 assert.deepEqual(calls,['types','form','read','save','read']);
 assert.deepEqual(writes[0].s,[{primaryScore:12,secondaryScore:7}]);
 for(const override of [{revision:'old'},{division:'unsupported'},{sets:[{minutes:12,seconds:60}]},{sets:[{rounds:5,reps:0}]},{index:4}]){
  const result=await simulate({...args,answer:{...answer,...override}});
  assert.deepEqual(result.calls,['types','form','read']);
  assert.match(result.result.error,/Nothing sent/);
 }
});
