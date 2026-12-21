const text=(x,n)=>typeof x==='string'?x.replace(/\s+/g,' ').trim().slice(0,n):'';
export function normalizeWorkout(record){
  if(record?.kind!=='workout'||record.state!=='imported')return record;
  const d=record.entry||{};
  const parts=(Array.isArray(d.parts)?d.parts:[]).slice(0,3).map(p=>({
    name:text(p?.name,75)||text(p?.kind,45),
    detail:[text(p?.cap,40),...(Array.isArray(p?.movements)?p.movements:[]).slice(0,4).map(m=>[text(m?.total,30),text(m?.name,70)].filter(Boolean).join(' '))].filter(Boolean).join(' · ').slice(0,180)
  })).filter(p=>p.name||p.detail);
  return {kind:'workout',date:record.date,state:'planned',title:parts[0]?.name||'Today’s workout',summary:text(d.summary,280),parts,source:'Gym workout'};
}
export function bundledWorkout(record,feed){
  if(record?.kind!=='workout'||record.state!=='fallback')return record;
  const entries=[...(Array.isArray(feed?.history)?feed.history:[]),...(Array.isArray(feed?.days)?feed.days:[])];
  const entry=entries.findLast(d=>d?.date===record.date);
  return entry?normalizeWorkout({...record,state:'imported',entry}):{kind:'workout',date:record.date,state:'empty'};
}
