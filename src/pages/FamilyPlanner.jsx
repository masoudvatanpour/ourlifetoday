import { useEffect, useRef, useState } from 'react';
import AppHeader from '../components/AppHeader';
import { openStudioFile } from '../lib/studio';
import { today, formatDateDisplay } from '../lib/dateUtils';
import { days, emptyPlan, plannerCard, readPlan, storageKey, timeline, timeOf } from '../lib/familyPlanner';
import './familyPlanner.css';

export default function FamilyPlanner({uid}) {
  const [status,setStatus] = useState('Checking access…');
  const [plan,setPlan] = useState(null);
  const key = storageKey(uid);
  useEffect(()=>{
    const controller = new AbortController();
    openStudioFile('catalog',controller.signal).then(catalog=>{
      if (controller.signal.aborted) return;
      if (!catalog || !plannerCard(catalog)) return setStatus('This app is unavailable for this account.');
      try {
        const saved = localStorage.getItem(key);
        setPlan(saved===null ? emptyPlan() : readPlan(JSON.parse(saved)));
      } catch { setStatus('Could not open browser storage. Your saved plan was left unchanged.'); }
    }).catch(()=>{ if (!controller.signal.aborted) setStatus('Could not check access.'); });
    return ()=>controller.abort();
  },[key]);
  return <><AppHeader title={plan?'Family OS':'My Studio'}/>
    <main className="family-plan mx-auto max-w-2xl p-4">
      {plan ? <Planner {...{plan,setPlan}} store={key}/> : <div role="status">{status}
        {status.startsWith('Could') && <button onClick={()=>location.reload()}>Retry</button>}</div>}
    </main></>;
}

const colors = new Map(Object.entries({green:'#287450',blue:'#3865a0',purple:'#8054a2',pink:'#af4772',orange:'#a14c1d'}));
const labels = {todayEvents:'event',schedule:'activity',tasks:'task',members:'person'};
const tabs = {todayEvents:'Today',schedule:'Week',tasks:'Tasks',members:'Family'};
function Planner({plan,setPlan,store}) {
  const [tab,select] = useState('todayEvents');
  const [edit,open] = useState(null);
  const [error,report] = useState('');
  const [filter,person] = useState('');
  const [completed,show] = useState(false);
  const [date,setDate] = useState(today);
  useEffect(()=>{
    const tick = setInterval(()=>setDate(today()),30000);
    return ()=>clearInterval(tick);
  },[]);
  function save(next) {
    try {
      localStorage.setItem(store,JSON.stringify(next));
      setPlan(next);
      report('');
      open(null);
    } catch { report('Could not save. Check available browser storage and try again.'); }
  }
  function change(key,row,remove=false) {
    const next = {...plan,[key]:plan[key].filter(item=>item.id!==row.id)};
    if (!remove) next[key].push(row);
    if (remove && key==='members') {
      for (const list of ['tasks','schedule','todayEvents']) {
        const field = list==='tasks'?'assignedTo':'personId';
        next[list] = next[list].map(r=>r[field]===row.id?{...r,[field]:'both'}:r);
      }
      if (filter===row.id) person('');
    }
    save(next);
  }
  async function restore(file) {
    if (!file) return;
    try {
      if (file.size>5000000) throw Error();
      const next = readPlan(JSON.parse(await file.text()),date);
      if (confirm('Replace this browser’s plan with '+next.members.length+' people, '+next.tasks.length+' tasks, '+next.schedule.length+' activities and '+next.todayEvents.length+' events?')) save(next);
    } catch { report('Choose a valid Family OS JSON backup under 5 MB. Nothing was imported.'); }
  }
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(plan)],{type:'application/json'}));
    link.download = 'family-plan-'+date+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const who = r=> r.assignedTo || r.personId;
  const matches = r=> !filter || who(r)===filter || who(r)==='both';
  const tasks = plan.tasks.filter(matches).sort((a,b)=>Number(!!a.done)-Number(!!b.done) ||
    (a.dueDate||'9999').localeCompare(b.dueDate||'9999') ||
    ['high','medium','low'].indexOf(a.priority)-['high','medium','low'].indexOf(b.priority));
  function card(key,r) {
    const member = plan.members.find(m=>m.id===who(r));
    return <article className="panel flex items-center gap-2 p-2" key={key+r.id} style={{borderLeft:"5px solid "+(colors.get(r.color||member?.color)||"#287450")}}>
      {key==='tasks' && <label className="p-1"><input type="checkbox" aria-label={'Complete '+r.title} checked={!!r.done}
        onChange={()=>change(key,{...r,done:!r.done})}/></label>}
      <button className="flex-1 text-left min-w-0" onClick={()=>open({key,row:r})}>
        <strong className={r.done?'line-through':''}>{r.name ? [r.emoji,r.name].join(' ') : r.title}</strong>
        <span className="block text-sm font-normal text-slate-700">{key==='members' ?
          [r.role,r.age && 'Age '+r.age].filter(Boolean).join(' · ') :
          [timeOf(r),r.endTime && 'to '+r.endTime,member?.name||'Everyone',r.location,r.dueDate,r.priority,r.notes].filter(Boolean).join(' · ')}</span>
      </button>
    </article>;
  }
  function section(title,rows,key) {
    return <section className="grid gap-2 my-5" key={title}><h2 className="text-lg">{title}</h2>
      {rows.length ? rows.map(r=>card(key||(r.days?'schedule':'todayEvents'),r)) : <p>Nothing planned.</p>}</section>;
  }
  return <>
    <nav aria-label="Family planner" className="flex flex-wrap gap-1">{Object.entries(tabs).map(([key,label])=>
      <button key={key} aria-pressed={tab===key} onClick={()=>select(key)}>{label}</button>)}</nav>
    <div className="flex flex-wrap items-center justify-between gap-2 mt-6">
      <h1 className="text-2xl">{tab==='todayEvents'?formatDateDisplay(date):tabs[tab]}</h1>
      <button className="primary" onClick={()=>open({key:tab,row:{}})}>+ Add {labels[tab]}</button>
    </div>
    {tab!=='members' && !!plan.members.length && <select className="mt-4" aria-label="Filter by person" value={filter} onChange={e=>person(e.target.value)}>
      <option value="">Everyone</option>{plan.members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>}
    {!edit && error && <p role="alert">{error}</p>}
    {tab==='todayEvents' && <>
      {section('Timeline',timeline(plan,date).filter(matches))}
      {section('Due today or earlier',tasks.filter(t=>!t.done && t.dueDate && t.dueDate<=date),'tasks')}
      <button onClick={()=>open({key:'tasks',row:{}})}>+ Add task</button>
    </>}
    {tab==='schedule' && days.map(day=>section(day,plan.schedule.filter(r=>matches(r)&&r.days.includes(day))
      .sort((a,b)=>a.startTime.localeCompare(b.startTime)),'schedule'))}
    {tab==='tasks' && <><label><input type="checkbox" checked={completed} onChange={()=>show(!completed)}/> Show completed</label>
      {section('Assignments',tasks.filter(t=>completed||!t.done),'tasks')}</>}
    {tab==='members' && (plan.members.length ? section('Household',plan.members,'members') : <p className="my-4">Add a person to assign tasks and activities.</p>)}
    <details className="mt-8 border-t pt-3 text-sm"><summary>Browser storage &amp; backups</summary>
      <p>Saved on this browser for this account until cleared. Anyone with browser storage access can read it. Keep exported files private. Undated legacy events import as today.</p>
      <button onClick={download}>Export JSON</button>
      <label>Import JSON<input type="file" accept=".json" onChange={e=>{restore(e.target.files[0]);e.target.value='';}}/></label>
      <button onClick={()=>{if(confirm('Clear all family plans for this account on this browser?')){person('');save(emptyPlan());}}}>Clear local plan</button>
    </details>
    {edit && <Editor row={edit.row} kind={edit.key} {...{plan,change,error,date,filter}} close={()=>{report('');open(null);}}/>}
  </>;
}

function Editor({kind,row,plan,change,error,date,filter,close}) {
  const dialog = useRef(null);
  const [warning,warn] = useState('');
  useEffect(()=>{dialog.current.showModal();},[]);
  const member = kind==='members', task = kind==='tasks', recurring = kind==='schedule';
  const field = task?'assignedTo':'personId';
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const item = {...row,...Object.fromEntries(data),id:row.id || crypto.randomUUID()};
    const title = member?'name':'title';
    item[title] = item[title].trim();
    if (!item[title]) return warn('Enter a name or title.');
    if (recurring) {
      item.days = data.getAll('days');
      if (!item.days.length) return warn('Select at least one day.');
      if (item.endTime<=item.startTime) return warn('End time must follow start time.');
    }
    if (kind==='todayEvents') item.date = row.date || date;
    change(kind,item);
  }
  function input(name,label,type='text',fallback='',required=false) {
    return <label>{label}<input name={name} type={type} required={required} defaultValue={row[name]??fallback} maxLength={500}/></label>;
  }
  return <dialog className="family-editor rounded-2xl p-5" ref={dialog} onCancel={close} aria-labelledby="edit-heading">
    <form onSubmit={submit} className="grid gap-3">
      <h2 id="edit-heading" className="text-xl">{row.id?'Edit':'Add'} {labels[kind]}</h2>
      {member ? <>
        {input('name','Name','text','',true)}{input('emoji','Avatar','text','🙂')}
        <label>Role<select name="role" defaultValue={row.role||'adult'}><option value="adult">Adult</option><option value="kid">Child</option></select></label>
        {input('age','Age (optional)','number')}
      </> : <>
        {input('title','Title','text','',true)}
        <label>Assigned to<select name={field} defaultValue={row[field]||filter||'both'}>
          <option value="both">Everyone</option>{plan.members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        {task ? <>
          {input('dueDate','Due date','date',date)}
          <label>Priority<select name="priority" defaultValue={row.priority||'medium'}>{['high','medium','low'].map(p=><option key={p}>{p}</option>)}</select></label>
          {input('notes','Notes (optional)')}
        </> : recurring ? <>
          <fieldset><legend>Repeat on</legend><div className="flex flex-wrap gap-2">{days.map(d=><label key={d}>
            <input type="checkbox" name="days" value={d} defaultChecked={row.days?.includes(d)}/>{d}</label>)}</div></fieldset>
          {input('startTime','Start','time','09:00',true)}{input('endTime','End','time','10:00',true)}
          {input('location','Location (optional)')}
        </> : input('time','Time','time','09:00',true)}
      </>}
      {(member||recurring) && <label>Color<select name="color" defaultValue={row.color||'green'}>
        {[...colors.keys()].map(c=><option key={c}>{c}</option>)}</select></label>}
      {(warning||error) && <p role="alert">{warning||error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="primary">Save</button><button type="button" onClick={close}>Cancel</button>
        {row.id && <button type="button" className="text-red-800" onClick={()=>{
          if (confirm(member?'Remove this person and reassign their items to everyone?':'Delete this '+labels[kind]+'?')) change(kind,row,true);
        }}>Delete</button>}
      </div>
    </form>
  </dialog>;
}
