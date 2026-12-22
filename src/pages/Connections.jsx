import { useEffect, useState } from 'react';
import { Brand } from '../components/Brand';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import IntegrationOverview, { ConnectionExpiry } from '../components/IntegrationOverview';
import { connectionFields } from '../lib/connectionStatus';

const choices = {
  shopping: ['Shopping list','Item names and purchase status'],
  reminders: ['Reminders','Active reminders and due dates'],
  rentals: ['Rental Brain','Open maintenance and reminder titles, dates and priorities'],
  workouts: ['Workouts','Your personal plans, excluding the gym feed'],
  goals: ['Family Goals','Profile names, active goals and seven-day completion counts'],
  history: ['OpenAI history','Saved questions and answers, including any personal details'],
};
const url = import.meta.env.VITE_SUPABASE_URL + '/functions/v1/olt-mcp';
const fields = connectionFields.mcp;
const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');

export default function Connections() {
  const {supabaseUser} = useAuth();
  const [accessGranted,setAccessGranted]=useState(false);
  const [revision,setRevision]=useState(0);
  const [row,setRow]=useState(null);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [scopes,setScopes]=useState([]);
  const [secret,setSecret]=useState('');
  const [message,setMessage]=useState('');
  useEffect(()=>{
    let active=true;
    setReady(false);setMessage('');
    async function load() {
      const access=await supabase.from('studio_access').select('user_id').maybeSingle();
      if (!active) return;
      if (access.error || !access.data) { setAccessGranted(false);return setMessage('Studio access unavailable.'); }
      setAccessGranted(true);
      const result=await supabase.from('studio_mcp').select(fields).maybeSingle();
      if (!active) return;
      if (result.error) return setMessage('Couldn’t open connections. Reload to retry.');
      setRow(result.data);
      setReady(true);
    }
    load().catch(()=>{if(active)setMessage('Couldn’t check connections. Try again.');});
    return ()=>{ active=false; };
  },[revision]);
  useEffect(()=>{
    if (!secret) return;
    const forget=()=>setSecret('');
    const timer=setTimeout(forget,120000);
    window.addEventListener('pagehide',forget);
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',forget);};
  },[secret]);

  async function create() {
    if (busy || !scopes.length || row) return;
    setBusy(true);setMessage('');
    try {
      const token='olt_read_'+hex(crypto.getRandomValues(new Uint8Array(32)));
      const fingerprint=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
      const result=await supabase.from('studio_mcp').insert({scopes,fingerprint}).select(fields).single();
      if (result.error) throw result.error;
      setRow(result.data);setSecret(token);setScopes([]);
    } catch {setMessage('Couldn’t confirm creation. Reload to check before retrying.');}
    finally {setBusy(false);}
  }

  async function revoke() {
    if (!confirm('Revoke this connection? The client will lose access to future reads.')) return;
    setBusy(true);setSecret('');
    const result=await supabase.from('studio_mcp').delete().eq('id',row.id).select('id').single();
    if (result.error) setMessage('Couldn’t confirm revocation. Reload and check.');
    else {setRow(null);setMessage('Connection revoked.');}
    setBusy(false);
  }
  async function copy(value) {
    try {await navigator.clipboard.writeText(value);setMessage(value===url?'Address copied.':'Token copied. Clear your clipboard after setup.');}
    catch {setMessage('Clipboard unavailable. Use a browser that supports secure copying.');}
  }
  return <>
    <header className="entry-bar"><Brand/><a href="/apps/">← All apps</a></header>
    <main className="content connection-center" style={{maxWidth:720}}>
      <header className="page-head"><h1>Connection center</h1></header>
      {accessGranted && <IntegrationOverview accountId={supabaseUser.id}/> }
      {ready && <section className="panel p-5 grid gap-4">
        <div className="flex flex-wrap justify-between gap-3 items-center"><h2>Read-only MCP access</h2>
          <button className="olt-quiet" disabled={busy||Boolean(secret)} onClick={()=>setRevision(n=>n+1)}>Refresh MCP status</button></div>
        <p>One connection per account. Anyone with the token can read the selected data for seven days.
          Use a trusted client. It may keep copies after you revoke access.</p>
        {row ? <>
          <h3 className="font-bold flex flex-wrap gap-2 items-center">MCP client <ConnectionExpiry expiresAt={row.expires_at}/></h3>
          <p>Expiry: {new Date(row.expires_at).toLocaleString()}</p>
          <ul className="list-disc pl-5">{row.scopes.map(k=><li key={k}>{choices[k][0]}</li>)}</ul>
          <p>Last request · {row.last_used ? new Date(row.last_used).toLocaleString() : 'None recorded'}</p>
          <p>Choose Streamable HTTP in your client. Paste the token into its secure bearer token field. Never put it in a URL, chat or project file.</p>
          <code className="break-all">{url}</code>
          <button className="olt-quiet" onClick={()=>copy(url)}>Copy server address</button>
          {secret ? <>
            <p>Copy your token now. This page forgets it after two minutes or when you leave.</p>
            <button className="primary" onClick={()=>copy(secret)}>Copy private token</button>
            <button className="olt-quiet" onClick={()=>setSecret('')}>Done copying</button>
          </> : <p>To replace the token or change permissions, revoke and create a new connection.</p>}
          <button className="olt-quiet text-red-800" disabled={busy} onClick={revoke}>Revoke access</button>
        </> : <>
          <fieldset disabled={busy}>
            <legend className="font-bold">Choose what your client can read</legend>
            {Object.entries(choices).map(([key,[title,detail]])=>
              <label key={key} className="flex gap-3 items-center py-3 border-b cursor-pointer">
                <input className="size-5 accent-emerald-800 shrink-0" type="checkbox" checked={scopes.includes(key)}
                  onChange={e=>setScopes(e.target.checked?[...scopes,key]:scopes.filter(k=>k!==key))}/>
                <span><strong>{title}</strong><span className="block text-sm">{detail}</span></span>
              </label>)}
          </fieldset>
          <button className="primary" disabled={busy || !scopes.length} onClick={create}>Create read-only token</button>
        </>}
      </section>}
      <p role="status" className="mt-4">{message || (!ready && 'Checking access…')}</p>
      {!ready && message && <button className="olt-quiet mt-3" onClick={()=>setRevision(n=>n+1)}>Retry MCP access</button>}
    </main>
  </>;
}
