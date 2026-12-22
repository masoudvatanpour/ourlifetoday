import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { PAIRING_APPS } from '../lib/pairingToken';
import { connectionFields, expiryStatus, scopeLabels } from '../lib/connectionStatus';

const agents = ['muse','codex'];
const format = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString() : 'Not recorded';

export function ConnectionExpiry({ expiresAt, now }) {
  const state = expiryStatus(expiresAt,now);
  return <span className="connection-tag" data-tone={state.tone}>{state.text}</span>;
}

function Row({ name, expires, scopes, activity, now, disabled, onDisconnect }) {
  return <li className="connection-row">
    <div className="min-w-0">
      <div className="flex flex-wrap gap-2 items-center"><strong className="break-all">{name}</strong><ConnectionExpiry expiresAt={expires} now={now}/></div>
      <p>{scopes}</p>
      <p className="text-sm text-gray-500">Expiry: {format(expires)}</p>
      <p className="text-sm text-gray-500">{activity}</p>
    </div>
    <button className="olt-quiet" disabled={disabled} aria-label={'Disconnect '+name} onClick={onDisconnect}>Disconnect</button>
  </li>;
}

export default function IntegrationOverview({ accountId }) {
  const [groups,setGroups] = useState(null);
  const [revision,setRevision] = useState(0);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [checkedAt,setCheckedAt] = useState(null);
  const [now,setNow] = useState(Date.now);
  const [online,setOnline] = useState(()=>navigator.onLine);
  const refresh = () => setRevision(n=>n+1);
  useEffect(()=>{
    const update = () => setOnline(navigator.onLine);
    const timer = setInterval(()=>setNow(Date.now()),60000);
    window.addEventListener('offline',update);
    window.addEventListener('online',update);
    return ()=>{clearInterval(timer);window.removeEventListener('offline',update);window.removeEventListener('online',update);};
  },[]);
  useEffect(()=>{
    if (!online) return;
    let active = true;
    const controller = new AbortController();
    const { signal } = controller;
    setGroups(null);
    async function read() {
      // Check Studio access on every refresh. Never request connection secrets.
      const access = await supabase.from('studio_access').select('user_id').abortSignal(signal).maybeSingle();
      if (access.error || !access.data) throw new Error('Access unavailable');
      const readings = [
        supabase.from('entry_connections').select(connectionFields.entries).order('expires_at').abortSignal(signal).then(({data,error})=>{
          if(error) throw error;return data;
        }),
        supabase.from('widget_connections').select(connectionFields.widget).abortSignal(signal).maybeSingle().then(({data,error})=>{
          if(error) throw error;return data ? [data] : [];
        }),
        Promise.all(PAIRING_APPS.flatMap(app=>agents.map(async agent=>{
          const {data,error}=await supabase.rpc('agent_account',{
            op:'status',target:app.id,assistant:agent,args:{account:accountId},
          }).abortSignal(signal);
          if(error) throw error;
          if(!data?.id) return null;
          const latest=await supabase.from('agent_requests').select('created_at').eq('app',app.id).eq('agent',agent)
            .order('created_at',{ascending:false}).limit(1).abortSignal(signal).maybeSingle();
          return {...data,app,agent,lastEvent:latest.error ? undefined : latest.data?.created_at ?? null};
        }))).then(items=>items.filter(Boolean)),
      ];
      const outcomes=await Promise.allSettled(readings);
      if(active && !signal.aborted) {
        setGroups(outcomes.map(outcome=>outcome.status==='fulfilled' ? outcome.value : null));
        setCheckedAt(Date.now());
      }
    }
    const timer=setTimeout(()=>{
      controller.abort();
      if(active)setGroups([null,null,null]);
    },12000);
    read().catch(()=>{if(active&&!signal.aborted)setGroups([null,null,null]);}).finally(()=>clearTimeout(timer));
    return()=>{active=false;clearTimeout(timer);controller.abort();};
  },[accountId,revision,online]);

  async function disconnect(name, run, consequence) {
    if (busy || !online || !confirm('Disconnect '+name+'? '+consequence)) return;
    setBusy(true);setMessage('');
    try { await run();setMessage(name+' disconnected.'); }
    catch { setMessage('Couldn’t confirm disconnection. Check the refreshed connection list before retrying.'); }
    finally { setBusy(false);refresh(); }
  }
  const list = (title,rows,empty,render,link,label) => <section className="panel p-5 grid gap-3">
    <h3 className="font-bold">{title}</h3>
    {rows === null ? <p role="alert">Couldn’t check this connection type.</p> :
      rows.length ? <ul className="divide-y">{rows.map(render)}</ul> : <p>{empty}</p>}
    <a href={link} className="olt-quiet justify-self-start">{label}</a>
  </section>;
  return <section className="grid gap-4 mb-6" aria-label="Integration status">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <div><h2>Connections &amp; sync</h2><p className="text-sm text-gray-500">A valid pairing is not a live worker heartbeat.</p></div>
      <button className="olt-quiet" onClick={refresh} disabled={!online||busy||groups===null}><RefreshCw size={16} aria-hidden/>Refresh connections</button>
    </div>
    <p role="status" className="text-sm">{!online ? 'Offline — connection status unavailable.' :
      groups===null ? 'Checking connection status…' :
      groups.some(group=>group===null) ? 'Some checks failed. Refresh to retry.' :
      'Connection metadata checked '+format(checkedAt)}</p>
    {online && groups && <>
      {list('Add-only AI clients',groups[0],'No add-only clients connected.',connection=><Row key={connection.id}
        name={connection.label} expires={connection.expires_at} scopes={'May add: '+connection.scopes.map(s=>scopeLabels[s]||s).join(', ')}
        activity="Last activity: not recorded by this connection type." now={now} disabled={busy}
        onDisconnect={()=>disconnect(connection.label,async()=>{
          const {data,error}=await supabase.from('entry_connections').delete().eq('id',connection.id).select('id').maybeSingle();
          if(error||!data)throw new Error('Unconfirmed revocation');
        },'Existing items will remain.')}/>, '/parent/reminders','Manage add-only clients')}
      {list('iPhone widgets',groups[1],'No widget connection.',connection=><Row key={connection.owner_id}
        name="Scriptable widgets" expires={connection.expires_at} scopes={'May read: '+connection.scopes.map(s=>scopeLabels[s]||s).join(', ')}
        activity={'Last request: '+format(connection.last_used)} now={now} disabled={busy}
        onDisconnect={()=>disconnect('iPhone widgets',async()=>{
          const {data,error}=await supabase.from('widget_connections').delete().eq('owner_id',connection.owner_id)
            .eq('expires_at',connection.expires_at).select('owner_id').maybeSingle();
          if(error||!data)throw new Error('Unconfirmed revocation');
        },'Future widget reads will stop. Existing Home Screen snapshots may remain.')}/>, '/studio/widgets','Manage widget setup')}
      {list('Ask & sync workers',groups[2],'No Ask or sync worker pairings.',connection=>{
        const name=(connection.agent==='muse'?'Muse':'Codex')+' · '+connection.app.title;
        return <Row key={connection.id} name={name} expires={connection.expires}
          scopes={connection.app.id==='reminders'?'Legacy reminders sync':connection.app.id==='workout'?'Workout Ask / gym sync'+(connection.actions?' · May propose actions':''):'Directory Ask'+(connection.actions?' · May propose actions':'')}
          activity={'Last inbox event: '+(connection.lastEvent===undefined?'Unavailable':format(connection.lastEvent))+' · Worker heartbeat not tracked.'}
          now={now} disabled={busy} onDisconnect={()=>disconnect(name,async()=>{
            const {data,error}=await supabase.rpc('agent_account',{op:'disconnect',target:connection.app.id,assistant:connection.agent,
              args:{account:accountId,connection:connection.id}});
            if(error||data!==true)throw new Error('Unconfirmed revocation');
          },'The pairing’s inbox requests will also be removed.')}/>;
      }, '/admin/token-generator','Pair a worker')}
    </>}
    {message && <p role="status">{message}</p>}
  </section>;
}
