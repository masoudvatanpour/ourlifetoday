import {useEffect,useState} from 'react';
import {Brand} from '../components/Brand';
import {supabase} from '../lib/supabase';
import script from '../widgets/our-life-today.js.txt?raw';
const choices={
  counters:['Counters','Today’s counter labels, optional person names and values'],
  workout:['Today’s Workout','Today’s gym or personal workout summary'],
  reminders:['Reminders','Counts due today, overdue and open; no titles'],
  library:['Library Tracker','Counts of books/holds needing attention; no titles or account nicknames'],
};
const fields='owner_id,scopes,expires_at,last_used';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export default function Widgets(){
  const [ready,setReady]=useState(false),[row,setRow]=useState(null),[scopes,setScopes]=useState(['workout']),[token,setToken]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[layout,setLayout]=useState(['counters','workout','reminders']);
  useEffect(()=>{
    let active=true;
    (async()=>{
      const access=await supabase.from('studio_access').select('user_id').maybeSingle();
      if(!active)return;
      if(access.error||!access.data){setMessage('My Studio access is required for this pilot.');return;}
      const r=await supabase.from('widget_connections').select(fields).maybeSingle();
      if(!active)return;
      if(r.error){setMessage('Couldn’t load widget settings. Refresh to try again.');return;}
      setRow(r.data);if(r.data)setScopes(r.data.scopes);setReady(true);
    })().catch(()=>{if(active)setMessage('Widget settings unavailable.');});
    return()=>{active=false};
  },[]);
  useEffect(()=>{
    if(!token)return;
    const clear=()=>setToken('');
    const timer=setTimeout(clear,120000);window.addEventListener('pagehide',clear);
    return()=>{clearTimeout(timer);window.removeEventListener('pagehide',clear)};
  },[token]);
  async function connect(){
    if(busy||row||!scopes.length)return;
    setBusy(true);
    try{
      const secret='olt_widget_'+hex(crypto.getRandomValues(new Uint8Array(32)));
      const fingerprint=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))));
      const r=await supabase.from('widget_connections').insert({fingerprint,scopes}).select(fields).single();
      if(r.error)throw r.error;
      setRow(r.data);setToken(secret);setMessage('Connection created. Copy the token into Scriptable.');
    }catch{setMessage('Couldn’t confirm creation. Refresh before trying again.');}
    finally{setBusy(false);}
  }
  async function savePermissions(){
    if(!row||busy||!scopes.length||new Date(row.expires_at)<=new Date())return;
    if(!confirm('Update the apps that your existing widget token may read? Counter labels, person names and values may be visible on your Home Screen.'))return;
    setBusy(true);
    try{
      const r=await supabase.from('widget_connections').update({scopes}).eq('owner_id',row.owner_id).select(fields).single();
      if(r.error)throw r.error;
      setRow(r.data);setScopes(r.data.scopes);setMessage('Widget permissions saved. Your existing Scriptable token still works.');
    }catch{setMessage('Couldn’t save permissions. Refresh before trying again.');}
    finally{setBusy(false);}
  }
  async function revoke(){
    if(!row||busy||!confirm('Disconnect the widgets? Future reads will stop.'))return;
    setBusy(true);setToken('');
    try{
      const r=await supabase.from('widget_connections').delete().eq('owner_id',row.owner_id).select('owner_id').single();
      if(r.error)throw r.error;
      setRow(null);setMessage('Widgets disconnected. Remove them or reconnect.');
    }catch{setMessage('Couldn’t confirm disconnection. Reload and check.');}
    finally{setBusy(false);}
  }
  async function copy(text,success){try{await navigator.clipboard.writeText(text);setMessage(success);}catch{setMessage('Clipboard unavailable. Open the page in Safari and try again.');}}
  return <>
    <header className="entry-bar"><Brand/><a href="/apps/">← All apps</a></header>
    <main className="content" style={{maxWidth:740}}>
      <header className="page-head"><div><h1>iPhone widgets</h1><p>Combine counters, workout, reminders and other apps on your Home Screen.</p></div></header>
      {ready&&<>
        <section className="panel p-5 grid gap-4">
          <h2>1. Install the widget script</h2>
          <p>Install <a className="underline" href="https://apps.apple.com/us/app/scriptable/id1405459188" target="_blank" rel="noreferrer">Scriptable</a> on your iPhone.</p>
          <button className="primary" onClick={()=>copy(script,'Script copied. Replace the code in your existing Our Life Today script, or create it if new.')}>Copy widget script</button>
          <p>Open your existing <strong>Our Life Today</strong> script, select all code and paste the replacement. New users: tap + and name it Our Life Today. This update keeps your saved token.</p>
        </section>
        <section className="panel p-5 grid gap-4 mt-5">
          <h2>2. Connect your account</h2>
          <p>Choose your data. The read-only token expires after 90 days. Anyone viewing your phone may see widget content. Signing out of the site does not disconnect the widgets.</p>
          {row?<><h3 className="font-bold">{new Date(row.expires_at)>new Date()?'Connected':'Expired'} · {new Date(row.expires_at).toLocaleDateString()}</h3>
            <ul className="list-disc pl-5">{row.scopes.map(k=><li key={k}>{choices[k]?.[0]||k}</li>)}</ul>
            {token?<><p>Copy the token, open Scriptable, run the script and paste it in the secure prompt. The token is forgotten here after two minutes or when you leave.</p>
              <button className="primary" onClick={()=>copy(token,'Token copied. Paste only in the Scriptable secure prompt; then clear your clipboard.')}>Copy private widget token</button>
              <button className="olt-quiet" onClick={()=>setToken('')}>Done copying</button></>:<p>Your existing token is stored on your device. You can update permissions below without replacing it; disconnect and reconnect only if expired or compromised.</p>}
            {new Date(row.expires_at)>new Date()&&<><fieldset disabled={busy}><legend className="font-bold">Apps this connection may read</legend>
            {Object.entries(choices).map(([k,[title,detail]])=><label key={k} className="flex gap-3 items-center py-3 border-b">
              <input className="size-5 accent-emerald-800 shrink-0" type="checkbox" checked={scopes.includes(k)} onChange={e=>setScopes(e.target.checked?[...scopes,k]:scopes.filter(v=>v!==k))}/>
              <span><strong>{title}</strong><span className="block text-sm">{detail}</span></span></label>)}</fieldset>
            <button className="primary" disabled={busy||!scopes.length||scopes.length===row.scopes.length&&scopes.every(k=>row.scopes.includes(k))} onClick={savePermissions}>Save widget permissions</button></>}
            <p className="text-sm">Last request: {row.last_used?new Date(row.last_used).toLocaleString():'None recorded'}</p>
            <button className="olt-quiet text-red-800" disabled={busy} onClick={revoke}>Disconnect widgets</button>
          </>:<><fieldset disabled={busy}><legend className="font-bold">Select widget data</legend>
            {Object.entries(choices).map(([k,[title,detail]])=><label key={k} className="flex gap-3 items-center py-3 border-b">
              <input className="size-5 accent-emerald-800 shrink-0" type="checkbox" checked={scopes.includes(k)} onChange={e=>setScopes(e.target.checked?[...scopes,k]:scopes.filter(v=>v!==k))}/>
              <span><strong>{title}</strong><span className="block text-sm">{detail}</span></span></label>)}</fieldset>
            <button className="primary" disabled={busy||!scopes.length} onClick={connect}>Create widget token</button></>}
        </section>
        <section className="panel p-5 grid gap-4 mt-5">
          <h2>3. Add Home Screen widgets</h2>
          <ol className="list-decimal pl-5 space-y-2"><li>Long-press the Home Screen, choose Edit → Add Widget and search for Scriptable.</li><li>Pick large for the daily dashboard, or small/medium for a single app. Long-press the placed widget → Edit Widget.</li><li>Set Script to Our Life Today, then enter a Parameter from below. Repeat for other widgets.</li></ol>
          <div className="flex items-center justify-between gap-3"><span><strong>Daily dashboard</strong><span className="block text-sm">Counters, today’s workout and reminders</span></span><button className="olt-quiet" onClick={()=>copy('dashboard','Dashboard parameter copied.')}>Copy dashboard</button></div>
          <fieldset><legend className="font-bold">Build a custom widget</legend><p className="text-sm">Choose apps in display order. Deselect and reselect to move an app to the end.</p>
            {Object.entries(choices).map(([k,[title]])=><label key={k} className="flex gap-3 items-center py-2"><input type="checkbox" checked={layout.includes(k)} onChange={e=>setLayout(e.target.checked?[...layout,k]:layout.filter(v=>v!==k))}/>{title}{layout.includes(k)&&<span className="text-sm text-gray-600">({layout.indexOf(k)+1})</span>}</label>)}
          </fieldset><button className="primary" disabled={!layout.length} onClick={()=>copy(layout.join(','),'Custom parameter copied.')}>Copy custom parameter</button>
          <p className="text-sm">Use separate Scriptable widgets with different parameters. New supported apps will appear here without requiring a new script.</p>
          {Object.entries(choices).map(([k,[title]])=><div className="flex items-center justify-between gap-3" key={k}><span>{title}</span><button className="olt-quiet" onClick={()=>copy(k,'Parameter copied.')}>Copy {k}</button></div>)}
          <p className="text-sm">Widgets request updates every 30 minutes; iOS schedules actual refreshes. Tap for current data. Revocation stops future reads but the last rendered view can remain until iOS refreshes it.</p>
          <a className="underline" href="/privacy/">Privacy &amp; help</a>
        </section>
      </>}
      <p className="mt-4" role="status">{message||(!ready&&'Checking access…')}</p>
    </main>
  </>;
}
