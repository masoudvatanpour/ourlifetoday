import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, Clock, Library, Plus, RefreshCw, ExternalLink } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { libraryStatuses, libraryToday, daysUntil, needsAttention, libraryDeadlineLabel, sortLibrary } from '../lib/libraryTracker';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { useAuth } from '../lib/AuthContext';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';

const empty = {title:'', account_label:'Family', status:'loan', deadline:'', pickup_branch:'',queue_position:''};
const catalog = 'https://kcls.bibliocommons.com/v2/checkedout';
const holds = 'https://kcls.bibliocommons.com/v2/holds';
const fields = 'id,title,account_label,status,deadline,pickup_branch,queue_position';
const fmt = date => new Date(date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});

export default function LibraryTracker() {
  const {supabaseUser}=useAuth();
  const [items,setItems]=useState(null);
  const [draft,setDraft]=useState(empty);
  const [editing,setEditing]=useState(null);
  const [showForm,setShowForm]=useState(false);
  const [filter,setFilter]=useState('all');
  const [account,setAccount]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const [today,setToday]=useState(libraryToday);
  const [checkedAt,setCheckedAt]=useState(null);
  const poll=useRef(null);
  const refresh=()=>poll.current?.refresh();
  useEffect(()=>{
    let active=true;
    poll.current=startBoundedPoll({
      key:'library',authKey:'library:'+supabaseUser?.id,policy:pollPolicies.library,
      read:async signal=>{
        setToday(libraryToday());
        const {data,error}=await supabase.from('library_tracker_items').select(fields).abortSignal(signal);
        if(error)throw error;
        if(active&&!signal.aborted){setItems(data);setError('');setCheckedAt(Date.now());}
        return {empty:!data.length};
      },
      onError:()=>{if(active)setError('Could not refresh your library list. Showing last loaded data, if available.');},
      onPause:()=>{if(active)setError('Refresh paused. Your tracker may be out of date.');},
    });
    const pull=event=>{event.preventDefault();refresh();};
    window.addEventListener('olt-pull-refresh',pull);
    return ()=>{active=false;poll.current.stop();window.removeEventListener('olt-pull-refresh',pull);};
  },[]);
  const change=(name,value)=>setDraft(d=>({...d,[name]:value}));
  function start(item){
    setDraft(item ? {...item,deadline:item.deadline||'',pickup_branch:item.pickup_branch||'',queue_position:item.queue_position??''} : empty);
    setEditing(item?.id||null);setShowForm(true);setFeedback('');setError('');
  }
  async function save(event){
    event.preventDefault();
    if(busy)return;
    const title=draft.title.trim(), label=draft.account_label.trim();
    if(!title||!label){setError('Enter a title and account nickname.');return;}
    if(draft.status==='loan'&&!draft.deadline){setError('A checked-out item needs a due date.');return;}
    setBusy(true);setError('');setFeedback('');
    const payload={title,account_label:label,status:draft.status,
      deadline:draft.deadline||null,
      queue_position:draft.status==='loan'||!draft.queue_position?null:Number(draft.queue_position),
      pickup_branch:draft.status==='loan'?null:draft.pickup_branch.trim()||null};
    const query=editing?supabase.from('library_tracker_items').update(payload).eq('id',editing):supabase.from('library_tracker_items').insert(payload);
    try{
      const {data,error}=await query.select(fields).single();
      if(error)throw error;
      setItems(old=>[...(old||[]).filter(x=>x.id!==data.id),data]);
      setShowForm(false);setEditing(null);setFeedback(editing?'Item updated.':'Item added.');
      refresh();
    }catch{setError('Could not save the item. Your draft is still here.');}
    finally{setBusy(false);}
  }
  async function remove(item){
    if(busy||!window.confirm('Remove this item from your tracker? This does not change your KCLS account.'))return;
    setBusy(true);setError('');setFeedback('');
    try{
      const {error}=await supabase.from('library_tracker_items').delete().eq('id',item.id).select('id').single();
      if(error)throw error;
      setItems(old=>old.filter(x=>x.id!==item.id));setFeedback('Item removed from tracker.');
      if(editing===item.id){setShowForm(false);setEditing(null);}
      refresh();
    }catch{setError('Could not remove the item. Please try again.');}
    finally{setBusy(false);}
  }
  const list=items||[];
  const accounts=[...new Set(list.map(i=>i.account_label))].sort();
  const selected=list.filter(i=>!accounts.includes(account)||i.account_label===account);
  const counts={ready:selected.filter(i=>i.status==='ready').length,
    due:selected.filter(i=>i.status==='loan'&&needsAttention(i,today)).length,
    waiting:selected.filter(i=>i.status==='waiting'||i.status==='paused').length};
  const visible=sortLibrary(selected.filter(i=>filter==='all'||(filter==='attention'?needsAttention(i,today):filter==='due'?i.status==='loan'&&needsAttention(i,today):filter==='pending'?['waiting','paused'].includes(i.status):i.status===filter)));
  return <>
    <header className="entry-bar"><Brand/><div className="flex items-center gap-2"><a href="/apps/"><ArrowLeft aria-hidden/>All apps</a><SignOut/></div></header>
    <main className="content pb-12" style={{maxWidth:900}}>
      <header className="page-head flex-wrap gap-3">
        <div><p className="text-sm font-semibold text-emerald-800">King County Library System</p><h1>Library Tracker</h1><p>Keep track of family checkouts and holds.</p></div>
        <div className="flex gap-2 flex-wrap"><a className="olt-quiet" href={catalog} target="_blank" rel="noopener noreferrer">KCLS checkouts <ExternalLink size={16} aria-hidden/></a><a className="olt-quiet" href={holds} target="_blank" rel="noopener noreferrer">KCLS holds <ExternalLink size={16} aria-hidden/></a></div>
      </header>
      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div><strong>Record-based tracking · No automatic KCLS sync</strong><p className="text-sm text-gray-700">Enter dates from your account or notices. Confirm changes, renewals and pickup deadlines at KCLS.</p></div>
        <button className="olt-quiet" onClick={()=>refresh()} disabled={busy}><RefreshCw size={16} aria-hidden/>Refresh tracker</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
        {[['Ready to collect or borrow',counts.ready,Library,'ready'],['Due within 3 days or overdue',counts.due,CalendarDays,'due'],['Pending / paused holds',counts.waiting,Clock,'pending']].map(([label,count,Icon,key])=>
          <button key={key} className="panel text-left p-5" aria-pressed={filter===key} onClick={()=>setFilter(filter===key?'all':key)}>
            <Icon size={22} className="text-emerald-800" aria-hidden/><p className="text-3xl font-bold mt-2">{items?count:'—'}</p><p className="text-sm font-semibold">{label}</p>
          </button>)}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 mt-7">
        <div className="flex flex-wrap gap-2">
          <label className="text-sm font-semibold">Show<select className="block mt-1 p-2" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">All items</option><option value="attention">Needs attention</option><option value="due">Due soon or overdue</option><option value="pending">Pending / paused holds</option>
            {Object.entries(libraryStatuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label className="text-sm font-semibold">Account<select className="block mt-1 p-2" value={accounts.includes(account)?account:''} onChange={e=>setAccount(e.target.value)}>
            <option value="">All accounts</option>{accounts.map(a=><option key={a}>{a}</option>)}</select></label>
        </div>
        <button className="primary" disabled={busy||!items} onClick={()=>start()}><Plus size={17} aria-hidden/>Add item</button>
      </div>
      {error&&<p className="mt-4 font-semibold text-red-800" role="alert">{error}</p>}
      {feedback&&<p className="mt-4 text-emerald-800" role="status">{feedback}</p>}
      {showForm&&<form className="panel p-5 mt-5 grid gap-4" onSubmit={save}>
        <h2>{editing?'Edit tracked item':'Add a library item'}</h2>
        <p className="text-sm text-gray-700">Only save item details and a nickname. Do not enter card numbers, PINs or full email notices. Records are stored in your signed-in account until removed. <a className="underline" href="/privacy/">Privacy &amp; help</a></p>
        <label className="font-semibold text-sm">Title<input className="block w-full mt-1 p-3" maxLength={200} required value={draft.title} onChange={e=>change('title',e.target.value)}/></label>
        <label className="font-semibold text-sm">Account nickname<input className="block w-full mt-1 p-3" maxLength={60} required value={draft.account_label} onChange={e=>change('account_label',e.target.value)}/></label>
        <label className="font-semibold text-sm">Status<select className="block w-full mt-1 p-3" value={draft.status} onChange={e=>setDraft(d=>({...d,status:e.target.value,deadline:'',queue_position:''}))}>{Object.entries(libraryStatuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="font-semibold text-sm">{draft.status==='loan'?'Due date':draft.status==='ready'?'Pickup or checkout deadline (if known)':'Hold expiration (if known; not a pickup deadline)'}<input className="block w-full mt-1 p-3" type="date" min="1900-01-01" max="9999-12-31" required={draft.status==='loan'} value={draft.deadline} onChange={e=>change('deadline',e.target.value)}/></label>
        {['waiting','paused'].includes(draft.status)&&<label className="font-semibold text-sm">Queue position (optional)<input className="block w-full mt-1 p-3" type="number" min="1" max="10000000" value={draft.queue_position} onChange={e=>change('queue_position',e.target.value)}/></label>}
        {draft.status!=='loan'&&<label className="font-semibold text-sm">Pickup branch (optional)<input className="block w-full mt-1 p-3" maxLength={100} placeholder="Bothell" value={draft.pickup_branch} onChange={e=>change('pickup_branch',e.target.value)}/></label>}
        <div className="flex flex-wrap gap-2"><button className="primary" disabled={busy}>{busy?'Saving…':'Save item'}</button><button type="button" className="olt-quiet" disabled={busy} onClick={()=>{setShowForm(false);setEditing(null);setError('');}}>Cancel</button></div>
      </form>}
      {checkedAt && <p className="text-sm text-gray-500 mt-3">Last checked: {new Date(checkedAt).toLocaleString()}</p>}
      {!items&&!error&&<p className="mt-8" role="status">Loading library items…</p>}
      {items&&visible.length===0&&<div className="panel mt-5 p-8 text-center"><BookOpen className="mx-auto text-emerald-800" size={36} aria-hidden/><h2 className="mt-3">{items.length?'No matching items':'Your library list is empty'}</h2><p className="text-gray-700 mt-2">{items.length?'Try a different filter.':'Add your first checkout or hold to start tracking.'}</p></div>}
      {!!visible.length&&<ul className="panel divide-y mt-5">{visible.map(item=>{
        const urgent=!!item.deadline&&daysUntil(item.deadline,today)<=3;
        return <li key={item.id} className="p-4 flex flex-wrap gap-3 items-start">
          <BookOpen size={24} className="text-emerald-800 mt-1" aria-hidden/>
          <div className="flex-1 min-w-0 break-words"><strong className="block">{item.title}</strong>
            <p className="text-sm text-gray-700">{item.account_label} · {libraryStatuses[item.status]}{item.pickup_branch?' · '+item.pickup_branch:''}{item.queue_position?' · Queue #'+item.queue_position:''}</p>
            <p className={'text-sm mt-1 font-semibold '+(urgent?'text-red-800':'text-emerald-900')}>{item.deadline?fmt(item.deadline)+' · ':''}{libraryDeadlineLabel(item,today)}</p>
          </div>
          <div className="flex flex-wrap gap-2"><button className="olt-quiet" disabled={busy} onClick={()=>start(item)} aria-label={'Edit '+item.title}>Edit</button><button className="olt-quiet" disabled={busy} onClick={()=>remove(item)} aria-label={'Remove '+item.title}>Remove</button></div>
        </li>;
      })}</ul>}
    </main>
  </>;
}
