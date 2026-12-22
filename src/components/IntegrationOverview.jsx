import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Plus, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { PAIRING_APPS } from '../lib/pairingToken';
import { connectionFields, expiryStatus, scopeLabels, activityStatus, quotaStatus } from '../lib/connectionStatus';
import { generateCredential, workerConnectionName, workerPermissions } from '../lib/connectionManagement';

const agents = ['muse','codex'];
const format = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString() : 'Not recorded';
const readURL = import.meta.env.VITE_SUPABASE_URL + '/functions/v1/olt-mcp';
const entryChoices = {reminders:'Add reminders',goals:'Add daily goals',rentals:'Add rental reminders and expenses'};
const mcpChoices = {shopping:'Item names and purchase status',reminders:'Active reminders and due dates',rentals:'Open maintenance and reminders',workouts:'Personal workout plans, not gym feed',goals:'Profile names, active goals and completion counts',history:'Saved questions and answers, including personal details'};
const widgetChoices = {counters:'Today’s counter labels, person nicknames and values',workout:'Today’s workout summary',reminders:'Due, overdue and open counts only',library:'Books and holds needing attention, counts only'};

export function ConnectionExpiry({ expiresAt, now }) {
  const state = expiryStatus(expiresAt,now);
  return <span className="connection-tag" data-tone={state.tone}>{state.text}</span>;
}
function ScopePicker({choices,initial=[],disabled,onChange}) {
  const [scopes,setScopes]=useState(initial);
  return <fieldset disabled={disabled} className="grid gap-2">
    <legend className="font-bold mb-2">Permissions</legend>
    {Object.entries(choices).map(([key,detail])=><label key={key} className="flex items-start gap-3 py-1">
      <input type="checkbox" name="scope" value={key} checked={scopes.includes(key)}
        onChange={e=>{const next=e.target.checked?[...scopes,key]:scopes.filter(s=>s!==key);setScopes(next);onChange?.(next);}}/>
      <span><strong>{scopeLabels[key]||key}</strong><span className="block text-sm text-gray-500">{detail}</span></span>
    </label>)}
  </fieldset>;
}
function Row({name, expires, scopes, activity, meter, lastUsed, now, disabled, onDisconnect, onRename, children}) {
  const [renaming,setRenaming]=useState(false);
  const presence=activityStatus(meter?.last_used??lastUsed,now),quota=quotaStatus(meter);
  const remaining=Date.parse(expires)-now;
  const countdown=remaining>0?(remaining>=86400000?Math.ceil(remaining/86400000)+' days remaining':Math.ceil(remaining/3600000)+' hours remaining'):null;
  return <li className="connection-row">
    <div className="min-w-0">
      <div className="flex flex-wrap gap-2 items-center"><strong className="break-words">{name}</strong><ConnectionExpiry expiresAt={expires} now={now}/></div>
      <p>{scopes}</p><p className="text-sm text-gray-500">Expiry: {format(expires)}{countdown?' · '+countdown:''}</p>
      <p className="text-sm text-gray-500">{activity}</p>
      <p className="text-sm">Last active: {format(meter?.last_used??lastUsed)} · <span className="connection-tag" data-tone={presence.tone}>{presence.text}</span></p>
      {quota&&<div className="mt-2 text-sm"><p>Today (UTC): {meter.day_calls}/{meter.day_cap} · This minute: {meter.minute_calls}/{meter.minute_cap}</p>
        <p>{Math.max(0,meter.day_cap-meter.day_calls)} daily requests remaining {quota.level&&<span className="connection-tag" data-tone="warning">{quota.level}</span>}</p></div>}
    </div>
    <div className="flex flex-wrap gap-2">
      {onRename && <button type="button" className="olt-quiet" disabled={disabled} aria-label={'Rename '+name} onClick={()=>setRenaming(v=>!v)}>Rename</button>}
      <button type="button" className="olt-quiet text-red-800" disabled={disabled} aria-label={'Revoke '+name} onClick={onDisconnect}>Revoke</button>
    </div>
    {renaming && <form className="w-full grid gap-2" onSubmit={async e=>{e.preventDefault();if(await onRename(new FormData(e.currentTarget).get('label').trim()))setRenaming(false);}}>
      <label>Connection label<input className="block w-full p-3 mt-1" name="label" required maxLength={80} defaultValue={name}/></label>
      <div className="flex gap-2"><button className="primary" disabled={disabled}>Save label</button><button type="button" className="olt-quiet" onClick={()=>setRenaming(false)}>Cancel</button></div>
    </form>}
    {children && <div className="w-full">{children}</div>}
  </li>;
}
function PairForm({kind,rows,disabled,onCreate}) {
  const [open,setOpen]=useState(false);
  const [mode,setMode]=useState('external');
  const [app,setApp]=useState('directory');
  const [agent,setAgent]=useState('muse');
  const isWorker=kind==='worker', isEntry=kind==='entries', isMcp=kind==='mcp';
  const external=(isWorker||isEntry)&&mode==='external';
  const taken=isWorker&&rows.some(row=>row.app.id===app&&row.agent===agent);
  const title=isWorker?'Pair Ask / sync worker':isEntry?'Add another connection':isMcp?'Create read-only MCP token':'Create widget token';
  if (!open) return <button type="button" className="olt-quiet justify-self-start" disabled={disabled} onClick={()=>setOpen(true)}><Plus size={16} aria-hidden/>{isEntry&&!rows.length?'Add a connection':title}</button>;
  return <form className="border-t pt-4 grid gap-3" onSubmit={async e=>{
    e.preventDefault();const form=e.currentTarget;const data=new FormData(form);
    const success=await onCreate(kind,{label:String(data.get('label')||'').trim(),scopes:data.getAll('scope'),app,agent,actions:data.has('actions'),fingerprint:external?String(data.get('fingerprint')||'').trim():null});
    if(success){form.reset();setOpen(false);}
  }}>
    {isWorker?<><label>App<select className="block w-full p-3 mt-1" value={app} onChange={e=>setApp(e.target.value)}>{PAIRING_APPS.map(a=><option key={a.id} value={a.id}>{a.title+(a.id==='reminders'?' (legacy sync)':'')}</option>)}</select></label>
      <label>Agent<select className="block w-full p-3 mt-1" value={agent} onChange={e=>setAgent(e.target.value)}><option value="muse">Muse</option><option value="codex">Codex</option></select></label>
      {app==='reminders'?<p className="text-sm">Legacy sync replaces the old reminders list. For new reminders, use an add-only client instead.</p>:<label className="flex gap-2 items-center"><input type="checkbox" name="actions"/>Allow navigation suggestions for review</label>}
      {taken&&<p role="status">This app and agent are already paired. Revoke that credential before replacing it.</p>}</>:<>
      {(isEntry||isMcp)&&<label>Client label<input name="label" className="block w-full p-3 mt-1" required maxLength={80} placeholder="e.g. Muse or ChatGPT" autoComplete="off"/></label>}
      <ScopePicker choices={isEntry?entryChoices:isMcp?mcpChoices:widgetChoices} initial={isEntry?['reminders']:kind==='widget'?['workout']:[]} disabled={disabled}/>
    </>}
    {(isEntry||isWorker)&&<><label>Credential setup<select className="block w-full p-3 mt-1" value={mode} onChange={e=>setMode(e.target.value)}><option value="external">Use an existing fingerprint</option><option value="generate">Generate a new token here</option></select></label>
      {external&&<label>Client fingerprint<input name="fingerprint" className="block w-full p-3 mt-1" required maxLength={64} pattern="[a-f0-9]{64}" autoComplete="off" spellCheck={false} placeholder="64 hex characters, never the token"/></label>}
      <p className="text-sm">Pair only your own trusted client. Existing connections are not replaced. Keep tokens in the agent’s secure vault.</p></>}
    {kind==='widget'&&<p className="text-sm">Anyone viewing your phone may see selected data; the token expires after 90 days.</p>}
    <div className="flex gap-2 flex-wrap"><button className="primary" disabled={disabled||taken}>Connect</button><button type="button" className="olt-quiet" disabled={disabled} onClick={()=>setOpen(false)}>Cancel</button></div>
  </form>;
}
function WidgetPermissions({connection,disabled,onSave}) {
  const [scopes,setScopes]=useState(connection.scopes);
  return expiryStatus(connection.expires_at).text!=='Expired'&&<details>
    <summary className="font-bold cursor-pointer">Edit widget app permissions</summary>
    <div className="grid gap-3 mt-3">
      <ScopePicker key={connection.scopes.join(',')} choices={widgetChoices} initial={connection.scopes} disabled={disabled} onChange={setScopes}/>
      <button type="button" className="primary justify-self-start" disabled={disabled||!scopes.length||scopes.length===connection.scopes.length&&scopes.every(s=>connection.scopes.includes(s))}
        onClick={()=>onSave(scopes)}>Save widget permissions</button>
      <p className="text-sm text-gray-500">Changes keep the same token and expiry. Home Screen snapshots may remain after removing a scope.</p>
    </div>
  </details>;
}
export default function IntegrationOverview({ accountId }) {
  const [groups,setGroups]=useState(null),[access,setAccess]=useState('checking'),[revision,setRevision]=useState(0);
  const [meters,setMeters]=useState(null);
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState('');
  const [checkedAt,setCheckedAt]=useState(null),[now,setNow]=useState(Date.now),[online,setOnline]=useState(()=>navigator.onLine);
  const [secret,setSecret]=useState(null);
  const refresh=()=>setRevision(n=>n+1);
  useEffect(()=>{
    const update=()=>setOnline(navigator.onLine);
    const timer=setInterval(()=>setNow(Date.now()),60000);
    window.addEventListener('offline',update);window.addEventListener('online',update);
    return()=>{clearInterval(timer);window.removeEventListener('offline',update);window.removeEventListener('online',update);};
  },[]);
  useEffect(()=>{
    if(!secret)return;
    const forget=()=>setSecret(null), timer=setTimeout(forget,120000);
    window.addEventListener('pagehide',forget);
    return()=>{clearTimeout(timer);window.removeEventListener('pagehide',forget);};
  },[secret]);
  useEffect(()=>{
    if(!online){setGroups(null);setMeters(null);setLoading(false);return;}
    let active=true;const controller=new AbortController(),{signal}=controller;
    setLoading(true);setMeters(null);
    const rows=async query=>{const {data,error}=await query.abortSignal(signal);if(error)throw error;return data;};
    async function read(){
      // Worker pairings have their original signed-in account boundary, independent of Studio membership.
      const workers=Promise.all(PAIRING_APPS.flatMap(app=>agents.map(async agent=>{
        const data=await rows(supabase.rpc('agent_account',{op:'status',target:app.id,assistant:agent,args:{account:accountId}}));
        if(!data?.id)return null;
        const latest=await supabase.from('agent_requests').select('created_at').eq('app',app.id).eq('agent',agent)
          .order('created_at',{ascending:false}).limit(1).abortSignal(signal).maybeSingle();
        return {...data,app,agent,lastEvent:latest.error?undefined:latest.data?.created_at??null};
      }))).then(items=>items.filter(Boolean));
      const studio=rows(supabase.from('studio_access').select('user_id').maybeSingle()).then(data=>data?'granted':'denied',()=> 'error');
      const studioReads=studio.then(state=>state==='granted'?Promise.allSettled([
        rows(supabase.from('entry_connections').select(connectionFields.entries).order('expires_at')),
        rows(supabase.from('widget_connections').select(connectionFields.widget).maybeSingle()).then(data=>data?[data]:[]),
        rows(supabase.from('studio_mcp').select(connectionFields.mcp).maybeSingle()).then(data=>data?[data]:[])
      ]):[]);
      const [state,results,workerResult,meterResult]=await Promise.all([studio,studioReads,Promise.allSettled([workers]),rows(supabase.rpc('connection_meter_snapshot')).catch(()=>null)]);
      if(!active||signal.aborted)return;
      const unwrap=r=>r?.status==='fulfilled'?r.value:null;
      setAccess(state);setGroups({entries:unwrap(results[0]),widget:unwrap(results[1]),mcp:unwrap(results[2]),worker:unwrap(workerResult[0])});
      setMeters(Array.isArray(meterResult)?meterResult:null);setCheckedAt(Date.now());setLoading(false);
    }
    const timer=setTimeout(()=>{controller.abort();if(active){setGroups(null);setAccess('error');setLoading(false);}},12000);
    read().catch(()=>{if(active&&!signal.aborted){setGroups(null);setAccess('error');setLoading(false);}}).finally(()=>clearTimeout(timer));
    return()=>{active=false;clearTimeout(timer);controller.abort();};
  },[accountId,revision,online]);

  const initialScroll=useRef(false);
  useEffect(()=>{
    if(!groups||loading||initialScroll.current)return;
    initialScroll.current=true;
    const id=window.location.hash.slice(1);
    if(['entries','widget','mcp','worker'].includes(id))document.getElementById(id)?.scrollIntoView({block:'start'});
  },[groups,loading]);
  const disabled=busy||loading||!online||Boolean(secret);
  async function mutate(run,success){
    if(disabled)return false;
    setBusy(true);setMessage('');
    try{await run();setMessage(success);return true;}
    catch{setMessage('Couldn’t confirm the change. Check the refreshed list before trying again.');return false;}
    finally{setBusy(false);refresh();}
  }
  async function create(kind, values){
    if((kind==='entries'||kind==='mcp')&&!values.label||kind!=='worker'&&!values.scopes.length){setMessage('Enter a label if requested and choose at least one permission.');return false;}
    if(secret){setMessage('Finish copying the previous token before creating another.');return false;}
    return mutate(async()=>{
      const pair=values.fingerprint?{fingerprint:values.fingerprint}:await generateCredential(kind);
      if(kind==='worker'){
        const {data,error}=await supabase.rpc('agent_account',{op:'connect',target:values.app,assistant:values.agent,args:{account:accountId,fingerprint:pair.fingerprint,actions:values.app!=='reminders'&&values.actions}});
        if(error||data!==true)throw Error();
      }else{
        const table=kind==='entries'?'entry_connections':kind==='mcp'?'studio_mcp':'widget_connections';
        const payload={fingerprint:pair.fingerprint,scopes:values.scopes,...(kind!=='widget'?{label:values.label}:{})};
        const {error}=await supabase.from(table).insert(payload).select(connectionFields[kind]).single();
        if(error)throw Error();
      }
      if(pair.token)setSecret({kind,token:pair.token,label:values.label|| (kind==='worker'?values.agent:'Scriptable')});
    },'Connection created.');
  }
  async function disconnect(name,run,consequence){
    if(disabled||!confirm('Revoke '+name+'? '+consequence))return;
    setSecret(null);await mutate(run,name+' revoked.');
  }
  const confirmed=async query=>{const {data,error}=await query.maybeSingle();if(error||!data)throw Error();};
  const rename=(table,id,label)=>!label?false:mutate(()=>confirmed(supabase.from(table).update({label}).eq('id',id).select('id')),'Connection label saved.');
  async function copy(value){
    try{await navigator.clipboard.writeText(value);setMessage(value===readURL?'Server address copied.':'Private token copied. Clear the clipboard after setup.');}
    catch{setMessage('Clipboard unavailable. Use a supported secure browser.');}
  }
  const list=(kind,title,description,render,extra)=>{const items=groups?.[kind];return <section id={kind} className="panel p-5 grid gap-3 scroll-mt-4">
    <div><h2>{title}</h2><p className="text-sm text-gray-500 mt-1">{description}</p></div>
    {items==null?<p role="status">{loading?'Checking connections…':'Couldn’t check this connection type. Refresh to retry.'}</p>:<>
      {items.length?<ul className="divide-y">{items.map(render)}</ul>:<p>No connections.</p>}
      {(kind==='entries'||kind==='worker'||!items.length)&&<PairForm kind={kind} rows={items} disabled={disabled||!!secret} onCreate={create}/>}
      {extra}
    </>}
  </section>};
  const meter=(kind,id)=>meters?.find(row=>row.kind===kind&&row.id===id);
  const names=scopes=>scopes.map(s=>scopeLabels[s]||s).join(', ');
  const count=groups?Object.values(groups).reduce((n,items)=>n+(items?.length||0),0):0;
  const incomplete=!groups||access==='error'||groups.worker===null||access==='granted'&&Object.values(groups).some(v=>v===null);
  return <section className="grid gap-4 mb-6" aria-label="Connection management">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <div className="flex gap-2 items-center"><ShieldCheck size={22} aria-hidden/><strong>{groups?count+(incomplete?' confirmed connections':' connections'):'Connection inventory'}</strong></div>
      <button className="olt-quiet" onClick={refresh} disabled={disabled}><RefreshCw size={16} aria-hidden/>Refresh</button>
    </div>
    <p role="status" className="text-sm">{!online?'Offline — connection status unavailable.':loading?'Checking connection status…':incomplete?'Some checks failed. Refresh to retry.':'Metadata checked '+format(checkedAt)}. A valid pairing is not a live worker heartbeat.</p>
    {!loading&&online&&groups&&meters===null&&<p role="status" className="panel p-3 text-sm">Quota and worker activity reporting unavailable. Apply the platform rate-limit migration or refresh to retry. Existing connection management still works.</p>}
    {message&&<p role="status" className="panel p-3">{message}</p>}
    {secret&&<section className="panel p-4 grid gap-3" role="status"><h2>Copy your new private token</h2><p>{secret.label} · Copy it to the trusted client’s secure credential field. This page forgets it after two minutes or when you leave. Never paste it in a chat, URL or project file.</p><p className="text-sm">{secret.kind==='widget'?'Run the Our Life Today script in Scriptable and paste it in the secure prompt.':secret.kind==='mcp'?'Use the Streamable HTTP server address below and the secure bearer token field.':'Paste it only into the worker’s secure vault.'}</p><button className="primary" onClick={()=>copy(secret.token)}>Copy private token</button><button className="olt-quiet" onClick={()=>setSecret(null)}>Done copying</button></section>}
    {online&&<>
      {access==='granted'&&<>
        {list('entries','Add-only AI clients','Reminders, goals and rental entries · 30 days · no read, edit or delete access.',connection=><Row key={connection.id} name={connection.label} expires={connection.expires_at} scopes={'May add: '+names(connection.scopes)} meter={meter('entries',connection.id)} now={now} disabled={disabled} onRename={label=>rename('entry_connections',connection.id,label)} onDisconnect={()=>disconnect(connection.label,()=>confirmed(supabase.from('entry_connections').delete().eq('id',connection.id).select('id')),'Existing items will remain.')}/>)}
        {list('mcp','Read-only MCP','One client per account · seven days · only explicitly selected app data.',connection=><Row key={connection.id} name={connection.label} expires={connection.expires_at} scopes={'May read: '+names(connection.scopes)} meter={meter('mcp',connection.id)} lastUsed={connection.last_used} now={now} disabled={disabled} onRename={label=>rename('studio_mcp',connection.id,label)} onDisconnect={()=>disconnect(connection.label,()=>confirmed(supabase.from('studio_mcp').delete().eq('id',connection.id).select('id')),'Future reads stop; copies already delivered may remain.')}/>,<><p className="text-sm">Streamable HTTP · bearer token</p><code className="break-all">{readURL}</code><button className="olt-quiet justify-self-start" onClick={()=>copy(readURL)}>Copy server address</button></>)}
        {list('widget','iPhone / Scriptable widgets','One device credential per account · 90 days · read-only summaries.',connection=><Row key={connection.owner_id+connection.expires_at} name="Scriptable widgets" expires={connection.expires_at} scopes={'May read: '+names(connection.scopes)} meter={meter('widget',connection.owner_id)} lastUsed={connection.last_used} now={now} disabled={disabled} onDisconnect={()=>disconnect('Scriptable widgets',()=>confirmed(supabase.from('widget_connections').delete().eq('owner_id',connection.owner_id).eq('expires_at',connection.expires_at).select('owner_id')),'Future widget reads stop; previous Home Screen snapshots may remain.')}>
          <WidgetPermissions key={connection.scopes.join(',')} connection={connection} disabled={disabled} onSave={scopes=>{if(confirm('Update the apps the existing widget token may read?'))mutate(()=>confirmed(supabase.from('widget_connections').update({scopes}).eq('owner_id',connection.owner_id).eq('expires_at',connection.expires_at).select('owner_id')),'Widget permissions saved. Existing token unchanged.');}}/>
        </Row>,<a className="olt-quiet justify-self-start" href="/studio/widgets">Widget installation &amp; layout</a>)}
      </>}
      {access==='denied'&&<p className="text-sm panel p-4">Add-only clients, read-only MCP and widgets require Studio access. Your Ask workers are listed below.</p>}
      {access==='error'&&<p role="alert">Couldn’t verify Studio access. Refresh to check those connections.</p>}
      {list('worker','Ask & sync workers','One connection per app and agent · 30 days. Replies and sync use separate credentials from add-only clients.',connection=><Row key={connection.id} name={workerConnectionName(connection)} expires={connection.expires} scopes={workerPermissions(connection)} activity={'Last inbox event: '+(connection.lastEvent===undefined?'Unavailable':format(connection.lastEvent))} meter={meter('worker',connection.id)} lastUsed={connection.lastUsed} now={now} disabled={disabled} onDisconnect={()=>disconnect(workerConnectionName(connection),async()=>{
        const {data,error}=await supabase.rpc('agent_account',{op:'disconnect',target:connection.app.id,assistant:connection.agent,args:{account:accountId,connection:connection.id}});if(error||data!==true)throw Error();
      },'The pairing’s inbox requests will also be removed.')}/>)}
    </>}
  </section>;
}
