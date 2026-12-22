import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Plus, Plug } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { groupReminders, dueLabel } from '../lib/reminders';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';

const connectionFields = 'id,label,expires_at,scopes';

function Connections() {
  const [connections, setConnections] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true);
    supabase.from('entry_connections').select(connectionFields).order('expires_at').then(({data,error}) => {
      if (!active) return;
      if (error) setError('Couldn’t load your connections. Please reload.');
      else { setConnections(data); setError(''); }
      setBusy(false);
    });
    return () => { active = false; };
  }, [revision]);

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const label = values.get('label').trim();
    const scopes = values.getAll('scope');
    if (!label || !scopes.length) {
      setError('Enter a client label and choose at least one permission.');
      return;
    }
    setBusy(true);
    setError('');
    const { data, error } = await supabase.from('entry_connections').insert({
      label, fingerprint: values.get('fingerprint').trim(), scopes,
    }).select(connectionFields).single();
    if (error) setError('Couldn’t connect this client. Check that its fingerprint is new and that Rental Brain is set up if you selected rentals.');
    else {
      setConnections(previous => [...previous, data]);
      form.reset();
      setAdding(false);
    }
    setBusy(false);
  }

  async function disconnect(connection) {
    if (!window.confirm('Disconnect ' + connection.label + '? Items it already added will remain.')) return;
    setBusy(true);
    setError('');
    const { error } = await supabase.from('entry_connections').delete().eq('id', connection.id);
    if (error) setError('Couldn’t disconnect this client. Please try again.');
    else setConnections(previous => previous.filter(item => item.id !== connection.id));
    setBusy(false);
  }

  return <details className="panel p-4 mt-7">
    <summary className="font-bold cursor-pointer"><Plug className="inline mr-2" size={18} aria-hidden="true" />Connect an AI client</summary>
    <div className="grid gap-3 mt-4 text-sm">
      <p>Each client can add items for 30 days with its own permissions. It can’t list, edit or delete records. Disconnect clients independently.</p>
      {connections === null ? <p role="status">{busy ? 'Loading connections…' : 'Connections unavailable.'}</p> :
        connections.length ? <ul aria-label="Connected AI clients" className="divide-y">
          {connections.map(connection => <li key={connection.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 break-words">
              <strong>{connection.label}</strong>
              <p>{connection.scopes.join(', ')}</p>
              <p>{new Date(connection.expires_at) > new Date() ? 'Connected until' : 'Expired'} {new Date(connection.expires_at).toLocaleDateString()}</p>
            </div>
            <button type="button" className="olt-quiet" aria-label={'Disconnect ' + connection.label} disabled={busy} onClick={() => disconnect(connection)}>Disconnect</button>
          </li>)}
        </ul> : <p>No clients connected.</p>}
      {error && <p role="alert">{error}</p>}
      {connections === null && !busy && <button type="button" className="olt-quiet justify-self-start" onClick={() => refresh(n => n + 1)}>Reload connections</button>}
      {connections !== null && !adding && <button type="button" className="olt-quiet justify-self-start" disabled={busy} onClick={() => { setAdding(true); setError(''); }}>
        {connections.length ? 'Add another connection' : 'Add a connection'}
      </button>}
      {adding && <form className="grid gap-3" onSubmit={save}>
        <label>Client label<input required maxLength={80} name="label" className="block w-full p-3 mt-1" placeholder="e.g. ChatGPT or Muse" autoComplete="off" /></label>
        <label>Client fingerprint<input required className="block w-full p-3 mt-1" name="fingerprint" pattern="[0-9a-f]{64}" autoComplete="off" spellCheck={false} placeholder="64 characters · never paste a token" /></label>
        <p>Only use a fingerprint you generated yourself. Adding a client won’t disconnect existing clients.</p>
        <fieldset className="grid gap-2">
          <legend className="font-bold mb-2">Permissions</legend>
          {['reminders','goals','rentals'].map(scope => <label key={scope} className="flex gap-2 items-center">
            <input name="scope" type="checkbox" value={scope} defaultChecked={scope==='reminders'} />
            {scope==='rentals' ? 'Add rental reminders and expenses' : 'Add '+scope}
          </label>)}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className="olt-quiet" disabled={busy}>Connect client</button>
          <button type="button" className="olt-quiet" disabled={busy} onClick={() => { setAdding(false); setError(''); }}>Cancel</button>
        </div>
      </form>}
    </div>
  </details>;
}

export default function Reminders() {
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
