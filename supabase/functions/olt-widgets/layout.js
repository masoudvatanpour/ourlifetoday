// Declarative, bounded widget data. The phone renders this schema, never remote code.
import { progressFromDone, topWidgetGoals, widgetPaceSummary, yearlyTarget } from '../../../src/lib/yearlyGoals.js';
export const widgets={
  counters:{title:'Counters',icon:'number',color:'#B8D8FF',route:'/counters'},
  workout:{title:'Today’s workout',icon:'figure.strengthtraining.traditional',color:'#CDEE9B',route:'/workout/'},
  reminders:{title:'Reminders',icon:'checklist',color:'#F8D78C',route:'/parent/reminders'},
  library:{title:'Library',icon:'books.vertical.fill',color:'#B8D8FF',route:'/library'},
  yearly_goals:{title:'Yearly Goals',icon:'flag.fill',color:'#F8D78C',route:'/2027-goals'},
};
export function parseView(view){
  if(view===undefined||view==='dashboard')return ['counters','workout','reminders'];
  if(typeof view!=='string'||view.length>120)return null;
  const keys=view.split(',').map(k=>k.trim().toLowerCase());
  return keys.length>=1&&keys.length<=5&&new Set(keys).size===keys.length&&keys.every(k=>Object.hasOwn(widgets,k))?keys:null;
}
const clean=(v,n=100)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
const num=v=>Number.isSafeInteger(v)&&v>=0?v:0;
function workoutSections(r){
  const parts=(Array.isArray(r.parts)?r.parts:[]).slice(0,3).map(p=>({
    title:clean(p?.name,75),
    // Deployed older normalizers may only provide the original detail string.
    // Keep its literal segments and order; never infer or manufacture reps.
    lines:(Array.isArray(p?.lines)?p.lines:typeof p?.detail==='string'?p.detail.split(' · '):[]).slice(0,6)
      .map(line=>clean(line,120)).filter(Boolean),
  })).filter(p=>p.title||p.lines.length);
  if(parts.some(p=>p.lines.length))return parts;
  const lines=typeof r.summary==='string'?r.summary.split(/\r?\n/).map(line=>clean(line,120)).filter(Boolean).slice(0,6):[];
  return lines.length?[{title:'',lines}]:parts;
}
export function widgetCard(kind,r,status=200){
  const meta=widgets[kind];
  if(status!==200)return {...meta,state:'unavailable',headline:[401,403].includes(status)?'Not connected':'Unable to refresh',detail:[401,403].includes(status)?'Enable app in widget settings':'Tap to open app',route:[401,403].includes(status)?'/studio/widgets':meta.route};
  if(kind==='counters'){
    const items=(Array.isArray(r.items)?r.items:[]).slice(0,8).map(x=>({label:[clean(x.person,40),clean(x.label,60)].filter(Boolean).join(' · '),value:String(num(x.total))}));
    return {...meta,state:'ok',headline:items.length?'':'No counters today',rows:items,total:num(r.count)};
  }
  if(kind==='workout'){
    // Dynamic title: server day_label wins; else derive from record date vs
    // today in Los Angeles so an older edge normalizer still labels right.
    let label=['Today','Tomorrow','Monday'].includes(r.day_label)?r.day_label:null;
    if(!label&&typeof r.date==='string'){
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());
      if(r.date===today)label='Today';
      else if(r.date>today){
        const diff=Math.round((Date.parse(r.date)-Date.parse(today))/86400000);
        label=diff===1?'Tomorrow':new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'}).format(new Date(r.date+'T12:00:00Z'));
      }
    }
    label=label||'Today';
    return {...meta,title:label+'’s workout',state:'ok',headline:r.state==='planned'?clean(r.title)||label+'’s plan':r.state==='disabled'?'Workouts off':'No workout posted',detail:r.state==='planned'?clean(r.summary,280):'',extra:r.state==='planned'?(Array.isArray(r.parts)?r.parts.slice(1,3).map(p=>clean(p.name,75)).filter(Boolean).join(' · '):''):'',workoutSections:r.state==='planned'?workoutSections(r):[]};
  }
  if(kind==='reminders')return {...meta,state:'ok',headline:String(num(r.today)+num(r.overdue))+' due or overdue',detail:num(r.overdue)+' overdue · '+num(r.active)+' open',summary:String(num(r.today)+num(r.overdue))+' due · '+num(r.active)+' open'};
  if(kind==='yearly_goals'){
    const todayKey=typeof r.date==='string'?r.date:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());
    const goals=(Array.isArray(r.items)?r.items:[]).map(item=>({
      id:item.id,title:item.title,icon:item.icon,year:item.year,cadence:item.cadence,period_target:item.period_target,
      archived_at:null,done:num(item.done),completed_at:item.completed_at||null,
    }));
    const ranked=goals.map(goal=>({goal,progress:progressFromDone(goal,goal.done,todayKey)}));
    const cadenceLabel={milestone:'By year end',daily:'Daily',weekly:'Weekly',monthly:'Monthly',quarterly:'Quarterly',yearly:'Yearly'};
    const top=topWidgetGoals(goals,{},todayKey,12);
    const rows=top.map(({goal,progress})=>{
      const target=progress.target||yearlyTarget(goal);
      const done=Math.min(num(goal.done),target);
      const once=goal.cadence==='milestone'&&target===1;
      const pace=progress.met||goal.cadence==='milestone'?null:(progress.pace||null);
      const value=once?(progress.met?'Done':'To do')
        :progress.met?(goal.completed_at&&num(goal.done)<target?'Done':'Met')
        :goal.cadence==='milestone'?done+'/'+target
        :done+'/'+target+' · '+(pace||'');
      return {id:goal.id,label:clean(goal.title,60),value,cadence:cadenceLabel[goal.cadence]||'',
        done,target,ratio:target?Math.min(1,done/target):0,pace,once,met:Boolean(progress.met)};
    });
    const met=ranked.filter(item=>item.progress.met).length;
    const total=num(r.count)||ranked.length;
    return {...meta,state:'ok',headline:rows.length?met+' of '+total+' met':'No yearly goals',
      detail:rows.length?'':'Add a goal in Yearly Goals',summary:widgetPaceSummary(rows),rows,total};
  }
  return {...meta,state:'ok',headline:num(r.attention)+' need attention',detail:num(r.ready)+' ready · '+num(r.overdue)+' overdue · '+num(r.soon)+' due soon'};
}
export async function widgetLayout(view,read){
  const keys=parseView(view);
  if(!keys)return null;
  const cards=await Promise.all(keys.map(async kind=>{
    try{const result=await read(kind);return widgetCard(kind,result.record,result.status);}
    catch{return widgetCard(kind,{},503);}
  }));
  return {version:1,title:keys.length===1?widgets[keys[0]].title:'Our Life Today',cards,checkedAt:new Date().toISOString()};
}
