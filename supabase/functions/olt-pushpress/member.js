// Minimal selections based on the unofficial cluffa/pushpress-cli API map.
// No general GraphQL passthrough, stored roster, login, payment or score mutation.
const endpoint='https://api.pushpress.com/v2/';
const docs={
  profile:'query Me($c:String!,$u:String!){me:getProfile(getProfileInput:{clientUuid:$c,userUuid:$u}){clientUuid userUuid clientUserUuid firstName lastName subscriptions{subscriptionUuid active}}}',
  schedule:'query Schedule($d:Date!,$through:Date!){classes:getCalendarItems(getCalendarItemsInput:{startDate:$d,endDate:$through,calendarSessionTypeId:2}){uuid title typeName startDatetime endDatetime spotsAvailable mainCoach{firstName}}}',
  reservations:'query MyBookings{mine:getUpcomingReservations{uuid calendarItemUuid clientUuid clientId clientUserUuid reservationStart isActive isCancelled waitlisted lateCancel}}',
  ownership:'query Ownership($id:String!){item:getCalendarItem(getCalendarItemInput:{uuid:$id}){uuid startDatetime attendees{uuid userUuid}}}',
  detail:'query Terms($id:String!){item:getCalendarItem(getCalendarItemInput:{uuid:$id}){uuid startDatetime price registrationStartOffset registrationEndOffset registrationLateCancelOffset spotsAvailable calendarItemType{name}}}',
  reserve:'mutation Book($m:String!,$i:String!,$s:String!){createReservation(createReservationInput:{clientUserUuid:$m,calendarItemUuid:$i,subscriptionUuid:$s}){uuid}}',
  cancel:'mutation Withdraw($r:String!){cancelReservation(cancelReservationInput:{reservationId:$r}){uuid}}',
};
const pacific=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
export function day(t){
  const parts=Object.fromEntries(pacific.formatToParts(new Date(t)).map(p=>[p.type,p.value]));
  return [parts.year,parts.month,parts.day].join('-');
}
export function requireSafe(value,code='schema'){if(!value)throw Error(code);}
function key(v){requireSafe(typeof v==='string'&&/^[a-zA-Z0-9_-]{3,128}$/.test(v));return v;}
function instant(v){
  requireSafe(typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v)));
  return Date.parse(v);
}
// Provider dates can be numeric. Never interpret a timezone-less wall clock in the server's zone.
function providerTime(value,field){
  const v=typeof value==='string'?value.trim():Number.isSafeInteger(value)?String(value):'';
  if(/^\d{10}(?:\d{3})?$/.test(v))return new Date(Number(v)*(v.length===10?1000:1)).toISOString();
  const match=/^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,9}))?)?(Z|[+-]\d\d:?\d\d)?$/.exec(v);
  requireSafe(match,field);
  requireSafe(match[6]&& !/^-00:?00$/.test(match[6]),field+'_zone');
  const date=Date.parse(match[1]+'T00:00:00Z');
  requireSafe(Number.isFinite(date)&&new Date(date).toISOString().slice(0,10)===match[1],field);
  const zone=match[6].replace(/^([+-]\d\d)(\d\d)$/,'$1:$2');
  const ms=Date.parse(match[1]+'T'+match[2]+':'+match[3]+':'+(match[4]||'00')+'.'+(match[5]||'').padEnd(3,'0').slice(0,3)+zone);
  requireSafe(Number.isFinite(ms),field);
  return new Date(ms).toISOString();
}
function providerKey(value,field){
  try{return key(value);}catch{throw Error(field);}
}
// Strip only wrappers around a single value. Never extract credentials from a JSON object.
export function memberToken(value){
  return (value??'').trim().replace(/^(['"])(.*)\1$/,'$2').trim().replace(/^Bearer\s+/i,'').trim();
}
// Local checks only. Never return the decoded payload or use it as proof of ownership.
export function identity(token){
  requireSafe(token,'missing_token');
  requireSafe(!/^[{\[]|^["']?accessToken["']?\s*[:=]/i.test(token),'token_object');
  requireSafe(!/…|\.\.\./.test(token),'token_short');
  requireSafe(!/\s/.test(token),'token_space');
  requireSafe(token.split('.').length===3,'token_parts');
  requireSafe(/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token),'token_chars');
  let data;
  try {
    const bytes=atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/'));
    data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bytes,c=>c.charCodeAt(0))));
  }catch{throw Error('token_payload');}
  requireSafe(Number.isSafeInteger(data?.exp)&&data.exp<1e11,'token_expiry');
  requireSafe(data.exp*1000>Date.now()+60000,'expired');
  let c,u;
  try{c=key(data.clientUuid);}catch{throw Error('token_gym');}
  try{u=key(data.userUuid||data.sub);}catch{throw Error('token_member');}
  return {c,u,expires:new Date(data.exp*1000).toISOString()};
}
export function transport(token,send=fetch,delay=ms=>new Promise(r=>setTimeout(r,ms))){
  let calls=0,blocked=false;
  const api=async (name,variables={})=>{
    requireSafe(!blocked,'auth');
    const write=['reserve','cancel'].includes(name);
    requireSafe(name==='gym'||Object.hasOwn(docs,name));
    for(let n=0;n<2;n++){
      requireSafe(++calls<=28,'limit');
      let response;
      try {
        response=await send(endpoint+(name==='gym'?'client/client/'+key(variables.c):'graph/graphql'),{
          method:name==='gym'?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(4500),
          headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
          body:name==='gym'?undefined:JSON.stringify({query:docs[name],variables}),
        });
       } catch {
        if(!write&&!n){await delay(500+Math.random()*500);continue;}
        throw Error('network');
      }
      if([401,403].includes(response.status)){blocked=true;throw Error('auth');}
      if(response.status===429||response.status>=500){
        const retry=response.headers.get('retry-after');
        if(write||(retry!==null&&!(Number(retry)>=0&&Number(retry)<=2)))throw Error('backoff');
        if(n)throw Error('network');
        await delay(Math.max(500,Number(retry)*1000)+Math.random()*500);
        continue;
      }
      requireSafe(response.ok,'refused');
      let json;
      try{json=await response.json();}catch{throw Error('schema');}
      if(json?.errors?.length) {
        const codes=json.errors.map(x=>x?.extensions?.code);
        if(codes.some(x=>['UNAUTHENTICATED','FORBIDDEN'].includes(x))){blocked=true;throw Error('auth');}
        throw Error('refused');
      }
      requireSafe(json&& (name==='gym'||json.data));
      return name==='gym'?json:json.data;
    }
  };
  api.count=()=>calls;
  return api;
}
// Some member calendars encode local clock values as if they were UTC.
// Accept a convention only when the entire day's exact intervals corroborate it.
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function wall(t){return day(t)+'T'+clock.format(new Date(t))+t.slice(19);}
function reconcile(classes,date,reference){
  const expected=reference.map(x=>({start:providerTime(x.starts_at,'class_start'),end:providerTime(x.ends_at,'class_end')}));
  requireSafe(expected.length&&expected.every(x=>day(x.start)===date&&x.end>x.start),'class_clock');
  const raw=classes.map(x=>({x,start:providerTime(x.startDatetime,'class_start'),end:providerTime(x.endDatetime,'class_end')}));
  const options=[];
  for(const local of [false,true]){
    const encode=local?wall:t=>t;
    const selected=raw.filter(r=>(local?r.start.slice(0,10):day(r.start))===date);
    if(selected.length!==expected.length)continue;
    const matches=selected.map(r=>expected.filter(e=>encode(e.start)===r.start&&encode(e.end)===r.end));
    if(matches.every(m=>m.length===1)&&new Set(matches.map(m=>m[0])).size===expected.length){
      options.push(selected.map((r,i)=>({...r.x,rawStart:r.start,startDatetime:matches[i][0].start,endDatetime:matches[i][0].end})));
    }
  }
  requireSafe(options.length===1,'class_clock');
  return options[0];
}
function sameStart(session,value){return value===session.start||value===session.rawStart;}
export async function inspectSchedule(api,who,date){
  const {c,u}=who;
  const {me}=await api('profile',{c,u});
  requireSafe(me?.clientUuid===c&&me?.userUuid===u&&key(me.clientUserUuid),'identity');
  const gym=await api('gym',{c});
  requireSafe(gym?.uuid===c,'identity');
  const gymName=gym.company??gym.name;
  requireSafe(typeof gymName==='string'&&gymName.trim().length>0&&typeof me.firstName==='string');
  // One Pacific day spans two UTC dates. Extend the query, never the eligible day.
  const through=new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const schedule=await api('schedule',{d:date,through});
  requireSafe(Array.isArray(schedule?.classes)&&schedule.classes.every(x=>x&&typeof x.typeName==='string'&&typeof x.title==='string'),'class_list');
  const crossfit=schedule.classes.filter(x=>x.typeName==='CrossFit'&&x.title==='CrossFit');
  const sessions=[];
  const selected=api.reference?reconcile(crossfit,date,await api.reference(date)):crossfit;
  for(const x of selected){
    const start=providerTime(x.startDatetime,'class_start');
    if(day(start)!==date)continue;
    const end=providerTime(x.endDatetime,'class_end');
    requireSafe(instant(end)>instant(start),'class_end');
    sessions.push({rawStart:x.rawStart||start,id:providerKey(x.uuid,'class_id'),start,end,spots:x.spotsAvailable,coach:x.mainCoach?.firstName});
  }
  requireSafe(!crossfit.length||sessions.length,'class_date');
  return {me,gym:gymName.trim(),gymId:gym.id,sessions};
}
export async function inspect(api,who,date){
  const schedule=await inspectSchedule(api,who,date);
  const mine=await reservations(api,schedule.me,date,schedule.gymId,schedule.sessions);
  return {...schedule,mine};
}
function numericId(id){
  if(typeof id==='number'&&!Number.isSafeInteger(id))return null;
  return (typeof id==='number'||typeof id==='string')&&/^[1-9]\d*$/.test(String(id))?String(id):null;
}
export async function reservations(api,me,date,gymId,sessions){
  const response=await api('reservations');
  requireSafe(Array.isArray(response?.mine),'booking_list');
  // Upcoming reservations span multiple days. An unreadable date can never be ruled out.
  const today=response.mine.map(r=>{
    const raw=providerTime(r?.reservationStart,'booking_start');
    const session=sessions.find(s=>s.id===r.calendarItemUuid);
    if(session)requireSafe(sameStart(session,raw),'ambiguous');
    return {...r,reservationStart:session?.start||raw};
  })
    .filter(r=>{
      const selected=day(r.reservationStart)===date;
      requireSafe(selected||!sessions.some(s=>s.id===r.calendarItemUuid),'ambiguous');
      return selected;
    });
  const verified=[];
  let lookups=0;
  for(const r of today){
    const missing=r.clientUserUuid==null||r.clientUserUuid==='';
    if(!missing)requireSafe(r.clientUserUuid===me.clientUserUuid,'booking_member_mismatch');
    // Only use the numeric gym ID from the UUID-verified gym. Never override a conflicting ID.
    if(r.clientUuid!=null&&r.clientUuid!=='')requireSafe(r.clientUuid===me.clientUuid,'booking_gym_mismatch');
    else requireSafe((numericId(gymId)&&numericId(r.clientId))||(missing&&sessions.some(s=>s.id===r.calendarItemUuid)),'booking_gym_missing');
    if(gymId!=null&&r.clientId!=null)requireSafe(numericId(gymId)&&numericId(gymId)===numericId(r.clientId),'booking_gym_mismatch');
    providerKey(r.uuid,'booking_id');providerKey(r.calendarItemUuid,'booking_class');
    requireSafe(typeof r.isCancelled==='boolean'&&typeof r.isActive==='boolean'&&typeof r.waitlisted==='boolean','booking_flags');
    requireSafe(!(r.isCancelled&&r.isActive)&& (r.isCancelled||r.isActive),'ambiguous');
    if(r.isCancelled)continue;
    if(missing){
      const session=sessions.find(s=>s.id===r.calendarItemUuid);
      requireSafe(session&&++lookups<=2,'booking_member_missing');
      // Keep only the yes/no result. Never expose attendee IDs or use names as evidence.
      const {item}=await api('ownership',{id:session.id});
      requireSafe(item?.uuid===session.id&&sameStart(session,providerTime(item.startDatetime,'booking_start'))&&Array.isArray(item.attendees),'booking_member_missing');
      const links=item.attendees.filter(a=>a?.uuid===r.uuid);
      requireSafe(links.length===1&&links[0].userUuid,'booking_member_missing');
      requireSafe(links[0].userUuid===me.userUuid,'booking_member_mismatch');
    }
    verified.push(r);
  }
  return verified;
}
function find(mine,session){
  const rows=mine.filter(x=>x.calendarItemUuid===session.id);
  requireSafe(rows.length<=1&&rows.every(x=>instant(x.reservationStart)===instant(session.start)),'ambiguous');
  return rows[0];
}
function outcome(status,reason,extra={}){return {status,reason,...extra};}
// Signed minutes before class and positive lead times both use the earlier cutoff.
// Never turn a negative value into permission to act after class.
function leadMinutes(value,reason){
  const n=typeof value==='string'&&/^[+-]?\d+$/.test(value)?Number(value):value;
  requireSafe(Number.isSafeInteger(n)&&Math.abs(n)<=525600,reason);
  return Math.abs(n);
}
function bookingWindow(item,start){
  const minutes=v=>leadMinutes(v,'window');
  const open=minutes(item.registrationStartOffset), close=minutes(item.registrationEndOffset);
  requireSafe(Number.isSafeInteger(open)&&Number.isSafeInteger(close)&&open>close&&close>=0,'window');
  return {opens:start-open*60000,closes:start-close*60000};
}
export async function execute(api,who,job,fence,now=Date.now){
  let attempted=false;
  try{
    const cancel=job.status==='cancel_requested'||job.kind==='skip_withdraw';
    requireSafe(cancel||job.status==='booking','unsupported');
    const start=instant(job.session_start);
    requireSafe(job.class_type==='CrossFit'&&day(start)===job.session_date,'session');
    requireSafe(start>now(),'started');
    const confirmed=job.status==='cancel_requested'&&job.kind!=='skip_withdraw'&&job.late_confirmed===true;
    if(cancel)requireSafe(confirmed||start-now()>30*60000,'late');
    const {me,sessions,mine,gymId}=await inspect(api,who,job.session_date);
    const candidates=sessions.filter(x=>instant(x.start)===start);
    requireSafe(candidates.length===1,'session');
    const session=candidates[0];
    requireSafe(instant(session.end)===instant(job.session_end),'session');
    const current=find(mine,session);
    if(cancel&&!current)return outcome('verifying','absent');
    if(!cancel&&current)return outcome(current.waitlisted?'waitlisted':'booked','existing');
    if(!cancel)requireSafe(!mine.some(x=>day(x.reservationStart)===job.session_date),'conflict');
    requireSafe(!job.previous_attempt,'ambiguous');
    const {item}=await api('detail',{id:session.id});
    requireSafe(item?.uuid===session.id&&item.calendarItemType?.name==='CrossFit'&&sameStart(session,providerTime(item.startDatetime,'class_start')),'session');
    requireSafe(item.price===0,'payment');
    let input,cutoff;
    if(cancel){
      // Missing optional metadata is distinct from a warning. Never accept a provider penalty.
      const raw=item.registrationLateCancelOffset;
      const offset=raw==null?0:leadMinutes(raw,'penalty_offset');
      const flag=current.lateCancel;
      requireSafe(![true,1,'1','true'].includes(flag),'penalty');
      requireSafe(flag==null||[false,0,'0','false'].includes(flag),'penalty_flag');
      requireSafe(Number.isSafeInteger(offset)&&offset>=0,'penalty_offset');
      // An explicit provider window is a separate restriction from the owner's confirmation.
      cutoff=start-Math.max(confirmed?0:30,offset)*60000;
      requireSafe(now()<cutoff,'late');
      if(job.replacement){
        const target=job.replacement, at=instant(target.start);
        const matches=sessions.filter(x=>instant(x.start)===at&&instant(x.end)===instant(target.end));
        requireSafe(matches.length===1&&at>now()&&day(at)===job.session_date&&at!==start,'session');
        const next=matches[0];
        const {item:terms}=await api('detail',{id:next.id});
        requireSafe(terms?.uuid===next.id&&terms.calendarItemType?.name==='CrossFit'&&sameStart(next,providerTime(terms.startDatetime,'class_start')),'session');
        requireSafe(terms.price===0,'payment');
        requireSafe(Number.isSafeInteger(terms.spotsAvailable)&&terms.spotsAvailable>0,'full');
        requireSafe(target.waitlist===true,'waitlist_review');
        requireSafe(me.subscriptions?.filter(x=>x.active===true).length===1,'plan');
        requireSafe(mine.every(x=>x.uuid===current.uuid||day(x.reservationStart)!==job.session_date),'conflict');
        const {opens,closes}=bookingWindow(terms,at);
        cutoff=Math.min(cutoff,closes);
        requireSafe(now()<cutoff&&opens<cutoff,'window');
        if(now()<opens)return outcome('defer','not_open',{retry_at:new Date(opens).toISOString()});
      }
      input={r:current.uuid};
    }else{
      const {opens,closes}=bookingWindow(item,start);
      if(now()<opens)return outcome('defer','not_open',{retry_at:new Date(opens).toISOString()});
      cutoff=closes;
      requireSafe(now()<cutoff,'window');
      requireSafe(Number.isSafeInteger(item.spotsAvailable)&&item.spotsAvailable>=0);
      if(item.spotsAvailable===0){
        requireSafe(job.join_waitlist===true,'full');
        // No verified waitlist-specific operation or opt-out guarantee.
        return outcome('fallback','waitlist_review');
      }
      requireSafe(job.join_waitlist===true,'waitlist_review');
      const plans=me.subscriptions?.filter(x=>x.active===true);
      requireSafe(plans?.length===1,'plan');
      input={m:me.clientUserUuid,i:session.id,s:key(plans[0].subscriptionUuid)};
    }
    requireSafe(await fence(),'blocked');
    requireSafe(now()<cutoff,cancel?'late':'window');
    attempted=true;
    const response=await api(cancel?'cancel':'reserve',input);
    const confirmation=key((cancel?response.cancelReservation:response.createReservation)?.uuid);
    if(cancel)requireSafe(confirmation===current.uuid,'ambiguous');
    const updated=find(await reservations(api,me,job.session_date,gymId,sessions),session);
    if(cancel&&!updated)return outcome('cancelled','verified');
    if(!cancel&&updated?.uuid===confirmation)return outcome(updated.waitlisted?'waitlisted':'booked','verified');
    return outcome('verifying','ambiguous');
  }catch(error){
    const code=safeReason(error);
    const reason=ownershipErrors.includes(code)?'identity':readErrors.includes(code)?'schema':code;
    return outcome(attempted||['ambiguous','identity'].includes(reason)?'verifying':'fallback',reason);
  }
}
const ownershipErrors=['booking_member_missing','booking_member_mismatch','booking_gym_missing','booking_gym_mismatch'];
const readErrors=['class_clock','class_list','class_start','class_start_zone','class_end','class_end_zone','class_id','class_date',
  'booking_list','booking_id','booking_class','booking_start','booking_start_zone','booking_flags'];
export function safeReason(error){
  if(ownershipErrors.includes(error?.message)||readErrors.includes(error?.message))return error.message;
  const allowed=['network','auth','backoff','schema','session','identity','ambiguous','invalid_token','token_object','token_short','token_space','token_parts','token_chars','token_payload','token_expiry','token_gym','token_member','expired','missing_token','payment','refused','plan','conflict','started','limit','penalty','penalty_flag','penalty_offset','window','late','full','waitlist_review','blocked','unsupported','control','check_first','busy','denied','inactive','stale'];
  return allowed.includes(error?.message)?error.message:'schema';
}
