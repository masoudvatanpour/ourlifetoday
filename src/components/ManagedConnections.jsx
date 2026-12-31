import { usePanelRefresh } from '../lib/usePanelRefresh';
import {useState,useEffect} from 'react';
import {Bot, Smartphone, Database, PencilLine} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {generateCredential} from '../lib/connectionManagement';
import {scopeLabels} from '../lib/connectionStatus';
import './ManagedConnections.css';

const types={
  mcp:['Read-only MCP',Database,['shopping','reminders','rentals','workouts','goals','history']],
  entries:['Add-only clients',PencilLine,['reminders','goals','rentals']],
  widget:['iPhone widgets',Smartphone,['counters','workout','reminders','library','yearly_goals']],
  worker:['Ask agents',Bot,['muse','codex']],
};
const labels={...scopeLabels,muse:'Muse',codex:'Codex',directory:'All apps'};
const server=import.meta.env.VITE_SUPABASE_URL+'/functions/v1/olt-mcp';

export default function ManagedConnections({member,manager=false}) {
  const [rows,setRows]=useState(null);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const [secret,setSecret]=useState(null);
  const [message,setMessage]=useState('');
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    setRows(null);
    setError('');
    supabase.rpc('managed_connections',{operation:'list',member,options:{}}).abortSignal(signal)
      .then(({data,error})=>{
        if(signal.aborted)return;
        if(error || !Array.isArray(data))throw Error();
        setRows(data);
        setNow(Date.now());
      }).catch(()=>{if(!signal.aborted)setError('Couldn’t load connections.');});
    return ()=>controller.abort();
  },[member,revision]);
  useEffect(()=>{
    if(!secret)return;
    const clear=()=>setSecret(null);
    const timer=setTimeout(clear,120000);
    window.addEventListener('pagehide',clear);
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',clear);};
  },[secret]);
  useEffect(()=>{
    const next=Math.min(...(rows||[]).map(r=>Date.parse(r.expires)).filter(t=>t>now));
    if(!Number.isFinite(next))return;
    const timer=setTimeout(()=>setNow(Date.now()),Math.min(86400000,Math.max(1,next-Date.now())));
    return ()=>clearTimeout(timer);
  },[rows,now]);

  async function change(operation,item) {
    if(busy||secret)return;
    if(operation==='revoke'&&!confirm('Remove '+item.label+'?'+(item.kind==='worker'&&!item.pending?' This also deletes the paired inbox.':'')))return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const credential=operation==='activate'?await generateCredential(item.kind):null;
      const options=credential?{id:item.id,fingerprint:credential.fingerprint}:item;
      const {data,error}=await supabase.rpc('managed_connections',{operation,member,options});
      if(error || !Array.isArray(data))throw Error();
      setRows(data);
      setNow(Date.now());
      if(credential)setSecret(credential.token);
      else setMessage(operation==='assign'?'Assigned.':'Removed.');
      return true;
    } catch {
      setError('Couldn’t confirm the change. Refresh to check.');
      return false;
    } finally {setBusy(false);}
  }
  async function copy(value) {
    try {await navigator.clipboard.writeText(value);setMessage('Copied.');}
    catch {setMessage('Clipboard unavailable.');}
  }
  const locked=busy||!!secret;
  usePanelRefresh(() => { if (!manager && !locked) setRevision(n=>n+1); });
  const visible=rows?.filter(row=>manager || Date.parse(row.expires)>now);
  return <section className="managed" aria-label="Assigned connections">
    {error?<p role="alert">{error} <button className="olt-quiet" onClick={()=>setRevision(n=>n+1)}>Try again</button></p>
      :!rows?<p role="status">Checking connections…</p>:null}
    {message&&<p role="status">{message}</p>}
    {secret&&<div className="panel connection-token">
      <strong>Save your private token now</strong>
      <p>Available once for two minutes. Paste it only in your trusted client.</p>
      <div className="team-actions"><button className="primary" onClick={()=>copy(secret)}>Copy private token</button>
        <button className="olt-quiet" onClick={()=>setSecret(null)}>Done</button></div>
    </div>}
    {!manager&&!error&&visible?.length===0&&<div className="panel p-5"><h2>No connections assigned yet</h2></div>}
    {rows&&<div className="managed-grid">
      {Object.entries(types).map(([kind,[title,Icon,choices]])=>{
        const items=visible.filter(r=>r.kind===kind);
        if(!manager&&!items.length)return null;
        const available=kind==='worker'?choices.filter(agent=>!items.some(r=>r.pending?r.scopes.includes(agent):r.label.toLowerCase()===agent&&r.scopes.includes('directory'))):choices;
        return <section key={kind} id={manager?undefined:kind} className="panel managed-tile">
          <div className="team-actions"><span className="connection-group-icon"><Icon size={22} aria-hidden/></span><h2>{title}</h2></div>
          {items.map(item=><div className="managed-item" key={item.id}>
            {kind!=='widget'&&<strong>{item.label}</strong>}
            <p>{item.scopes.map(s=>labels[s]||s).join(' · ')}</p>
            <small>{Date.parse(item.expires)<=now?'Expired':(item.pending?'Set up by ':'Expires ')+new Date(item.expires).toLocaleDateString()}</small>
            {manager?<button className="olt-quiet" disabled={locked} onClick={()=>change('revoke',item)}>{item.pending?'Cancel assignment':'Revoke'}</button>
              :item.pending?<button className="primary" disabled={locked} onClick={()=>change('activate',item)}>Set up</button>
              :kind==='widget'?<a className="olt-quiet" href="/studio/widgets">Widget setup</a>
              :kind==='mcp'?<button className="olt-quiet" onClick={()=>copy(server)}>Copy server address</button>
              :kind==='worker'&&item.scopes.includes('directory')?<a className="olt-quiet" href="/apps/">Open All apps</a>:null}
          </div>)}
          {manager&&available.length>0&&(!items.length||kind==='entries'||kind==='worker')&&
            <Assignment key={items.length} kind={kind} title={title} choices={available} disabled={locked} assign={opts=>change('assign',opts)}/>}
        </section>;
      })}
    </div>}
  </section>;
}

function Assignment({kind,title,choices,disabled,assign}) {
  const [open,setOpen]=useState(false);
  const [error,setError]=useState('');
  if(!open)return <button className="olt-quiet" disabled={disabled} onClick={()=>setOpen(true)}>Assign</button>;
  async function submit(event) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const scopes=data.getAll('scope');
    if(!scopes.length){setError('Select at least one permission.');return;}
    const label=kind==='worker'?labels[scopes[0]]:kind==='widget'?title:data.get('label').trim();
    if(!label){setError('Enter a name.');return;}
    if(await assign({kind,label,scopes}))setOpen(false);
  }
  return <form onSubmit={submit}><fieldset disabled={disabled}>
    {['mcp','entries'].includes(kind)&&<label>Name<input name="label" maxLength={80} required/></label>}
    {choices.map(choice=><label key={choice} className="team-actions min-h-12">
      <input type={kind==='worker'?'radio':'checkbox'} name="scope" value={choice}/>{labels[choice]}</label>)}
    {error&&<p role="alert">{error}</p>}
    <div className="team-actions"><button className="primary" type="submit">Assign</button>
      <button type="button" className="olt-quiet" onClick={()=>setOpen(false)}>Cancel</button></div>
  </fieldset></form>;
}
