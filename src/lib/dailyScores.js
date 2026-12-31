export function dailyScores(days,logs){
  const synced=new Set(days.map(day=>day.session_date));
  const entries=days.flatMap(({session_date,scores,checked_at})=>scores.map((score,index)=>{
    const value=score.sets.map(({primaryScore:a,secondaryScore:b})=>
      /time/i.test(score.type)?a+':'+String(b).padStart(2,'0'):
      /weight/i.test(score.type)?a+' × '+b+' '+(score.unit==='IMPERIAL'?'lb':score.unit==='METRIC'?'kg':''):
      b==null?String(a):a+' + '+b).join(', ');
    const note=(score.note||'').replace(/^\[Masoud's Muse\]\s*/,'').trim();
    const summary=note.includes(value)?note:[value,note].filter(Boolean).join(' · ');
    return {id:'pp-'+session_date+'-'+index,session_date,division:String(score.division).toLowerCase(),
      status:'logged',result_text:(score.title||score.type)+' · '+summary,
      detail:'PushPress · '+new Date(checked_at).toLocaleString()};
  }));
  return entries.concat(logs.filter(l=>l.status!=='logged'||!synced.has(l.session_date)))
    .sort((a,b)=>b.session_date.localeCompare(a.session_date));
}

