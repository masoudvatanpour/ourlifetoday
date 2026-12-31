
const origins=new Set(['https://ourlifetoday.com','https://kids.ourlifetoday.com','https://www.ourlifetoday.com']);
async function bind(token){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
}
export function reservationHandler({env,authorize,control,credential,provider}){
 const {safeReason,day}=provider;
 function requireSafe(value,code){if(!value)throw Error(code);}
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
    const {permission,writes,credential:serverToken}=provider.settings(env);
    let source='environment';
    async function resolve(actor,runId){
      if(!credential)return serverToken;
      const stored=await credential('resolve',actor,runId,null);
      if(stored?.source==='environment')return serverToken;
      requireSafe(stored?.source==='vault'&&stored.credential,'control');
      source='vault';
      return stored.credential;
    }
    if(nonce){
      if(!/^[a-f0-9-]{36}$/.test(nonce)||origin)return reply({error:'denied'},403);
      const start=await control('start',{nonce});
      run=start.run;
      requireSafe(writes,'blocked');
      const token=await resolve(null,run);
      who=provider.validate(token);
      requireSafe(start.binding===await bind(token),'identity');
      api=provider.open(token,who);
      let more=false;
      for(let i=0;i<4;i++){
        if(Date.now()-started>33000){more=true;break;}
        const job=await control('claim',{run});
        if(!job){more=false;break;}
        const before=Date.now();
        const args={run,id:job.id,lease:job.lease,expected:job.status,replacement_id:job.replacement?.id};
        const result=await api.execute(job,()=>control('fence',args));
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
    if(op==='import'){
      requireSafe(credential,'blocked');
      await control('status',{user});
      provider.validate(serverToken);
      await credential('import',user,null,serverToken);
      return reply({ok:true});
    }
    if(!['register','disable','status','check','enable'].includes(op))return reply({error:'unsupported'},400);
    if(['register','disable','status'].includes(op)){
      const snapshot=await control(op,{user,origin:env('SUPABASE_URL')});
      const token=await resolve(user,null);
      let tokenIssue=null;
      try{provider.validate(token);}catch(e){tokenIssue=safeReason(e);}
      return reply({snapshot,source,tokenIssue,configured:!tokenIssue,writes,permission:writes?'reserve':permission==='read'||permission==='reserve'?'read':'off'});
    }
    requireSafe(permission==='read'||permission==='reserve','blocked');
    if(op==='enable'){
      requireSafe(writes,'blocked');
      const token=await resolve(user,null);
      provider.validate(token);
      return reply({ok:await control('enable',{user,binding:await bind(token)})});
    }
    const dateKey=date||day(Date.now());
    requireSafe(/^\d{4}-\d{2}-\d{2}$/.test(dateKey)&&Math.abs(Date.parse(dateKey+'T12:00:00Z')-Date.now())<9*86400000,'session');
    run=(await control('check',{user})).run;
    const token=await resolve(null,run);
    who=provider.validate(token);
    api=provider.open(token,who);
    const schedule=await api.schedule(dateKey);
    requireSafe(schedule.classes.length>0,'session');
    preview={name:schedule.name,gym:schedule.gym,date:dateKey,
      classes:schedule.classes.map(({start,spots,coach})=>({start,spots,coach}))};
    const bookings=(await schedule.bookings()).map(({start,status,crossfit})=>({start,status,crossfit}));
    await control('health',{run,binding:await bind(token),expires:who.expires,calls:api.count(),ms:Date.now()-started});
    return reply({profile:{...preview,bookings,expiresAt:new Date(Date.now()+10*60000).toISOString()}});
  }catch(e){
    const reason=safeReason(e);
    if(run)try{await control('halt',{run,reason,expires:who?.expires,calls:(api?.count()||0)-base,ms:Date.now()-started});}catch{}
    if(nonce)return reply({error:'denied'},403);
    if(preview&&reason.startsWith('booking_'))return reply({error:reason,preview},400);
    return reply({error:reason},reason==='blocked'?403:400);
  }
 };
}
