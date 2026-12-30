import { usePanelRefresh } from '../lib/usePanelRefresh';
import InfoPopup from './InfoPopup';
import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';

const time=value=>value ? new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) : 'Never';
const names={reserve:'Reservation',result:'Result',ask:'Ask'};
export default function BusHealth(){
  const [snapshot,setSnapshot]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [stoppedOnly,setStoppedOnly]=useState(false);
  const [notice,setNotice]=useState('');
  const events=snapshot?.events.filter(e=>!stoppedOnly||e.state==='stopped')||[];
  useEffect(()=>{load();},[]);
  usePanelRefresh(() => { if (!busy) load(); });
  async function load(action='status',job_id=null,schedule=null){
    if(busy)return;
    if(action==='replay'&&!window.confirm('Send this question to its original worker again? This allows one more cycle of up to three claims.'))return;
    setBusy(true);
    setNotice('');
    try{
      const request=schedule?supabase.rpc('agent_bus_schedule',{...schedule,job_id}):supabase.rpc('agent_bus_control',{action,job_id});
      const {data,error}=await request.abortSignal(AbortSignal.timeout(8000));
      if(error||!data)throw Error();
      setSnapshot({...data,at:Date.now()});
      setError(false);
      setNotice(({delay:'Deferred until the time shown.',release:'Available for the next worker check.',replay:'Returned to the original queue.'})[action]||'');
    }catch{setError(true);}finally{setBusy(false);}
  }
  return <section className="panel p-4">
    <p role="status">{notice}</p>
    <div className="connection-toolbar"><h2 className="font-bold">Worker status<InfoPopup title="When workers check for requests">A running listener checks on notification and every 15 minutes for missed work.</InfoPopup></h2>
    {busy && <span role="status">Checking…</span>}</div>
    {error&&<p role="alert">Couldn’t confirm the latest state. <button type="button" className="underline" disabled={busy} onClick={()=>load()}>Try again</button></p>}
    {snapshot&&<>
      <p className="text-sm">Snapshot · {time(snapshot.at)}</p>
      {!snapshot.routes.length&&<p>No active worker pairings.</p>}
      {snapshot.routes.map((r,i)=><section className="connection-activity" key={r.agent+r.app+i}>
        <h3 className="font-bold capitalize">{r.agent} · {r.app}</h3>
        <dl className="connection-metrics">
          <div><dt>Listener setup</dt><dd>{r.opened?time(r.opened):'Not registered'}</dd></div>
          <div><dt>Last bus check</dt><dd>{time(r.checked)}</dd></div>
          <div><dt>Last wake attempt</dt><dd>{time(r.wake)}</dd></div>
        </dl>
        {r.error&&<p role="alert">Last wake error · {time(r.error)}</p>}
        <p className="text-sm">Today (UTC) · {r.calls}/360 worker calls · {r.signals}/360 wake attempts</p>
      </section>)}
      <div className="connection-toolbar">
        <h2 className="font-bold">Request history<InfoPopup title="Request history">Up to 50 requests, prioritizing stopped work. Select a request for its tracking ID.</InfoPopup></h2>
        <button className="olt-quiet" aria-pressed={stoppedOnly} onClick={()=>setStoppedOnly(!stoppedOnly)}>
          {stoppedOnly?'Show all':'Show stopped only'}
        </button>
      </div>
      
      {!events.length&&<p>{stoppedOnly?'No stopped requests in this snapshot.':'No requests yet.'}</p>}
      <ul>{events.map(e=><li key={e.kind+e.id} className="border-t py-3">
        <details>
          <summary className="cursor-pointer py-2">
            <strong>{names[e.kind]} · {e.state==='backoff'?'Waiting to retry':e.state}</strong>
            <span className="text-sm"> · {time(e.changed_at)} · {e.attempts} claims</span>
          </summary>
          <p className="text-sm break-all">Tracking ID · {e.id}</p>
          <p className="text-sm">Queued · {time(e.queued_at)}</p>
          {e.replayed_at&&<p className="text-sm">Replayed · {time(e.replayed_at)}</p>}
          {['scheduled','backoff'].includes(e.state)&&<p>Eligible after {time(e.eligible)}</p>}
          {['ask','result'].includes(e.kind)&&<div className="connection-toolbar">
            {e.state==='queued'&&e.attempts===0&&<form className="flex gap-2 flex-wrap" onSubmit={event=>{
              event.preventDefault();
              load('delay',e.id,{job_kind:e.kind,minutes:Number(new FormData(event.currentTarget).get('delay'))});
            }}>
              <select name="delay" aria-label="Delay delivery">
                <option value="15">15 minutes</option>
                {e.can_delay&&<option value="60">1 hour</option>}
                {e.can_delay&&<option value="240">4 hours</option>}
                {e.can_delay&&<option value="720">12 hours</option>}
              </select>
              <button className="olt-quiet" disabled={busy||error}>Defer</button>
            </form>}
            {e.state==='scheduled'&&<button className="olt-quiet" disabled={busy||error} onClick={()=>load('release',e.id,{job_kind:e.kind,minutes:0})}>Release now</button>}
            {e.kind==='ask'&&e.state==='stopped'&&!e.replayed_at&&<button className="olt-quiet" disabled={busy||error} onClick={()=>load('replay',e.id)}>Replay question</button>}
          </div>}
          {['stopped','expired','attention'].includes(e.state)&&<p>Check the original app before retrying.</p>}
        </details>
      </li>)}</ul>
    </>}
  </section>;
}
