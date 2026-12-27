import { useEffect, useRef, useState } from 'react';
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
    const selected = apps.filter(app=>values.has(app.href));
    const prompt = editing ? 'Replace shared apps for ' : 'Grant admin access to ';
    if (!confirm(prompt+email+' with '+selected.length+' app copies?')) return;
    setBusy(true);
    setMessage('Preparing separate app copies…');
    try {
      const copies = await makeCopies(selected,id=>studioFile(id,controller.current.signal,accountId));
      await team(editing?'refresh':'grant',{email,id:editing?.id,...copies});
      form.reset();
      setEditing(null);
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
      setEditing(null);
      setMessage('Admin access removed.');
    } catch { setMessage('Couldn’t confirm removal. Reopen to check access.'); }
    finally { setBusy(false); }
  }
  return <div className="space-y-3">
    <p>Only you can add or remove admins. Each admin gets their own Studio, agents, MCP and widgets. Everyone in Studio can see the gym schedule.</p>
    <p role="status">{message}</p>
    {members?.map(member=><div key={member.id} className="border-t py-2 break-words">
      <strong>{member.email}</strong>
      <p>{apps.filter(a=>member.apps?.includes(packageId(a))).map(a=>a.title).join(', ') || 'Studio tools only'}</p>
      <button className="olt-quiet" disabled={busy} onClick={()=>setEditing(member)}>Update apps</button>
      <button className="olt-quiet" disabled={busy} onClick={()=>revoke(member)}>Remove admin</button>
    </div>)}
    {members && <form key={editing?.id || 'new'} onSubmit={grant}>
      <fieldset disabled={busy} className="space-y-3 min-w-0">
        <legend className="font-bold">{editing?'Update shared apps':'Add an admin'}</legend>
        <label className="block">Google email · must have signed in once
          <input type="email" name="email" defaultValue={editing?.email} readOnly={!!editing} required autoComplete="off" className="block w-full p-3 border rounded-xl"/>
        </label>
        <p>Select only apps you’ve checked for personal information. Each copy includes embedded data and code. Updating replaces all copies and keeps existing connections. Removing access can’t erase downloaded copies.</p>
        {apps.map(app=><label key={app.href} className="flex items-center gap-3 min-h-12">
          <input type="checkbox" name={app.href} defaultChecked={editing?.apps?.includes(packageId(app))} className="w-5 h-5"/>{app.title}
        </label>)}
        <button className="olt-quiet" type="submit">{busy?'Saving…':editing?'Replace shared apps':'Grant admin access'}</button>
        {editing && <button className="olt-quiet" type="button" onClick={()=>setEditing(null)}>Cancel</button>}
      </fieldset>
    </form>}
  </div>;
}
