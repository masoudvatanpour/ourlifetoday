export const sources = ['Reminders','Shopping','Library','Counters','Workouts'];

export async function readApp(db, uid, allowed, call, signal) {
  const app=call.arguments?.app;
  if(call.name!=='read_app'||!sources.includes(app)||!allowed.includes(app)||signal.aborted)
    return {error:'Not shared'};
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Los_Angeles'});
  const own=(table,fields)=>db.from(table).select(fields).eq('owner_id',uid);
  const read=async query=>{
    const {data,error}=await query.abortSignal(signal);
    if(error||!data) throw Error('Unavailable');
    return data;
  };
  const owner=await read(db.from('studio_access').select('studio_role').eq('user_id',uid).single());
  if(owner.studio_role!=='owner') return {error:'Unavailable'};
  if(app==='Workouts'){
    const settings=await read(own('workout_settings','enabled').single());
    if(!settings.enabled) return {error:'Workouts disabled'};
    const {payload}=await read(db.from('workout_feed').select('payload').single());
    return {today,updated:payload.updated,plans:payload.days.filter(d=>d.date>=today)
      .sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3)
      .map(d=>({date:d.date,summary:String(d.summary).slice(0,900)}))};
  }
  const queries={
    Reminders:()=>own('personal_reminders','title,due_date').eq('status','active').is('parent_slug',null).order('due_date'),
    Shopping:()=>own('studio_list','title').eq('checked',false).order('created_at',{ascending:false}),
    Library:()=>own('library_tracker_items','title,status,deadline').in('status',['loan','ready']).order('deadline'),
    Counters:()=>own('daily_counters','label,total').eq('day',today).order('label')
  };
  const rows=await read(queries[app]().limit(16));
  return {app,today,partial:rows.length>15,items:rows.slice(0,15)};
}
