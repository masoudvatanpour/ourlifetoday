import test from 'node:test';
import assert from 'node:assert/strict';
import {inspect,day,execute,transport,identity} from '../supabase/functions/olt-pushpress/member.js';
import {handler} from '../supabase/functions/olt-pushpress/handler.js';

const now=Date.parse('2031-01-02T18:00:00Z');
const start='2031-01-02T20:00:00Z', end='2031-01-02T21:00:00Z';
const who={c:'gym',u:'user'};
const row={uuid:'res',calendarItemUuid:'class',clientUuid:'gym',clientUserUuid:'member',reservationStart:start,
 isActive:true,isCancelled:false,waitlisted:false,lateCancel:false};
const session={uuid:'class',typeName:'CrossFit',title:'CrossFit',startDatetime:start,endDatetime:end,spotsAvailable:2};
const job={session_start:start,session_end:end,session_date:day(start),class_type:'CrossFit',status:'booking',join_waitlist:true};
const cancel={...job,status:'cancel_requested'};
async function simulate({j=job,terms={},before=[],after=[row],classes=[session],clock=now,fence=true,timeout=false}={}){
 const effects=[];
 let read=0;
 const api=async(name,input)=>{
   if(name==='ownership')return {item:null};
   if(name==='profile')return {me:{firstName:'Sample',userUuid:'user',clientUuid:'gym',clientUserUuid:'member',subscriptions:[{active:true,subscriptionUuid:'plan'}]}};
   if(name==='gym')return {uuid:'gym',company:'Sample Gym'};
   if(name==='schedule')return {classes};
   if(name==='reservations')return {mine:read++?after:before};
   if(name==='detail')return {item:{...classes.find(x=>x.uuid===input.id),calendarItemType:{name:'CrossFit'},price:0,registrationStartOffset:1440,registrationEndOffset:0,registrationLateCancelOffset:30,...terms}};
   effects.push([name,input]);
   if(timeout)throw Error('private upstream text');
   return {createReservation:{uuid:'res'},cancelReservation:{uuid:'res'}};
 };
 const outcome=await execute(api,who,j,()=>fence,()=>clock);
 return {...outcome,effects};
}
test('exact booking and withdrawal require a confirming second read',async()=>{
 assert.deepEqual((await simulate()).effects,[['reserve',{i:'class',m:'member',s:'plan'}]]);
 assert.equal((await simulate()).status,'booked');
 assert.equal((await simulate({after:[]})).status,'verifying');
 const withdrawn=await simulate({j:cancel,before:[row],after:[]});
 assert.equal(withdrawn.status,'cancelled');
 assert.deepEqual(withdrawn.effects,[['cancel',{r:'res'}]]);
 assert.equal((await simulate({j:cancel,before:[row]})).status,'verifying');
 assert.equal((await simulate({after:[{...row,waitlisted:true}]})).status,'waitlisted');
});
test('no external write for ambiguous sessions, wrong identity, penalties, duplicate, payment or fee window',async()=>{
 for(const opts of [{classes:[]},{classes:[session,session]},{classes:[{...session,title:'Open Gym'}]},
   {classes:[{...session,typeName:'HIIT'}]},{j:cancel,before:[]},{j:cancel,before:[{...row,lateCancel:true}]},
   {j:cancel,before:[row],clock:Date.parse(start)-29*60000},{j:cancel,before:[row],terms:{registrationLateCancelOffset:150}},
   {before:[{...row,clientUserUuid:'other'}]},{before:[row]},{terms:{price:25}},{terms:{price:null}},
   {fence:false},{j:{...job,previous_attempt:true}},{terms:{spotsAvailable:0}},{terms:{registrationStartOffset:30}}]){
     assert.equal((await simulate(opts)).effects.length,0);
 }
 assert.equal((await simulate({terms:{registrationStartOffset:30}})).status,'defer');
 assert.equal((await simulate({terms:{spotsAvailable:0}})).reason,'waitlist_review');
 assert.equal((await simulate({before:[row]})).status,'booked');
 const result=await simulate({timeout:true});
 assert.equal(result.status,'verifying');
 assert.equal(result.effects.length,1);
 assert.ok(!JSON.stringify(result).includes('private'));
});
test('transport stops on authorization failure, backs off only reads and never redirects',async()=>{
 for(const status of [401,403,429,503]){
  let n=0;
  const api=transport('sample',async(_,opts)=>{assert.equal(opts.redirect,'error');n++;return new Response(null,{status});},async()=>{});
  await assert.rejects(api('profile'));
  if(status<429)await assert.rejects(api('profile'));
  assert.equal(n,status<429?1:2);
  n=0;
  await assert.rejects(api('reserve'));
  assert.equal(n,status<429?0:1);
 }
 assert.throws(()=>identity('a.'+Buffer.from('{"exp":1}').toString('base64url')+'.b'),/expired/);
});
test('disabled executor makes no external request, ignores arbitrary operations and rejects unauthenticated triggers',async()=>{
 let calls=0;
 const client=handler({env:()=>undefined,authorize:async x=>x==='owner'?'owner':null,control:()=>{calls++;throw Error('denied');},send:()=>{calls++;}});
 for(const op of ['check','claim','enable']){
  const r=await client(new Request('https://example.invalid',{method:'POST',headers:{authorization:'owner'},body:JSON.stringify({op})}));
  assert.ok(r.status>=400);
 }
 assert.equal((await client(new Request('https://example.invalid',{method:'POST'}))).status,403);
 assert.equal(calls,0);
});

test('owner status and check agree on token format without exposing credentials or contacting the provider on malformed input',async()=>{
 const sample='abc.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,clientUuid:'demoClient',userUuid:'demoUser'})).toString('base64url')+'.xyz';
 for(const [value,issue] of [['   ','missing_token'],['opaque','token_parts'],[JSON.stringify({accessToken:sample}),'token_object'],
 ['a.e30.b','token_expiry'],['a.a.b','token_payload'],['a.….b','token_short'],['a.b.c,','token_chars'],['a.b. c','token_space'],
 ['a.'+Buffer.from('{"exp":4000000000}').toString('base64url')+'.b','token_gym'],
 ['a.'+Buffer.from('{"exp":4000000000,"clientUuid":"gym"}').toString('base64url')+'.b','token_member'],[sample,null],[' "Bearer '+sample+'" ',null]]){
   let calls=0;
   const serve=handler({env:k=>({PUSHPRESS_PERMISSION:'read',PUSHPRESS_JWT:value})[k],authorize:async()=>'owner',control:async()=>({run:'test'}),send:async()=>{calls++;throw Error('unexpected');}});
   const invoke=async op=>(await serve(new Request('https://example.test',{method:'POST',body:JSON.stringify({op})}))).json();
   const status=await invoke('status');
   assert.equal(status.tokenIssue,issue);
   assert.equal(status.configured,!issue);
   assert.equal(JSON.stringify(status).includes(sample),false);
   if(issue)assert.deepEqual(await invoke('check'),{error:issue});
   assert.equal(calls,0);
 }
});

test('owner check reads the gym company and verifies gym identity before schedule and reservations',async()=>{
 const token='abc.'+Buffer.from(JSON.stringify({exp:4000000000,clientUuid:'gym',userUuid:'user'})).toString('base64url')+'.xyz';
 for(const [gym,error] of [[{uuid:'gym',company:'Sample Gym'},null],[{uuid:'gym',name:'Sample Gym'},null],
   [{uuid:'other',company:'Sample Gym'},'identity'],[{company:'Sample Gym'},'identity'],[{uuid:'gym',company:' '},'schema']]){
   const actions=[],methods=[];
   const date=day(Date.now());
   const time=new Date(date+'T20:00:00Z').toISOString();
   const results=[{data:{me:{clientUuid:'gym',userUuid:'user',clientUserUuid:'member',firstName:'Sample'}}},gym,
     {data:{classes:[{...session,startDatetime:time,endDatetime:new Date(Date.parse(time)+3600000).toISOString()}]}},{data:{mine:[{...row,reservationStart:time}]}}];
   const serve=handler({env:k=>({PUSHPRESS_PERMISSION:'read',PUSHPRESS_JWT:token})[k],authorize:async()=>'owner',
     control:async op=>{actions.push(op);return {run:'test'};},
     send:async(_,opts)=>{methods.push(opts.method);return Response.json(results.shift());}});
   const response=await serve(new Request('https://example.test',{method:'POST',body:JSON.stringify({op:'check',date})}));
   const body=await response.json();
   assert.deepEqual(actions,['check',error?'halt':'health']);
   assert.deepEqual(methods,error?['POST','GET']:['POST','GET','POST','POST']);
   if(error)assert.deepEqual(body,{error});
   else{
     assert.equal(body.profile.gym,'Sample Gym');
     assert.equal(body.profile.classes.length,1);
     assert.deepEqual(body.profile.bookings,[{start:time,status:'booked',crossfit:true}]);
   }
 }
});

test('schedule and reservation times normalize explicit offsets and epoch values, with field-specific failures',async()=>{
 const read=(fields={},booking={})=>inspect(async name=>({
   profile:{me:{firstName:'Test',clientUuid:'gym',userUuid:'user',clientUserUuid:'member'}},
   gym:{uuid:'gym',company:'Sample Gym'},schedule:{classes:[{...session,...fields}]},
   reservations:{mine:[{...row,...booking}]}
 })[name],who,job.session_date);
 for(const t of [Date.parse(start),String(Date.parse(start)),Date.parse(start)/1000,'2031-01-02 12:00:00-0800','2031-01-02T20:00:00.000000Z']){
   const result=await read({startDatetime:t},{reservationStart:t});
   assert.equal(result.sessions[0].start,new Date(start).toISOString());
   assert.equal(result.mine[0].reservationStart,result.sessions[0].start);
 }
 assert.equal(day('2031-07-02T06:59:59Z'),'2031-07-01');
 assert.equal(day('2031-01-02T07:59:59Z'),'2031-01-01');
 await assert.rejects(read({startDatetime:'2031-01-02T12:00:00'}),/class_start_zone/);
 await assert.rejects(read({endDatetime:null}),/class_end/);
 await assert.rejects(read({startDatetime:'2031-01-02T07:59:59Z'}),/class_date/);
 await assert.rejects(read({startDatetime:'2031-02-30T20:00:00Z'}),/class_start/);
 await assert.rejects(read({uuid:null}),/class_id/);
 await assert.rejects(read({},{reservationStart:'2031-01-02 12:00:00'}),/booking_start_zone/);
 await assert.rejects(read({},{waitlisted:null}),/booking_flags/);
 const unsafe=await simulate({classes:[{...session,startDatetime:'2031-01-02T12:00:00'}]});
 assert.equal(unsafe.reason,'schema');
 assert.deepEqual(unsafe.effects,[]);
});

test('one schedule query includes Pacific evenings and excludes neighboring local dates across DST and year-end',async()=>{
 for(const [date,through,first,evening,after] of [
   ['2026-12-29','2026-12-30','2026-12-29T08:00Z','2026-12-30T01:30Z','2026-12-30T08:00Z'],
   ['2026-12-31','2027-01-01','2026-12-31T08:00Z','2027-01-01T01:30Z','2027-01-01T08:00Z'],
   ['2027-03-14','2027-03-15','2027-03-14T08:00Z','2027-03-15T00:30Z','2027-03-15T07:00Z'],
   ['2027-11-07','2027-11-08','2027-11-07T07:00Z','2027-11-08T01:30Z','2027-11-08T08:00Z']
 ]){
   const times=[new Date(Date.parse(first)-1000).toISOString(),first,evening,after];
   const classes=times.map((t,i)=>({...session,uuid:'item'+i,startDatetime:t,endDatetime:new Date(Date.parse(t)+3600000).toISOString()}));
   classes.push({...classes[2],uuid:'other',typeName:'Open Gym'});
   const calls=[];
   const api=async(name,args)=>{
     calls.push(name);
     if(name==='profile')return {me:{firstName:'Test',clientUuid:'gym',userUuid:'user',clientUserUuid:'member'}};
     if(name==='gym')return {uuid:'gym',company:'Test'};
     if(name==='schedule'){assert.deepEqual(args,{d:date,through});return {classes};}
     if(name==='reservations')return {mine:[]};
     assert.fail('unexpected provider call');
   };
   const result=await inspect(api,who,date);
   assert.deepEqual(calls,['profile','gym','schedule','reservations']);
   assert.deepEqual(result.sessions.map(s=>s.id),['item1','item2']);
   assert.equal(result.sessions[1].start,new Date(evening).toISOString());
 }
});
test('out-of-day session cannot substitute for the claimed class',async()=>{
 const outside={...session,uuid:'outside',startDatetime:'2031-01-03T20:00Z',endDatetime:'2031-01-03T21:00Z'};
 assert.deepEqual((await simulate({classes:[outside]})).effects,[]);
 assert.deepEqual((await simulate({classes:[outside,session]})).effects,[['reserve',{i:'class',m:'member',s:'plan'}]]);
 assert.deepEqual((await simulate({classes:[outside,session,session]})).effects,[]);
});

test('day-scoped ownership checks require the matching member and verified gym before and after writes',async()=>{
 const other={...row,clientUserUuid:'other',calendarItemUuid:'other-day',reservationStart:'2031-01-03T20:00:00Z'};
 assert.equal((await simulate({before:[other,row]})).status,'booked');
 assert.equal((await simulate({before:[{...other,calendarItemUuid:'class'}]})).status,'verifying');
 for(const change of [{clientUserUuid:null},{clientUserUuid:'other'},{clientUuid:null},{clientUuid:'other'}]){
   const bad={...row,...change};
   for(const j of [job,cancel]){
     const stopped=await simulate({j,before:[bad]});
     assert.equal(stopped.reason,'identity');
     assert.deepEqual(stopped.effects,[]);
   }
   assert.equal((await simulate({after:[bad]})).status,'verifying');
 }
});
test('health check never reveals unverified reservations or enables writes on incomplete proof',async()=>{
 const token='abc.'+Buffer.from(JSON.stringify({exp:4000000000,clientUuid:'gym',userUuid:'user'})).toString('base64url')+'.abc';
 const date=day(Date.now()),time=date+'T20:00:00Z';
 for(const [change,reason] of [[{clientUuid:null,clientId:'42'},null],[{clientUuid:null},'booking_gym_missing'],
  [{clientUuid:'wrong',clientId:42},'booking_gym_mismatch'],[{clientId:43},'booking_gym_mismatch'],
  [{clientUuid:null,clientId:43},'booking_gym_mismatch'],[{clientUserUuid:null},'booking_member_missing'],
  [{clientUserUuid:'other'},'booking_member_mismatch']]){
   const results=[{data:{me:{clientUuid:'gym',userUuid:'user',clientUserUuid:'member',firstName:'Sample'}}},
     {uuid:'gym',id:42,company:'Gym'},{data:{classes:[{...session,startDatetime:time,endDatetime:date+'T21:00:00Z'}]}},
     {data:{mine:[{...row,uuid:'private-id',reservationStart:time,...change}]}},{data:{item:null}}];
   const ops=[];
   const serve=handler({env:k=>({PUSHPRESS_PERMISSION:'read',PUSHPRESS_JWT:token})[k],authorize:async()=>'owner',
     control:async op=>{ops.push(op);return {run:'test'};},send:async()=>Response.json(results.shift())});
   const response=await serve(new Request('https://example.test',{method:'POST',body:JSON.stringify({op:'check',date})}));
   const body=await response.json();
   assert.deepEqual(ops,['check',reason?'halt':'health']);
   assert.equal(JSON.stringify(body).includes('private-id'),false);
   if(reason){
     assert.equal(response.status,400);
     assert.equal(body.error,reason);
     assert.equal(body.preview.classes.length,1);
     assert.equal(body.preview.bookings,undefined);
     assert.equal(body.profile,undefined);
   }else assert.equal(body.profile.bookings[0].status,'booked');
 }
});

test('provider clock follows the complete trusted schedule, and membership fallback requires a unique exact link',async()=>{
 const run=async({offset='-08:00',date='2031-01-02',attendees=[{uuid:'res',userUuid:'user'}],actual=false,drift=false}={})=>{
   const local=date+'T17:30:00',finish=date+'T18:30:00';
   const begins=new Date(local+offset).toISOString();
   const raw=actual?begins:local+'Z';
   const api=async name=>({
     profile:{me:{firstName:'Test',clientUuid:'gym',userUuid:'user',clientUserUuid:'member'}},
     gym:{uuid:'gym',company:'Gym'},
     schedule:{classes:[{...session,startDatetime:raw,endDatetime:actual?new Date(finish+offset).toISOString():finish+'Z'}]},
     reservations:{mine:[{...row,clientUserUuid:null,reservationStart:raw}]},
     ownership:{item:{uuid:'class',startDatetime:raw,attendees}}
   })[name];
   api.reference=async()=>[{starts_at:local+offset,ends_at:(drift?date+'T18:45:00':finish)+offset}];
   const result=await inspect(api,who,date);
   assert.equal(result.sessions[0].start,begins);
   assert.equal(result.mine[0].reservationStart,begins);
   assert.ok(!JSON.stringify(result).includes('attendees'));
 };
 await run();
 await run({actual:true});
 await run({date:'2031-07-02',offset:'-07:00'});
 await assert.rejects(run({drift:true}),/class_clock/);
 await assert.rejects(run({attendees:[{uuid:'res',userUuid:'other'}]}),/booking_member_mismatch/);
 await assert.rejects(run({attendees:[{uuid:'different',userUuid:'user'}]}),/booking_member_missing/);
 await assert.rejects(run({attendees:Array(2).fill({uuid:'res',userUuid:'user'})}),/booking_member_missing/);
});

test('a second synthetic provider uses the same owner check, binding, claim, fence and completion',async()=>{
 const {reservationHandler}=await import('../supabase/functions/olt-pushpress/executor.js');
 let binding,claims=0,calls=0;
 const ops=[];
 const provider={
   settings:()=>({credential:'synthetic',permission:'reserve',writes:true}),
   validate:()=>({expires:'2099-01-01T00:00:00Z'}),day,safeReason:()=> 'blocked',
   open:()=>({count:()=>calls,
     schedule:async()=>({name:'Example',gym:'Example',classes:[{start,hidden:'private'}],bookings:async()=>[]}),
     execute:async(job,fence)=>{assert.equal(job.id,1);assert.ok(await fence());calls++;return {status:'booked',reason:'verified'};}
   })
 };
 const serve=reservationHandler({provider,env:()=>'',authorize:async()=> 'owner',control:async(op,args)=>{
   ops.push(op);
   if(op==='health')binding=args.binding;
   if(op==='start'||op==='check')return {run:1,binding};
   if(op==='claim')return claims++?null:{id:1,lease:'example',status:'booking'};
   if(op==='finish'){assert.equal(args.calls,1);return {outcome:args.outcome};}
   return true;
 }});
 const first=await serve(new Request('https://example.test',{method:'POST',body:JSON.stringify({op:'check'})}));
 assert.equal(first.status,200);
 assert.ok(!(await first.text()).includes('private'));
 const result=await serve(new Request('https://example.test',{method:'POST',headers:{'x-olt-wake':'a'.repeat(36)}}));
 assert.deepEqual(await result.json(),{ok:true});
 assert.deepEqual(ops,['check','health','start','claim','fence','finish','claim','end']);
});

test('secret permission and policy values are normalized before gating writes',async()=>{
 const token='abc.'+Buffer.from(JSON.stringify({exp:4000000000,clientUuid:'gym',userUuid:'user'})).toString('base64url')+'.xyz';
 for(const [permission,policy,writes] of [['reserve','yes',true],[' Reserve ',' YES ',true],['"reserve"',"'yes'",true],
   ['reserve','no',false],['read','yes',false],['reserve ',undefined,false]]){
   const serve=handler({env:k=>({PUSHPRESS_PERMISSION:permission,PUSHPRESS_POLICY_CONFIRMED:policy,PUSHPRESS_JWT:token})[k],
     authorize:async()=>'owner',control:async()=>({mode:'read'}),send:async()=>{throw Error('unexpected');}});
   const body=await (await serve(new Request('https://example.test',{method:'POST',body:JSON.stringify({op:'status'})}))).json();
   assert.equal(body.writes,writes,`${permission}/${policy}`);
   assert.equal(body.permission,writes?'reserve':'read');
 }
});

test('refresh status keeps read-only proof and acknowledgement in the UI',async()=>{
 const {readFile}=await import('node:fs/promises');
 const ui=await readFile(new URL('../src/components/PushPressExecutor.jsx',import.meta.url),'utf8');
 assert.ok(ui.includes("if(!['status','import'].includes(op)){setProof(null);setConfirmed(false);}"));
 assert.match(ui,/proof\.expiresAt/);
 assert.match(ui,/info\.writes/);
 const migration=await readFile(new URL('../supabase/migrations/20261229030000_pushpress_status_lock.sql',import.meta.url),'utf8');
 assert.match(migration,/if op='status' then\s+select \* into cfg from agent_private\.pp_config where owner_id=actor;/);
});

test('change checks the replacement before cancelling and accepts numeric minute strings',async()=>{
 const other={...session,uuid:'second',startDatetime:'2031-01-02T22:00:00Z',endDatetime:'2031-01-02T23:00:00Z'};
 const j={...cancel,replacement:{start:other.startDatetime,end:other.endDatetime,waitlist:true}};
 const run=(changes={},terms={})=>simulate({j,before:[row],after:[],classes:[session,{...other,...changes}],terms});
 assert.equal((await run({spotsAvailable:0})).effects.length,0);
 assert.equal((await run({},{registrationStartOffset:null})).effects.length,0);
 assert.equal((await run({},{registrationStartOffset:30})).reason,'window');
 assert.equal((await run({},{registrationStartOffset:200})).status,'defer');
 assert.equal((await run({},{registrationStartOffset:'1440',registrationEndOffset:'0'})).status,'cancelled');
});
test('transport retries a dropped read once and never repeats a dropped write',async()=>{
 let n=0;
 const api=transport('sample',async()=>{n++;throw Error('disconnect');},async()=>{});
 await assert.rejects(api('profile'),/network/);
 assert.equal(n,2);
 await assert.rejects(api('cancel'),/network/);
 assert.equal(n,3);
});

test('30-minute consent is per cancellation and never overrides an explicit penalty', async()=>{
 const run=(minutes,confirmed=false,lateCancel=null,offset=null,extra={})=>simulate({
   j:{...cancel,late_confirmed:confirmed,...extra},clock:Date.parse(start)-minutes*60000,
   before:[{...row,lateCancel}],after:[],terms:{registrationLateCancelOffset:offset}});
 assert.equal((await run(30.1,false)).status,'cancelled');
 assert.equal((await run(35,false,false,'30')).status,'cancelled');
 assert.equal((await run(30)).reason,'late');
 assert.equal((await run(29,true)).status,'cancelled');
 for(const args of [[15,true,true],[15,true,false,30],[31,false,false,'60'],[60,false,true],[35,false,null,'bad'],[15,true,null,null,{kind:'skip_withdraw'}],[0,true]]){
   assert.deepEqual((await run(...args)).effects,[]);
 }
});

test('cancellation distinguishes false, explicit late warnings and unknown values',async()=>{
 const run=(lateCancel,offset='30')=>simulate({j:cancel,before:[{...row,lateCancel}],after:[],terms:{registrationLateCancelOffset:offset}});
 for(const v of [false,0,'0','false'])assert.equal((await run(v)).status,'cancelled');
 for(const v of [true,1,'1','true'])assert.equal((await run(v)).reason,'penalty');
 for(const v of ['unknown','',{},-1])assert.equal((await run(v)).reason,'penalty_flag');
 for(const v of ['invalid',-1.5,{},false,99999999])assert.equal((await run(false,v)).reason,'penalty_offset');
});

test('signed minute offsets always keep the cutoff before class',async()=>{
 const run=(offset,minutes)=>simulate({j:cancel,clock:Date.parse(start)-minutes*60000,before:[row],after:[],terms:{registrationLateCancelOffset:offset}});
 assert.equal((await run('-30',100)).status,'cancelled');
 assert.equal((await run(-120,100)).reason,'late');
 assert.equal((await run('-100',100)).reason,'late');
 assert.equal((await simulate({terms:{registrationStartOffset:'-1440',registrationEndOffset:'-10'}})).status,'booked');
 assert.equal((await simulate({terms:{registrationStartOffset:-1440,registrationEndOffset:-130}})).reason,'window');
});

test('vault import uses only the server secret and resolution fails closed without leaking it',async()=>{
 const sample='abc.'+Buffer.from(JSON.stringify({exp:4000000000,clientUuid:'demoClient',userUuid:'demoUser'})).toString('base64url')+'.xyz';
 let auth=false,stored=false,failed=false,reads=0;
 const serve=handler({
   env:key=>key==='PUSHPRESS_JWT'?sample:'read',authorize:async()=>auth?'owner':null,
   control:async()=>({mode:'read'}),
   credential:async(op,actor,run,value)=>{
     reads++;assert.equal(actor,'owner');assert.equal(run,null);
     if(failed)throw Error('control');
     if(op==='import'){assert.equal(value,sample);stored=true;}
     return stored?{source:'vault',credential:sample}:{source:'environment'};
   }
 });
 const request=async op=>(await serve(new Request('https://example.test',{method:'POST',body:JSON.stringify({op,candidate:'ignore'})}))).json();
 assert.equal((await request('import')).error,'denied');
 assert.equal(reads,0);
 auth=true;
 assert.equal((await request('status')).source,'environment');
 assert.deepEqual(await request('import'),{ok:true});
 const info=await request('status');
 assert.equal(info.source,'vault');
 assert.ok(!JSON.stringify(info).includes(sample));
 failed=true;
 assert.deepEqual(await request('status'),{error:'control'});
});
