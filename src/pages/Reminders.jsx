import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Plus, Plug } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { groupReminders, dueLabel } from '../lib/reminders';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { useAuth } from '../lib/AuthContext';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';

export default function Reminders() {
  const {supabaseUser}=useAuth();
  const [studio,setStudio] = useState(false);
  useEffect(() => { supabase.from('studio_access').select('user_id').maybeSingle().then(({data})=>setStudio(Boolean(data))); },[]);
  const [items, setItems] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [checkedAt,setCheckedAt] = useState(null);
  const poll = useRef(null);
  const refresh = () => poll.current?.refresh();
  useEffect(() => {
    let active=true;
    poll.current=startBoundedPoll({
      key:'reminders',authKey:'reminders:'+supabaseUser?.id,policy:pollPolicies.reminders,automatic:false,
      read:async signal=>{
        const {data,error}=await supabase.from('personal_reminders')
          .select('slug,title,status,due_date,updated_at').order('due_date').abortSignal(signal);
        if(error)throw error;
        if(active&&!signal.aborted){setItems(data);setError('');setCheckedAt(Date.now());}
        return {empty:!data.length};
      },
      onError:()=>{if(active)setError('Couldn’t load reminders. Showing last loaded data, if available.');},
      onPause:()=>{if(active)setError('Refresh paused. Reminders may be out of date.');},
    });
    const pull=event=>{event.preventDefault();refresh();};
    window.addEventListener('olt-pull-refresh',pull);
    return ()=>{active=false;poll.current.stop();window.removeEventListener('olt-pull-refresh',pull);};
  },[]);
  async function save(event,item) {
    event.preventDefault();
    const form=event.currentTarget;
    const table=supabase.from('personal_reminders');
    setBusy(true);
    const query=item ? table.update({status:item.status==='completed'?'active':'completed',updated_at:new Date().toISOString()}).eq('slug',item.slug)
      : table.insert({title:form.elements.title.value.trim(), due_date:form.elements.date.value || null});
    const {data,error}=await query.select('slug,title,status,due_date,updated_at').single();
    if (error) setError('Couldn’t save the reminder. Please try again.');
    else {
      if (!item) form.reset();
      setItems(old=>[...(old||[]).filter(row=>row.slug!==data.slug),data]);
      refresh();
    }
    setBusy(false);
  }
  const groups=groupReminders(items || []);
  function section(title,list) {
    if (!list.length) return null;
    return <section className="mt-7"><h2>{title}</h2>
      <ul className="panel mt-3 divide-y">{list.map(item=><li key={item.slug} className="flex gap-3 items-center p-4">
        <button className="olt-quiet" aria-label={'Complete '+item.title}
          aria-pressed={item.status==='completed'} disabled={busy} onClick={event=>save(event,item)}>
          {item.status==='completed' ? 'Undo' : <Check size={17} />}</button>
        <div><strong>{item.title}</strong>{item.state && <p>{item.state}</p>}
          {item.due_date && <p className="text-sm text-gray-500">{dueLabel(item.due_date)}</p>}</div>
      </li>)}</ul>
    </section>;
  }
  return <>
    <header className="entry-bar"><Brand /><div className="flex items-center gap-2">
      <a href="/apps/"><ArrowLeft />All apps</a><SignOut /></div></header>
    <main className="content" style={{maxWidth:760}}>
      <header className="page-head"><h1>Reminders</h1></header>
      <form className="panel p-4 reminder-add-form" onSubmit={save}>
        <label className="text-sm font-bold reminder-title-field">What do you need to do?
          <input name="title" required pattern=".*\S.*" maxLength={200} placeholder="Add a reminder" className="block mt-2 p-3 w-full font-normal text-base" /></label>
        <label className="text-sm font-bold">Due date (optional)
          <input type="date" name="date" className="block mt-2 p-3 w-full font-normal text-base" /></label>
        <button className="primary" disabled={busy}><Plus size={17}/>Add</button>
      </form>
      {error && <p role="alert" className="mt-4">{error} <button className="underline" onClick={refresh}>Reload</button></p>}
      {checkedAt && <p className="text-sm text-gray-500 mt-3">Last checked: {new Date(checkedAt).toLocaleString()}</p>}
      {!error && !items?.length && <p className="text-gray-500 mt-6">{items ? 'No reminders yet.' : 'Loading…'}</p>}
      {section('Waiting on you',groups.waiting)}
      {section('Upcoming',groups.upcoming)}
      {section('Recently completed',groups.completed)}
      {studio && <a className="olt-quiet mt-7" href="/admin/connections#entries"><Plug size={18} aria-hidden/>Manage AI connections in Admin</a>}
    </main>
  </>;
}
