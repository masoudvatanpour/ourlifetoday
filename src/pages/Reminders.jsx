import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus, Plug } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import { refreshInstalledNotificationBadge } from '../lib/notifications';
import { groupReminders, dueLabel } from '../lib/reminders';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';

function Connections() {
  const [connection, setConnection] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    supabase.from('entry_connections').select('expires_at,scopes').maybeSingle().then(({data,error}) => {
      if (error) setError('Couldn’t load your connection.');
      setConnection(data);
      setBusy(false);
    });
  }, []);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    const values = new FormData(event.currentTarget);
    const table = supabase.from('entry_connections');
    const result = connection
      ? await table.delete().eq('expires_at',connection.expires_at)
      : await table.insert({ fingerprint: values.get('fingerprint').trim(), scopes: values.getAll('scope') })
          .select('expires_at,scopes').single();
    if (result.error) setError('Couldn’t change access. Check the fingerprint and open Rental Brain before connecting rentals.');
    else { setConnection(result.data); setError(''); }
    setBusy(false);
  }
  return <details className="panel p-4 mt-7">
    <summary className="font-bold cursor-pointer"><Plug className="inline mr-2" size={18} />Connect an AI client</summary>
    <form className="grid gap-3 mt-4 text-sm" onSubmit={save}>
      {connection ? <p>{new Date(connection.expires_at) > new Date() ? 'Connected until' : 'Expired'} {new Date(connection.expires_at).toLocaleDateString()} · {connection.scopes.join(', ')}</p> : <>
        <p>Let your own MCP client add items for 30 days. It can’t list, edit or delete records. Only use a fingerprint you generated yourself.</p>
        <label>Client fingerprint<input required className="block w-full p-3 mt-1" name="fingerprint" pattern="[0-9a-f]{64}" placeholder="64 characters · never paste a token" /></label>
        {['reminders','goals','rentals'].map(scope => <label key={scope} className="flex gap-2 items-center">
          <input name="scope" type="checkbox" value={scope} defaultChecked={scope==='reminders'} />
          {scope==='rentals' ? 'Add rental reminders and expenses' : 'Add '+scope}
        </label>)}
      </>}
      {error && <p role="alert">{error}</p>}
      <button className="olt-quiet justify-self-start" disabled={busy}>{connection ? 'Disconnect' : 'Connect client'}</button>
    </form>
  </details>;
}

export default function Reminders() {
  const {supabaseUser}=useAuth();
  const [studio,setStudio] = useState(false);
  useEffect(() => { supabase.from('studio_access').select('user_id').maybeSingle().then(({data})=>setStudio(Boolean(data))); },[]);
  const [items, setItems] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [revision,refresh] = useState(0);
  useEffect(() => {
    let active=true;
    async function load() {
      const {data,error}=await supabase.from('personal_reminders')
        .select('slug,title,status,due_date,updated_at').order('due_date');
      if (!active) return;
      if (error) setError('Couldn’t load reminders.');
      else { setItems(data); setError(''); }
    }
    load();
    window.addEventListener('focus',load);
    return () => { active=false; window.removeEventListener('focus',load); };
  },[revision]);
  async function save(event,item) {
    event.preventDefault();
    const form=event.currentTarget;
    const table=supabase.from('personal_reminders');
    setBusy(true);
    const query=item ? table.update({status:item.status==='completed'?'active':'completed',updated_at:new Date().toISOString()}).eq('slug',item.slug)
      : table.insert({title:form.elements.title.value.trim(), due_date:form.elements.date.value || null});
    const {error}=await query.select('slug').single();
    if (error) setError('Couldn’t save the reminder. Please try again.');
    else {
      if (!item) form.reset();
      refresh(n=>n+1);
      void refreshInstalledNotificationBadge(supabaseUser?.id);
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
      <form className="panel p-4 flex flex-wrap gap-3 items-end" onSubmit={save}>
        <label className="grow text-sm font-bold">What do you need to do?
          <input name="title" required pattern=".*\S.*" maxLength={200} placeholder="Add a reminder" className="block mt-2 p-3 w-full font-normal text-base" /></label>
        <label className="text-sm font-bold">Due date (optional)
          <input type="date" name="date" className="block mt-2 p-3 w-full font-normal text-base" /></label>
        <button className="primary" disabled={busy}><Plus size={17}/>Add</button>
      </form>
      {error && <p role="alert" className="mt-4">{error} <button className="underline" onClick={()=>refresh(n=>n+1)}>Reload</button></p>}
      {!error && !items?.length && <p className="text-gray-500 mt-6">{items ? 'No reminders yet.' : 'Loading…'}</p>}
      {section('Waiting on you',groups.waiting)}
      {section('Upcoming',groups.upcoming)}
      {section('Recently completed',groups.completed)}
      {studio && <Connections />}
    </main>
  </>;
}
