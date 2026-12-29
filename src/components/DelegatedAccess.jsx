import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { generateCredential } from '../lib/connectionManagement';
import { connectionDate, scopeLabels } from '../lib/connectionStatus';
import { pendingConsent, clearConsent } from '../lib/authorization';
import { client, registration, resource, returnURL } from '../../supabase/functions/olt-mcp/oauth.js';
import { ScopePicker, mcpChoices } from './IntegrationOverview';

const choices={today:'Today’s imported gym session, including scaled movements',...mcpChoices};
async function grants(clientId,action,params={}){
  const {data,error}=await supabase.rpc('olt_client_grants',{action,...params,requested_client:clientId});
  if(error || data==null) throw Error();
  return data;
}

export function Consent({request,user}){
  const [selected,setSelected]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const app=registration(request.clientId);
  function leave(code){
    clearConsent();
    location.replace(returnURL(request.clientId,request.state,code));
  }
  async function approve(){
    if(!selected.length || busy) return;
    setBusy(true);
    try {
      const current=pendingConsent();
      if(current?.clientId!==request.clientId || current?.state!==request.state || current.challenge!==request.challenge ||
        (await supabase.auth.getUser()).data.user?.id!==user.id) throw Error();
      const {token,fingerprint}=await generateCredential('code');
      await grants(request.clientId,'approve',{challenge:request.challenge,permissions:selected,fingerprint});
      leave(token);
    } catch {
      setError('Couldn’t approve access. Restart the connection in the requesting app.');
      setBusy(false);
    }
  }
  if(request.invalid || !app) return <section className="panel grid gap-4 p-5">
    <h1>Connection request unavailable</h1>
    <p>Start a new connection in the requesting app. No access was granted.</p>
    <a className="olt-quiet" href="/admin/connections" onClick={clearConsent}>Back to connections</a>
  </section>;
  return <section className="panel grid gap-4 p-5 max-w-xl mx-auto">
    <h1 className="text-2xl font-bold">Connect {app.name}?</h1>
    <p className="break-words">Signed in as {user.email}. Choose what {app.name} can read.</p>
    <ScopePicker choices={choices} disabled={busy} onChange={setSelected}/>
    <p>{app.name} can keep reading these items until you disconnect it or 90 days pass without renewal.
      Approval replaces the previous {app.name} grant when connected. Data already shared may remain with {app.provider}.</p>
    {error&&<p role="alert">{error}</p>}
    <div className="flex gap-3 flex-wrap">
      <button className="primary" disabled={!selected.length||busy} onClick={approve}>{busy?'Connecting…':'Allow selected access'}</button>
      <button className="olt-quiet" disabled={busy} onClick={()=>leave()}>Deny</button>
    </div>
  </section>;
}

export function DelegatedAccess({clientId=client}){
  const app=registration(clientId);
  const [rows,setRows]=useState(null);
  const [message,setMessage]=useState('');
  const [revision,reload]=useState(0);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    grants(clientId,'list').then(data=>{if(active)setRows(data);})
      .catch(()=>{if(active)setMessage('Couldn’t load OAuth connections.');});
    return ()=>{active=false;};
  },[revision,clientId]);
  async function revoke(id){
    if(!confirm(`Disconnect ${app.name}? Future reads and renewals will stop. Previously shared data may remain.`))return;
    setBusy(true);
    try{setRows(await grants(clientId,'revoke',{grant_id:id}));setMessage(`${app.name} disconnected.`);}
    catch{setMessage('Couldn’t confirm disconnection. Refresh to check.');}
    finally{setBusy(false);}
  }
  return <section className="panel p-4 grid gap-3 my-4" aria-label="OAuth connections">
    <h2 className="font-bold text-xl">{app.name} · Read-only access</h2>
    {rows?.map(row=><div key={row.id} className="grid gap-2">
      <strong>{Date.parse(row.active_until)>Date.now()?'Authorized':'Expired'}</strong>
      <p>{row.scopes.map(s=>scopeLabels[s]).join(' · ')}</p>
      <p>Last request · {connectionDate(row.last_used)} · {row.requests}/300 today (UTC)</p>
      <p>Expires without renewal · {connectionDate(row.active_until,true)}</p>
      <button className="olt-quiet justify-self-start" disabled={busy} onClick={()=>revoke(row.id)}>Disconnect {app.name}</button>
    </div>)}
    <details><summary className="cursor-pointer py-2 font-bold">Connect with OAuth</summary>
      <p>In {app.name}’s custom app setup, choose OAuth with client ID metadata (CIMD). Use this MCP server address and approve only the items you want to share.</p>
      <code className="break-all">{resource}</code>
      <button className="olt-quiet ml-2" onClick={async()=>{
        try{await navigator.clipboard.writeText(resource);setMessage('Server address copied.');}
        catch{setMessage('Select the address to copy it manually.');}
      }}>Copy address</button>
    </details>
    <div role="status">{message||(!rows?'Checking access…':rows.length?'':'No OAuth connection.')}</div>
    <button className="olt-quiet justify-self-start" disabled={busy} onClick={()=>{setMessage('');reload(n=>n+1);}}>Refresh status</button>
  </section>;
}
