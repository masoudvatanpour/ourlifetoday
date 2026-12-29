import {memberToken,identity,inspectSchedule,reservations,transport,execute,day,requireSafe,safeReason} from './member.js';

const origins=new Set(['https://ourlifetoday.com','https://kids.ourlifetoday.com','https://www.ourlifetoday.com']);
async function bind(token){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
}
export function handler({env,authorize,control,send=fetch}){
 return async req=>{
  const origin=req.headers.get('origin');
  const headers={'Cache-Control':'no-store','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  if(origins.has(origin))headers['Access-Control-Allow-Origin']=origin;
  const reply=(body,status=200)=>Response.json(body,{headers,status});
  if(origin&&!origins.has(origin))return reply({error:'denied'},403);
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  if(req.method!=='POST')return reply({error:'denied'},405);
  const started=Date.now(), nonce=req.headers.get('x-olt-wake');
  let run,api,who,preview,base=0;
  try{
    const permission=env('PUSHPRESS_PERMISSION');
    const writes=permission==='reserve'&&env('PUSHPRESS_POLICY_CONFIRMED')==='yes';
    const token=memberToken(env('PUSHPRESS_JWT'));
    if(nonce){
      if(!/^[a-f0-9-]{36}$/.test(nonce)||origin)return reply({error:'denied'},403);
      const start=await control('start',{nonce});
      run=start.run;
      requireSafe(writes,'blocked');
      who=identity(token);
      requireSafe(start.binding===await bind(token),'identity');
      api=transport(token,send);
      let more=false;
      for(let i=0;i<4;i++){
        if(Date.now()-started>33000){more=true;break;}
        const job=await control('claim',{run});
        if(!job){more=false;break;}
        const before=Date.now();
        const args={run,id:job.id,lease:job.lease,expected:job.status};
        const result=await execute(api,who,job,()=>control('fence',args));
        const receipt=await control('finish',{...args,outcome:result.status,reason:result.reason,retry_at:result.retry_at,
          calls:api.count()-base,ms:Date.now()-before});
        base=api.count();
        if(!receipt)throw Error('limit');
        if(['auth','expired','identity','schema','backoff','limit'].includes(result.reason))return reply({ok:false});
        more=true;
        if(receipt.outcome==='verifying'){more=false;break;}
      }
      await control('end',{run,more});
      return reply({ok:true});
    }
    const user=await authorize(req.headers.get('authorization'));
    if(!user)return reply({error:'denied'},403);
    const {op,date}=await req.json();
    if(!['register','disable','status','check','enable'].includes(op))return reply({error:'unsupported'},400);
    if(['register','disable','status'].includes(op)){
      const snapshot=await control(op,{user,origin:env('SUPABASE_URL')});
      let tokenIssue=null;
      try{identity(token);}catch(e){tokenIssue=safeReason(e);}
      return reply({snapshot,tokenIssue,configured:!tokenIssue,permission:writes?'reserve':permission==='read'||permission==='reserve'?'read':'off'});
    }
    requireSafe(permission==='read'||permission==='reserve','blocked');
    if(op==='enable'){
      requireSafe(writes,'blocked');
      identity(token);
      return reply({ok:await control('enable',{user,binding:await bind(token)})});
    }
    const dateKey=date||day(Date.now());
    requireSafe(/^\d{4}-\d{2}-\d{2}$/.test(dateKey)&&Math.abs(Date.parse(dateKey+'T12:00:00Z')-Date.now())<9*86400000,'session');
    run=(await control('check',{user})).run;
    who=identity(token);
    api=transport(token,send);
    const {me,gym,sessions,gymId}=await inspectSchedule(api,who,dateKey);
    requireSafe(sessions.length>0,'session');
    preview={name:[me.firstName,me.lastName].filter(v=>typeof v==='string').join(' '),gym,date:dateKey,
      classes:sessions.map(x=>({start:x.start,spots:Number.isInteger(x.spots)?x.spots:null,coach:typeof x.coach==='string'?x.coach:null}))};
    const mine=await reservations(api,me,dateKey,gymId,sessions);
    const bookings=mine.map(x=>({start:x.reservationStart,
     status:x.waitlisted?'waitlisted':'booked',crossfit:sessions.some(s=>s.id===x.calendarItemUuid)}));
    await control('health',{run,binding:await bind(token),expires:who.expires,calls:api.count(),ms:Date.now()-started});
    return reply({profile:{...preview,bookings}});
  }catch(e){
    const reason=safeReason(e);
    if(run)try{await control('halt',{run,reason,expires:who?.expires,calls:(api?.count()||0)-base,ms:Date.now()-started});}catch{}
    if(nonce)return reply({error:'denied'},403);
    if(preview&&reason.startsWith('booking_'))return reply({error:reason,preview},400);
    return reply({error:reason},reason==='blocked'?403:400);
  }
 };
}
