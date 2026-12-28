import {useState} from 'react';
import {supabase} from '../lib/supabase';

const time=value=>value ? new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) : 'Never';
const names={reserve:'Reservation',result:'Result',ask:'Ask'};
export default function BusHealth(){
  const [snapshot,setSnapshot]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function load(){
    if(busy)return;
    setBusy(true);
    try{
      const {data,error}=await supabase.rpc('agent_bus_health').abortSignal(AbortSignal.timeout(8000));
      if(error||!data)throw Error();
      setSnapshot({...data,at:Date.now()});
      setError(false);
    }catch{setError(true);}finally{setBusy(false);}
  }
  return <details className="panel my-4" onToggle={e=>{if(e.currentTarget.open&&!snapshot)load();}}>
    <summary className="font-bold cursor-pointer py-3">Agent Bridge · Delivery status</summary>
    <p className="text-sm">The listener checks on notification and every 15 minutes for missed work. A connection alone cannot start a listener.</p>
    <button className="olt-quiet my-2" disabled={busy} onClick={load}>{busy?'Checking…':'Refresh status'}</button>
    {error&&<p role="alert">Couldn’t check delivery. Refresh to try again.</p>}
    {snapshot&&<>
      <p className="text-sm">Snapshot · {time(snapshot.at)}</p>
      {!snapshot.routes.length&&<p>No active worker pairings.</p>}
      {snapshot.routes.map(r=><section className="border-t py-3" key={r.agent+r.app}>
        <h3 className="font-bold capitalize">{r.agent} · {r.app}</h3>
        <p>{!r.opened?'Listener not registered':'Last listener setup · '+time(r.opened)}</p>
        <p>Last bus check · {time(r.checked)}</p>
        <p>Last wake attempt · {time(r.wake)}</p>
        {r.error&&<p role="alert">Last wake error · {time(r.error)}</p>}
        <p className="text-sm">Today (UTC) · {r.calls}/360 worker calls · {r.signals}/360 wake attempts</p>
      </section>)}
      <h3 className="font-bold mt-3">Recent requests</h3>
      {!snapshot.events.length&&<p>No requests yet.</p>}
      <ul>{snapshot.events.map((e,i)=><li key={i} className="border-t py-2">
        <strong>{names[e.kind]} · {e.state}</strong>
        <div className="text-sm">{time(e.changed_at)} · Claims {e.attempts}</div>
        {['stopped','expired','attention'].includes(e.state)&&<p>Review in the original app before retrying.</p>}
      </li>)}</ul>
    </>}
  </details>;
}
