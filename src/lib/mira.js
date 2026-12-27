export const sources = ['Reminders','Shopping','Library','Counters','Workouts'];

export async function readApp(db, uid, allowed, call, signal) {
  const app=call.arguments?.app;
  if(call.name!=='read_app'||!sources.includes(app)||!allowed.includes(app)||signal.aborted)
    return {error:'Not shared'};
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Los_Angeles'});
  // These four tables enforce ownership through RLS. Their owner_id column
  // is intentionally unavailable to authenticated clients, even in filters.
  const scoped=(table,fields)=>db.from(table).select(fields);
  const read=async query=>{
    const {data,error,status}=await query.abortSignal(signal);
    if(status===403||error?.code==='42501') throw Error('Access denied');
    if(error||!data) throw Error('Unavailable');
    return data;
  };
  const owner=await read(db.from('studio_access').select('studio_role').eq('user_id',uid).single());
  if(owner.studio_role!=='owner') return {error:'Unavailable'};
  if(app==='Workouts'){
    const settings=await read(db.from('workout_settings').select('enabled').eq('owner_id',uid).single());
    if(!settings.enabled) return {error:'Workouts disabled'};
    const {payload}=await read(db.from('workout_feed').select('payload').single());
    return {today,updated:payload.updated,plans:payload.days.filter(d=>d.date>=today)
      .sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3)
      .map(d=>({date:d.date,summary:String(d.summary).slice(0,900)}))};
  }
  const queries={
    Reminders:()=>scoped('personal_reminders','title,due_date').eq('status','active').is('parent_slug',null).order('due_date'),
    Shopping:()=>scoped('studio_list','title').eq('checked',false).order('created_at',{ascending:false}),
    Library:()=>scoped('library_tracker_items','title,status,deadline').in('status',['loan','ready']).order('deadline'),
    Counters:()=>scoped('daily_counters','label,total').eq('day',today).order('label')
  };
  const rows=await read(queries[app]().limit(16));
  return {app,today,partial:rows.length>15,items:rows.slice(0,15)};
}

export async function lookupForCall(db,uid,selected,tool,session){
  if(++session.reads>12)return {error:'Call lookup limit reached'};
  try{
    return await readApp(db,uid,selected,tool,session.controller.signal);
  }catch(error){
    return {error:error?.message==='Access denied'?'Access denied':'Lookup unavailable'};
  }
}
