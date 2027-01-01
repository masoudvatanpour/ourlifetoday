import {createClient} from 'npm:@supabase/supabase-js@2.103.3';
import {identity,memberToken} from '../olt-pushpress/member.js';
import {confirmedScore,clarification,interpret,crossFitTypes,scopedRows,roundsReview,confirmRounds,scoreForm} from './score.js';

const db=createClient(Deno.env.get('SUPABASE_URL'),Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}});
const query={
 types:'query GetWorkoutTypes($d:String!){getClassTypes(getClassTypesInput:{date:$d}){name uid}}',
 day:'query GetWorkoutOfDay($d:String!,$t:String!){getWorkoutOfDay(getWorkoutOfDayInput:{date:$d,classTypeUid:$t}){uid workoutUid classTypeId parts{workoutPartUid title description scoreType divisions unit sets}}}',
 scores:'query GetWorkoutScores($w:String,$p:String!,$c:Float,$d:String!){workoutGetScores(workoutGetScoresInput:{workoutUid:$w,workoutPartUid:$p,classTypeId:$c,date:$d}){scores{id mine division unit athleteComment primaryScore secondaryScore sets{primaryScore secondaryScore}}}}',
 save:'mutation WorkoutLogScore($w:String,$p:String!,$c:Float,$d:String,$s:[LogScoreSetsInput!]!,$a:String!,$v:String!){workoutLogScore(workoutLogScoreInput:{workoutUid:$w,workoutPartUid:$p,classTypeId:$c,date:$d,sets:$s,athleteComment:$a,division:$v}){id}}'
};
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const headers={'Cache-Control':'no-store','Access-Control-Allow-Headers':'authorization,apikey,x-client-info,content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
 if(['https://ourlifetoday.com','https://www.ourlifetoday.com','https://kids.ourlifetoday.com'].includes(origin))headers['Access-Control-Allow-Origin']=origin;
 else if(origin)return new Response(null,{status:403});
 const reply=body=>Response.json(body,{headers});
 if(req.method==='OPTIONS')return new Response(null,{headers});
 let calls=0,gate,started=false,sent=false,outcome='failed',message='Score logging unavailable. Check External Accounts.';
 try{
  if(req.method!=='POST')throw Error();
  const {data:{user}}=await db.auth.getUser(req.headers.get('authorization')?.replace(/^Bearer /,'')||'invalid');
  if(!user||user.is_anonymous)throw Error();
  const {date:d,input,division,requestId,op,roundsChoice,answer}=await req.json();
  if(!['read','log','manual'].includes(op)||!/^\d{4}-\d\d-\d\d$/.test(d)||!(Math.abs(Date.parse(d)-Date.now())<9*86400000)||typeof input!=='string'||input.length>1200||!requestId)throw Error();
  const {data:r}=await db.rpc('olt_pushpress_credential',{operation:'resolve',actor:user.id,run_id:null,candidate:null});
  const token=r?.source==='environment'?memberToken(Deno.env.get('PUSHPRESS_JWT')):r?.credential;
  identity(token);
  const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
  const fingerprint=await digest(token);
  gate=async action=>(await db.rpc('olt_score_gate',{actor:user.id,request_id_arg:requestId,fingerprint,action,n:calls})).data===true;
  if(Deno.env.get('PUSHPRESS_POLICY_CONFIRMED')?.trim().toLowerCase()!=='yes'||Deno.env.get('PUSHPRESS_PERMISSION')?.trim().toLowerCase()!=='reserve')throw Error();
  message='Score access disabled, busy or daily limit reached.';
  started=await gate('start');if(!started)throw Error();
  async function api(name,variables){
   if(++calls>20)throw Error();
   const res=await fetch('https://api.pushpress.com/v2/graph/graphql',{method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query:query[name],variables})});
   if(!res.ok)throw Error();
   const obj=await res.json();if(obj.errors?.length||!obj.data)throw Error();
   return obj.data;
  }
  message='Unable to read PushPress programs.';
  const types=crossFitTypes((await api('types',{d})).getClassTypes);
  message=types.length?'Multiple CrossFit programs found. Nothing sent.':'No CrossFit program found for that date.';
  if(types.length!==1)throw Error();
  message='Unable to load scored workout parts for that date.';
  const days=(await api('day',{d,t:types[0].uid})).getWorkoutOfDay;
  const parts=days.flatMap(x=>x.parts.map(p=>({...p,ref:{w:x.workoutUid||x.uid,p:p.workoutPartUid,c:Number(x.classTypeId)||null,d}}))).filter(p=>p.scoreType&&!/no.?score/i.test(p.scoreType));
  if(!parts.length||parts.length>6||new Set(parts.map(p=>p.ref.p)).size!==parts.length)throw Error();
  const form=scoreForm(parts);
  async function read(){
   return Promise.all(parts.map(async (part,index)=>{
    const scores=(await api('scores',part.ref)).workoutGetScores.scores;
    if(scores.some(x=>typeof x.mine!=='boolean'))throw Error();
    const {fields,sets,unit,divisions}=form[index];
    return {title:part.title,type:part.scoreType,fields,sets,unit,divisions,scores:scores.filter(x=>x.mine===true)};
   }));
  }
  message='Unable to read your PushPress scores. No submission made.';
  async function remember(results){
   try{
    const scores=results.flatMap(part=>part.scores.map(s=>({
     title:part.title,type:part.type,division:s.division,unit:s.unit,note:s.athleteComment,
     sets:(s.sets?.length?s.sets:[s]).map(({primaryScore,secondaryScore})=>({primaryScore,secondaryScore}))
    })));
    const {error}=await db.from('workout_score_days').upsert({owner_id:user.id,session_date:d,scores,checked_at:new Date().toISOString()},{onConflict:'owner_id,session_date'});
    return error?'PushPress read succeeded, but daily history could not sync. Use Check scores.':null;
   }catch{return 'Daily history sync failed. Use Check scores.'}
  }
  const before=await read();
  const revision=await digest(JSON.stringify([d,parts.map(p=>p.ref),form]));
  if(op==='read'){outcome='read';return reply({results:before,revision,error:await remember(before)})}
  let rows;
  try{
   if(op==='manual'){
    if(answer?.revision!==revision)throw Error('choice');
    rows=confirmedScore(form,answer,input);
   }else rows=roundsChoice===undefined
    ?scopedRows(await interpret(parts,input,division,Deno.env.get('OPENAI_API_KEY')),parts,input)
    :confirmRounds(parts,input,division,roundsChoice);
  }catch(e){
   if(e.message==='fields')return reply({results:before,revision,error:'Check the numbers and division for this workout. Nothing sent.'});
   if(e.message==='choice')return reply({results:before,revision,error:'That workout option changed. Review the date and try Log again. Nothing sent.'});
   const review=roundsChoice===undefined&&['clarify','equipment','weight','ai'].includes(e.message)?roundsReview(parts,input,division):null;
   if(review){
    const choices=review.options.filter(o=>!before[o.index].scores.length).map(o=>o.label);
    if(!choices.length)return reply({results:before,revision,error:'PushPress already has your score. Nothing sent.'});
    const error=review.note
     ?'Keep the equipment details in the metcon notes? For a separate lift, enter reps × weight instead.'
     :review.lift?'Confirm the metcon and separate lift ('+review.lift+').':'Confirm your metcon.';
    return reply({results:before,revision,error,review:{score:review.score,division:review.division,choices}});
   }
   return reply({results:before,revision,...clarification(form,input,e.message)});
  }
  const expected=[];
  const matches=(s,row)=>{
   const actual=s?.sets?.length?s.sets:[s];
   return (s?.athleteComment??'').replace(/\r\n/g,"\n")===row.comment.replace(/\r\n/g,"\n")&&
    s.division===row.division&&actual.length===row.sets.length&&
    row.sets.every((v,j)=>v.primaryScore===actual[j].primaryScore&&v.secondaryScore===actual[j].secondaryScore);
  };
  message='Score access expired. Nothing sent.';
  try{
   for(const row of rows){
    const i=row.index;
    const prior=before[i].scores;
    if(prior.length){
     if(prior.length===1&&prior[0].id!=null&&matches(prior[0],row))expected.push({...row,id:prior[0].id});
     continue;
    }
    if(!await gate('check'))throw Error();
    sent=true;outcome='uncertain';
    const result=await api('save',{...parts[i].ref,s:row.sets,v:row.division,a:row.comment});
    const id=result.workoutLogScore?.id;if(id==null)throw Error();
    expected.push({...row,id});
   }
  }catch{if(!sent)throw Error()}
  message='Could not confirm the result. Read PushPress before trying again.';
  const results=await read();
  const verified=expected.length===rows.length&&new Set(expected.map(x=>String(x.id))).size===rows.length&&expected.every(row=>{
   const scores=results[row.index].scores;
   return scores.length===1&&scores[0].id===row.id&&matches(scores[0],row);
  });
  const syncError=await remember(results);
  if(verified)outcome='verified';
  const notice=verified&&rows.some(r=>r.strengthInNotes)?'Strength details saved in the metcon notes. No separate lift was scored.':null;
  return reply({results,notice,error:verified?syncError:rows.some(x=>before[x.index].scores.length)?'Existing scores were skipped. Review each part below.':'Save unconfirmed or incomplete. Check below before retrying.'});
 }catch{return reply({error:message})}
 finally{if(started)try{await gate(outcome)}catch{}}
});
