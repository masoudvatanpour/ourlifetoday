import { usePanelRefresh } from '../lib/usePanelRefresh';
import InfoPopup from './InfoPopup';
import { useEffect, useRef, useState } from 'react';
import { Plus, ShieldCheck, ChevronDown, Bot, Smartphone, PencilLine, Database, AlertTriangle, KeyRound, Copy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { PAIRING_APPS } from '../lib/pairingToken';
import { connectionFields, expiryStatus, scopeLabels, activityStatus, quotaStatus, connectionDate, expiryCountdown, needsConnectionReview } from '../lib/connectionStatus';
import { generateCredential, workerConnectionName, workerPermissions } from '../lib/connectionManagement';

const agents = ['muse','codex'];
const format = connectionDate;
const readURL = import.meta.env.VITE_SUPABASE_URL + '/functions/v1/olt-mcp';
const entryChoices = {reminders:'Add reminders',goals:'Add daily goals',rentals:'Add rental reminders and expenses'};
export const mcpChoices = {shopping:'Item names and purchase status',reminders:'Active reminders and due dates',rentals:'Open maintenance and reminders',workouts:'Personal workout plans, not gym feed',goals:'Profile names, active goals and completion counts',history:'Saved questions and answers, including personal details'};
const widgetChoices = {counters:'Today’s counter labels, person nicknames and values',workout:'Today’s workout summary',reminders:'Due, overdue and open counts only',library:'Books and holds needing attention, counts only',yearly_goals:'Top yearly goals with progress and pace'};

export function ConnectionExpiry({ expiresAt, now }) {
  const state = expiryStatus(expiresAt,now);
  return <span className="connection-tag" data-tone={state.tone}>{state.text}</span>;
}
export function ScopePicker({choices,initial=[],disabled,onChange,legend='Permissions'}) {
  const [scopes,setScopes]=useState(initial);
  return <fieldset disabled={disabled} className="grid gap-2">
    <legend className="font-bold mb-2">{legend}</legend>
    {Object.entries(choices).map(([key,detail])=><label key={key} className="flex items-start gap-3 py-1">
      <input type="checkbox" name="scope" value={key} checked={scopes.includes(key)}
        onChange={e=>{const next=e.target.checked?[...scopes,key]:scopes.filter(s=>s!==key);setScopes(next);onChange?.(next);}}/>
      <span><strong>{scopeLabels[key]||key}</strong><span className="block text-sm text-gray-500">{detail}</span></span>
    </label>)}
  </fieldset>;
}
export function ConnectionRow({name, expires, scopes, permission, activity, meter, lastUsed, now, disabled, onDisconnect, onRename, children}) {
  const [renaming,setRenaming]=useState(false);
  const lastActive=meter?.last_used??lastUsed;
  const presence=activityStatus(lastActive,now),quota=quotaStatus(meter);
  const countdown=expiryCountdown(expires,now);
  const dayRemaining=quota?Math.max(0,meter.day_cap-meter.day_calls):null;
  return <li className="connection-row">
    <div className="connection-card-heading">
      <h3>{name}</h3><ConnectionExpiry expiresAt={expires} now={now}/>
    </div>
    <div className="connection-permissions">
      <span className="connection-label">{permission}</span>
      <ul className="connection-scopes" aria-label={permission}>{scopes.map(scope=><li key={scope}>{scope}</li>)}</ul>
    </div>
    <dl className="connection-facts">
      <div><dt>Expires</dt><dd title={format(expires,true)}>{format(expires)}{countdown&&<small>{countdown}</small>}</dd></div>
      <div><dt>Last request</dt><dd title={format(lastActive,true)}>{format(lastActive)}</dd></div>
    </dl>
    {presence.tone==='warning'&&<p className="connection-warning"><AlertTriangle size={16} aria-hidden/>{presence.text}</p>}
    <div className="connection-usage">
      <div className="connection-usage-heading"><span className="connection-label">Requests today <span className="connection-utc">(UTC)</span></span>{quota&&<strong>{meter.day_calls.toLocaleString()} / {meter.day_cap.toLocaleString()}</strong>}</div>
      {quota?<><progress className="connection-progress" data-tone={quota.warning?'warning':'ok'} value={Math.min(meter.day_calls,meter.day_cap)} max={meter.day_cap} aria-label={'Daily requests for '+name}/>
        <div className="connection-usage-foot"><span>{dayRemaining.toLocaleString()} left today</span>{quota.warning&&<span className="connection-tag" data-tone="warning">{quota.level}</span>}</div>
      </>:<p className="connection-muted">Usage unavailable</p>}
    </div>
    <details className="connection-manage">
      <summary aria-label={'Manage '+name}>Manage connection <ChevronDown size={18} aria-hidden/></summary>
      <div className="connection-manage-body">
        <dl className="connection-detail-list">
          <div><dt>Expiry (local time)</dt><dd>{format(expires,true)}</dd></div>
          <div><dt>Requests this minute (UTC)</dt><dd>{quota?meter.minute_calls+' / '+meter.minute_cap:'Unavailable'}</dd></div>
          {activity&&<div><dt>Last inbox event</dt><dd>{activity}</dd></div>}
        </dl>
        {onRename && (renaming?<form className="grid gap-2" onSubmit={async e=>{e.preventDefault();if(await onRename(new FormData(e.currentTarget).get('label').trim()))setRenaming(false);}}>
          <label>Connection label<input className="block w-full p-3 mt-1" name="label" required maxLength={80} defaultValue={name}/></label>
          <div className="flex flex-wrap gap-2"><button className="primary" disabled={disabled}>Save label</button><button type="button" className="olt-quiet" onClick={()=>setRenaming(false)}>Cancel</button></div>
        </form>:<button type="button" className="olt-quiet justify-self-start" disabled={disabled} aria-label={'Rename '+name} onClick={()=>setRenaming(true)}>Rename connection</button>)}
        {children}
        <div className="connection-danger">
          <button type="button" className="olt-quiet text-red-800" disabled={disabled} aria-label={'Revoke '+name} onClick={onDisconnect}>Revoke access</button>
        </div>
      </div>
    </details>
  </li>;
}
function PairForm({owner,kind,rows,disabled,onCreate}) {
  const [open,setOpen]=useState(false);
  const [mode,setMode]=useState('external');
  const [app,setApp]=useState('directory');
  const [agent,setAgent]=useState('muse');
  const isWorker=kind==='worker', isEntry=kind==='entries', isMcp=kind==='mcp';
  const external=(isWorker||isEntry)&&mode==='external';
  const taken=isWorker&&rows.some(row=>row.app.id===app&&row.agent===agent);
  const title=isWorker?'Pair worker':isEntry?'Add connection':isMcp?'Connect MCP':'Connect widget';
  if (!open) return <button type="button" className="olt-quiet connection-add" disabled={disabled} onClick={()=>setOpen(true)}><Plus size={18} aria-hidden/>{title}</button>;
  return <form className="connection-pair-form grid gap-3" onSubmit={async e=>{
    e.preventDefault();const form=e.currentTarget;const data=new FormData(form);
    const success=await onCreate(kind,{label:String(data.get('label')||'').trim(),scopes:data.getAll('scope'),app,agent,actions:data.has('actions'),fingerprint:external?String(data.get('fingerprint')||'').trim():null});
    if(success){form.reset();setOpen(false);}
  }}>
    {isWorker?<><label>App<select className="block w-full p-3 mt-1" value={app} onChange={e=>setApp(e.target.value)}>{PAIRING_APPS.filter(a=>owner || a.id!=='workout').map(a=><option key={a.id} value={a.id}>{a.title+(a.id==='reminders'?' (legacy sync)':'')}</option>)}</select></label>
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
  return expiryStatus(connection.expires_at).text!=='Expired'&&<details className="connection-settings">
    <summary>Edit widget permissions</summary>
    <div className="grid gap-3 mt-3">
      <ScopePicker key={connection.scopes.join(',')} choices={widgetChoices} initial={connection.scopes} disabled={disabled} onChange={setScopes}/>
      <button type="button" className="primary justify-self-start" disabled={disabled||!scopes.length||scopes.length===connection.scopes.length&&scopes.every(s=>connection.scopes.includes(s))}
        onClick={()=>onSave(scopes)}>Save widget permissions</button>
      <p className="text-sm text-gray-500">Changes keep the same token and expiry. Home Screen snapshots may remain after removing a scope.</p>
    </div>
  </details>;
}
export default function IntegrationOverview({ accountId, owner }) {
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
      // Connection Center, including Ask worker pairings, is limited to Studio members.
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
  usePanelRefresh(() => { if (!disabled) refresh(); });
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
  const list=(kind,title,description,Icon,render,extra)=>{const items=groups?.[kind];return <section id={kind} className="connection-group" aria-labelledby={kind+'-heading'}>
    <header className="connection-group-heading"><div className="connection-group-icon"><Icon size={22} aria-hidden/></div><div><h2 id={kind+'-heading'}>{title}<InfoPopup title={'About '+title}>{description}</InfoPopup></h2></div><span className="connection-group-count" aria-label={items==null?'Count unavailable':items.length+' connections'}>{items?.length??'—'}</span></header>
    {items==null?<div className="panel connection-empty" role="status">{loading?'Checking connections…':'Couldn’t check these connections. Refresh to retry.'}</div>:<>
      {items.length?<ul className="connection-cards">{items.map(render)}</ul>:<div className="panel connection-empty"><strong>No connections yet</strong></div>}
      <div className="connection-group-actions">
        {(kind==='entries'||kind==='worker'||!items.length)&&<PairForm owner={owner} kind={kind} rows={items} disabled={disabled||!!secret} onCreate={create}/>}
        {extra}
      </div>
    </>}
  </section>};
  const meter=(kind,id)=>meters?.find(row=>row.kind===kind&&row.id===id);
  const names=scopes=>scopes.map(s=>scopeLabels[s]||s);
  const count=groups?Object.values(groups).reduce((n,items)=>n+(items?.length||0),0):0;
  const incomplete=!groups||access==='error'||groups.worker===null||access==='granted'&&Object.values(groups).some(v=>v===null);
  const connections=Object.entries(groups??{}).flatMap(([kind,items])=>(items??[]).map(connection=>({connection,meter:meter(kind,kind==='widget'?connection.owner_id:connection.id)})));
  const review=connections.filter(({connection,meter})=>needsConnectionReview(connection.expires_at??connection.expires,connection.last_used??connection.lastUsed,meter,now)).length;
  const partial=incomplete||meters===null||connections.some(row=>!quotaStatus(row.meter));
  const copyServer=<button type="button" className="olt-quiet justify-self-start" onClick={()=>copy(readURL)}><Copy size={16} aria-hidden/>Copy MCP server address</button>;
  return <section className="connection-overview" aria-label="Connection management" aria-busy={loading}>
    <div className="panel connection-summary">
      <div className="connection-summary-top">
        <div className="connection-summary-stat"><ShieldCheck size={25} aria-hidden/><div><strong>{groups?count:'—'}</strong><span>{incomplete?'Confirmed connections':'Connections'}</span></div></div>
        <div className="connection-summary-stat" data-tone={review?'warning':'neutral'}><AlertTriangle size={22} aria-hidden/><div><strong>{groups&&!loading?review:'—'}</strong><span>{partial?'Known issues':'Need review'}</span></div></div>
        {!loading && (incomplete || meters===null) && <button type="button" className="olt-quiet" onClick={refresh} disabled={disabled}>Try again</button>}
      </div>
      <div className="connection-summary-status" role="status">
        <span>{!online?'Offline — connection status unavailable.':loading?(checkedAt&&groups?'Refreshing · previous metadata from '+format(checkedAt):'Checking connection status…'):incomplete?'Some checks failed. Refresh to retry.':'Updated '+format(checkedAt)}</span>
      </div>
    </div>
    {!loading&&online&&groups&&meters===null&&<p role="status" className="panel connection-notice">Quota and worker activity reporting unavailable. Refresh to retry; connection management still works.</p>}
    {message&&<p role="status" className="panel connection-notice">{message}</p>}
    {secret&&<section className="panel connection-token" aria-labelledby="new-token-heading"><div className="flex items-center gap-2"><KeyRound size={24} aria-hidden/><h2 id="new-token-heading">New private token</h2></div><strong>{secret.label}</strong><p>Copy into your trusted client’s secure credential field. Available for two minutes; never share it in chat, URLs or project files.</p><p>{secret.kind==='widget'?'Use the secure prompt in Scriptable.':secret.kind==='mcp'?'Use Streamable HTTP and a secure bearer token field.':'Use the worker’s secure vault.'}</p><div className="flex flex-wrap gap-2"><button className="primary" onClick={()=>copy(secret.token)}><Copy size={16} aria-hidden/>Copy private token</button>{secret.kind==='mcp'&&copyServer}<button className="olt-quiet" onClick={()=>setSecret(null)}>Done copying</button></div></section>}
    {online&&loading&&!groups&&<div className="connection-grid" aria-hidden="true">{[0,1,2,3].map(n=><div key={n} className="panel route-skeleton"><i/><i/><i/></div>)}</div>}
    {online&&(!loading||groups)&&<div className="connection-grid">
      {access==='granted'&&<>
        {list('entries','Add-only clients','Write new entries · 30-day pairing',PencilLine,connection=><ConnectionRow key={connection.id} name={connection.label} expires={connection.expires_at} permission="May add only" scopes={names(connection.scopes)} meter={meter('entries',connection.id)} now={now} disabled={disabled} onRename={label=>rename('entry_connections',connection.id,label)} onDisconnect={()=>disconnect(connection.label,()=>confirmed(supabase.from('entry_connections').delete().eq('id',connection.id).select('id')),'Existing items will remain.')}/>)}
        {list('mcp','Read-only MCP','Manual token · 7-day pairing',Database,connection=><ConnectionRow key={connection.id} name={connection.label} expires={connection.expires_at} permission="May read only" scopes={names(connection.scopes)} meter={meter('mcp',connection.id)} lastUsed={connection.last_used} now={now} disabled={disabled} onRename={label=>rename('studio_mcp',connection.id,label)} onDisconnect={()=>disconnect(connection.label,()=>confirmed(supabase.from('studio_mcp').delete().eq('id',connection.id).select('id')),'Future reads stop; copies already delivered may remain.')}><div className="grid gap-2"><p className="connection-muted">Streamable HTTP · bearer token</p>{copyServer}</div></ConnectionRow>,groups?.mcp?.length===0?copyServer:null)}
        {list('widget','iPhone widgets','Read phone summaries · 90-day pairing',Smartphone,connection=><ConnectionRow key={connection.owner_id+connection.expires_at} name="Scriptable widgets" expires={connection.expires_at} permission="May read summaries" scopes={names(connection.scopes)} meter={meter('widget',connection.owner_id)} lastUsed={connection.last_used} now={now} disabled={disabled} onDisconnect={()=>disconnect('Scriptable widgets',()=>confirmed(supabase.from('widget_connections').delete().eq('owner_id',connection.owner_id).eq('expires_at',connection.expires_at).select('owner_id')),'Future widget reads stop; previous Home Screen snapshots may remain.')}>
          <WidgetPermissions key={connection.scopes.join(',')} connection={connection} disabled={disabled} onSave={scopes=>{if(confirm('Update the apps the existing widget token may read?'))mutate(()=>confirmed(supabase.from('widget_connections').update({scopes}).eq('owner_id',connection.owner_id).eq('expires_at',connection.expires_at).select('owner_id')),'Widget permissions saved. Existing token unchanged.');}}/>
        </ConnectionRow>,<a className="olt-quiet connection-add" href="/studio/widgets">Widget setup &amp; layout</a>)}
      </>}
      {access==='denied'&&<p className="panel connection-notice connection-full-width">Studio access is required for add-only clients, MCP and widgets. Your Ask workers are listed below.</p>}
      {access==='error'&&<p role="alert" className="panel connection-notice connection-full-width">Couldn’t verify Studio access. Refresh to retry.</p>}
      {list('worker','Ask & sync workers','Answer questions and sync · 30-day pairing',Bot,connection=><ConnectionRow key={connection.id} name={workerConnectionName(connection)} expires={connection.expires} permission="Allowed operations" scopes={workerPermissions(connection).split(' · ')} activity={connection.lastEvent===undefined?'Unavailable':format(connection.lastEvent)} meter={meter('worker',connection.id)} lastUsed={connection.lastUsed} now={now} disabled={disabled} onDisconnect={()=>disconnect(workerConnectionName(connection),async()=>{
        const {data,error}=await supabase.rpc('agent_account',{op:'disconnect',target:connection.app.id,assistant:connection.agent,args:{account:accountId,connection:connection.id}});if(error||data!==true)throw Error();
      },'The pairing’s inbox requests will also be removed.')}/>)}
    </div>}
  </section>;
}
