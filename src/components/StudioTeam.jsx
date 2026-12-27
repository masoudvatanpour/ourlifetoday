import { useEffect, useRef, useState } from 'react';
import ManagedConnections from './ManagedConnections';
import { supabase } from '../lib/supabase';
import { studioFile } from '../lib/studio';
import { makeCopies, packageId } from '../lib/studioCopies';

export default function StudioTeam({ accountId }) {
  const [open,setOpen] = useState(false);
  return <details className="panel p-4 my-4" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer font-bold py-3">Manage admins <span className="font-normal">· Super admin</span></summary>
    {open && <TeamForm accountId={accountId}/>}
  </details>;
}

function TeamForm({accountId}) {
  const [apps,setApps] = useState([]);
  const [members,setMembers] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('Checking access…');
  const controller = useRef(null);
  const [editing,setEditing] = useState(null);

  const [selected,setSelected] = useState([]);
  const [adding,setAdding] = useState(false);
  const [connections,setConnections] = useState(null);
  function closePanel() {
    setEditing(null);
    setAdding(false);
    setSelected([]);
    setConnections(null);
  }
  function update(member) {
    closePanel();
    setEditing(member);
    setSelected(apps.filter(app=>member.apps?.includes(packageId(app))));
  }
  async function team(action,details={}) {
    const {data,error} = await supabase.rpc('studio_team',{action,actor:accountId,details})
      .abortSignal(controller.current.signal);
    if (error) throw error;
    setMembers(data);
  }
  useEffect(()=>{
    const request = new AbortController();
    controller.current = request;
    async function load() {
      try {
        const catalog = await studioFile('catalog',request.signal,accountId);
        if (!catalog || request.signal.aborted) throw Error();
        setApps(JSON.parse(catalog).filter(packageId));
        await team('list');
        setMessage('');
      } catch {
        if (!request.signal.aborted) setMessage('Couldn’t load admin access. Close and reopen to retry.');
      }
    }
    load();
    return ()=>request.abort();
  },[accountId]);

  async function grant(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = values.get('email').trim();

    const prompt = editing ? 'Replace shared apps for ' : 'Grant admin access to ';
    if (!confirm(prompt+email+' with '+selected.length+' app copies?')) return;
    setBusy(true);
    setMessage('Preparing separate app copies…');
    try {
      const copies = await makeCopies(selected,id=>studioFile(id,controller.current.signal,accountId));
      await team(editing?'refresh':'grant',{email,id:editing?.id,...copies});
      form.reset();
      closePanel();
      setMessage(editing?'Shared apps updated.':'Admin access granted.');
    } catch {
      setMessage('Couldn’t confirm access. Reopen to check the list and verify the Google account has signed in.');
    } finally { setBusy(false); }
  }
  async function revoke(member) {
    if (!confirm('Remove '+member.email+' from Studio? This disconnects their agents and devices and deletes their paired inboxes.')) return;
    setBusy(true);
    try {
      await team('revoke',{id:member.id});
      closePanel();
      setMessage('Admin access removed.');
    } catch { setMessage('Couldn’t confirm removal. Reopen to check access.'); }
    finally { setBusy(false); }
  }
  const available=apps.filter(app=>!selected.includes(app));
  return <div className="team-panel">
    {message&&<p role="status">{message}</p>}
    {members&&<>
      <div className="team-toolbar">
        <strong>Admins ({members.length})</strong>
        <button className="primary" disabled={busy} aria-expanded={adding} onClick={()=>{closePanel();setAdding(!adding);}}>Add admin</button>
      </div>
      {members.length>0&&<table className="team-table" aria-label="Admins and app access">
        <thead><tr><th scope="col">Admin</th><th scope="col">Shared apps</th><th scope="col">Actions</th></tr></thead>
        <tbody>{members.map(member=><tr key={member.id}>
          <th scope="row">{member.email}</th>
          <td><div className="team-actions">{member.apps?.length?member.apps.map(id=>
            <span className="team-chip" key={id}>{apps.find(app=>packageId(app)===id)?.title||'Unavailable app'}</span>
          ):'Studio tools only'}</div></td>
          <td><div className="team-actions">
            <button className="olt-quiet" disabled={busy} aria-expanded={editing?.id===member.id}
              onClick={()=>editing?.id===member.id?closePanel():update(member)}>Update apps</button>
            <button className="olt-quiet" disabled={busy} aria-expanded={connections?.id===member.id}
              onClick={()=>{closePanel();if(connections?.id!==member.id)setConnections(member);}}>Connections</button>
            <button className="olt-quiet team-remove" disabled={busy} onClick={()=>revoke(member)}>Remove admin</button>
          </div></td>
        </tr>)}</tbody>
      </table>}
      {connections&&<section className="team-editor">
        <div className="team-toolbar"><h2>{connections.email}</h2><button className="olt-quiet" onClick={closePanel}>Close</button></div>
        <ManagedConnections key={connections.id} member={connections.id} manager/>
      </section>}
      {(adding||editing)&&<form className="team-editor" key={editing?.id||'new'} onSubmit={grant}>
        <fieldset disabled={busy} className="space-y-3 min-w-0">
          <legend className="font-bold">{editing?'Update apps for '+editing.email:'Add an admin'}</legend>
          {editing?<input type="hidden" name="email" value={editing.email}/>:
            <label className="block">Google email · must have signed in once<input type="email" name="email" required autoComplete="off"/></label>}
          <label className="block">Add an app
            <select value="" disabled={!available.length} onChange={event=>{
              const app=available.find(a=>a.href===event.target.value);
              if(app)setSelected([...selected,app]);
            }}>
              <option value="" disabled>{available.length?'Choose an app':'No more apps available'}</option>
              {available.map(app=><option value={app.href} key={app.href}>{app.title}</option>)}
            </select>
          </label>
          {selected.map(app=><div className="team-toolbar" key={app.href}><strong>{app.title}</strong>
            <button type="button" className="olt-quiet team-remove" aria-label={'Remove app: '+app.title}
              onClick={()=>setSelected(selected.filter(a=>a!==app))}>Remove app</button></div>)}
          <p className="connection-muted">Check each app for embedded personal data. Downloaded copies can’t be recalled.</p>
          <div className="team-actions">
            <button className="primary" type="submit">{busy?'Saving…':editing?'Save apps':'Grant admin access'}</button>
            <button className="olt-quiet" type="button" onClick={closePanel}>Cancel</button>
          </div>
        </fieldset>
      </form>}
    </>}
  </div>;
}
