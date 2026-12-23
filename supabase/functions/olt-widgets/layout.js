// Declarative, bounded widget data. The phone renders this schema, never remote code.
export const widgets={
  counters:{title:'Counters',icon:'number',color:'#B8D8FF',route:'/counters'},
  workout:{title:'Today’s workout',icon:'figure.strengthtraining.traditional',color:'#CDEE9B',route:'/workout/'},
  reminders:{title:'Reminders',icon:'checklist',color:'#F8D78C',route:'/parent/reminders'},
  library:{title:'Library',icon:'books.vertical.fill',color:'#B8D8FF',route:'/library'},
};
export function parseView(view){
  if(view===undefined||view==='dashboard')return ['counters','workout','reminders'];
  if(typeof view!=='string'||view.length>120)return null;
  const keys=view.split(',').map(k=>k.trim().toLowerCase());
  return keys.length>=1&&keys.length<=4&&new Set(keys).size===keys.length&&keys.every(k=>Object.hasOwn(widgets,k))?keys:null;
}
const clean=(v,n=100)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
const num=v=>Number.isSafeInteger(v)&&v>=0?v:0;
// The normalized workout record already exposes bounded movement totals and
// names. Convert the existing details into short display rows, never raw
// feed fields. Personal plans use their existing summary budget.
export function workoutRows(r){
  const parts=Array.isArray(r.parts)?r.parts.slice(0,3):[];
  const lines=parts.length?parts.flatMap((p,i)=>[
    ...(i?[clean(p?.name,75)]:[]),
    ...(typeof p?.detail==='string'?p.detail.slice(0,180).split(' · '):[])
  ]):typeof r.summary==='string'?r.summary.slice(0,280).split(/\r?\n| · |; /):[];
  let remaining=280;
  const rows=[];
  for(const line of lines){
    const value=clean(line,Math.min(90,remaining));
    if(value){rows.push(value);remaining-=value.length;}
    if(rows.length===8||remaining<=0)break;
  }
  // A plain single summary remains a paragraph instead of looking like a list.
  return !parts.length&&rows.length<=1?[]:rows;
}
export function widgetCard(kind,r,status=200){
  const meta=widgets[kind];
  if(status!==200)return {...meta,state:'unavailable',headline:[401,403].includes(status)?'Not connected':'Unable to refresh',detail:[401,403].includes(status)?'Enable app in widget settings':'Tap to open app',route:[401,403].includes(status)?'/studio/widgets':meta.route};
  if(kind==='counters'){
    const items=(Array.isArray(r.items)?r.items:[]).slice(0,8).map(x=>({label:[clean(x.person,40),clean(x.label,60)].filter(Boolean).join(' · '),value:String(num(x.total))}));
    return {...meta,state:'ok',headline:items.length?'':'No counters today',rows:items,total:num(r.count)};
  }
  if(kind==='workout')return {...meta,state:'ok',headline:r.state==='planned'?clean(r.title)||'Today’s plan':r.state==='disabled'?'Workouts off':'No workout posted',detail:r.state==='planned'?clean(r.summary,280):'',workoutLines:r.state==='planned'?workoutRows(r):[],extra:r.state==='planned'?(Array.isArray(r.parts)?r.parts.slice(1,3).map(p=>clean(p.name,75)).filter(Boolean).join(' · '):''):''};
  if(kind==='reminders')return {...meta,state:'ok',headline:String(num(r.today)+num(r.overdue))+' due or overdue',detail:num(r.overdue)+' overdue · '+num(r.active)+' open'};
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
