import ConnectionSection from './ConnectionSection';
import {useState} from 'react';
import {supabase} from '../lib/supabase';
import {today} from '../lib/dateUtils';

const time=value=>value?new Date(value).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—';
const messages={
  auth:'PushPress rejected the session. Replace the token and check again.',
  expired:'The member session or executor registration expired. Renew before continuing.',
  missing_token:'Set the member token in Edge Function secrets.',
  blocked:'Access is disabled, busy, expired or over budget. Check settings and try again later.',
  session:'Could not identify a unique CrossFit session. Check the schedule.',
  ambiguous:'Check PushPress before taking another action.',
  identity:'Member or session changed. Verify your account again.',
  penalty:'Withdrawal could cost a credit or incur a fee.',
  payment:'Price could not be confirmed as zero.',
  late:'Withdrawal stopped to avoid a fee.',
  schema:'The member API response could not be verified.',
  waitlist_review:'Full class. Check the waitlist with Muse.',
  backoff:'Provider unavailable or rate limited. Review before resuming.',
};
export default function PushPressExecutor(){
 const [info,setInfo]=useState(null);
 const [proof,setProof]=useState(null);
 const [date,setDate]=useState(today());
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const s=info?.snapshot;
 async function invoke(op){
   if(busy)return;
   setError('');setBusy(true);setProof(null);setConfirmed(false);
   try{
     const call=async op=>{
       const {data,error}=await supabase.functions.invoke('olt-pushpress',{body:{op,date}});
       if(error){
         let code;
         try{code=(await error.context.json()).error;}catch{}
         throw Error(messages[code]||'Cannot confirm executor status. Refresh before retrying.');
       }
       return data;
     };
     const response=await call(op);
     setInfo(op==='status'||op==='register'?response:await call('status'));
     if(op==='check')setProof(response.profile);
   }catch(e){setError(e.message);}
   finally{setBusy(false);}
 }
 return <ConnectionSection title="PushPress" subtitle="Reservation executor" onToggle={e=>{if(e.currentTarget.open&&!info)invoke('status');if(!e.currentTarget.open){setProof(null);setConfirmed(false);}}}>
  <div className="connection-toolbar">
    <div>
      {s&&<p role="status"><strong className="connection-tag">{{off:'Off',read:'Read only',live:'Automatic reservations on',paused:'Paused'}[s.mode]}</strong> · Token {info.configured?'configured':'missing'}</p>}
      <p className="connection-note">Reservations only · Pacific time</p>
    </div>
    <button className="olt-quiet" disabled={busy} onClick={()=>invoke('status')}>{busy?'Checking…':'Refresh status'}</button>
  </div>
  {error&&<p role="alert">{error}</p>}
  {s&&<>
    <dl className="connection-metrics">
      <div><dt>Registration expires</dt><dd>{time(s.pairingExpires)}</dd></div>
      <div><dt>Token expires</dt><dd>{s.expires?time(s.expires):'Not checked'}</dd></div>
      <div><dt>Provider calls today (UTC)</dt><dd>{s.calls}</dd></div>
      <div><dt>Wake attempts today (UTC)</dt><dd>{s.wakes} / 60</dd></div>
    </dl>
    {s.issue&&<p role="alert">{messages[s.issue]||s.issue}</p>}
    {[s.expires,s.pairingExpires].some(v=>v&&Date.parse(v)-Date.now()<=14*86400000)&&<p role="alert"><strong>{[s.expires,s.pairingExpires].some(v=>v&&Date.parse(v)-Date.now()<=3*86400000)?'Urgent · ':''}Renew the expiring credential.</strong></p>}
    {info.permission==='off'&&<p>Provider access is off. PushPress requires prior written permission for automation.</p>}
    {s.mode==='off'?<button disabled={busy} className="olt-quiet" onClick={()=>invoke('register')}>Register read-only executor</button>:<>
      {s.mode!=='live'&&<div className="connection-check">
        <label><span>Schedule date</span><input type="date" value={date} onChange={e=>{setDate(e.target.value);setProof(null);setConfirmed(false);}} /></label>
        <button className="primary" disabled={busy||!date||!info.configured||info.permission==='off'} onClick={()=>invoke('check')}>Check read-only</button>
      </div>}
    </>}
    {proof&&<section className="connection-proof" aria-live="polite">
      <h3 className="font-bold">{proof.name} · {proof.gym}</h3>
      <p>CrossFit sessions</p>
      {proof.classes.map((x,i)=><p key={i}>{time(x.start)} · {x.coach} · {x.spots??'Unknown'} spots</p>)}
      <p className="font-bold mt-2">My reservations</p>
      {!proof.bookings.length&&<p>No upcoming reservations returned for this date.</p>}
      {proof.bookings.map((x,i)=><p key={i}>{time(x.start)} · {x.crossfit?'CrossFit':'Other'} · {x.status}</p>)}
      {info.permission==='reserve'&&<>
        <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I verified the account, schedule, bookings, provider permission, fee rules and membership. Existing eligible requests may run immediately.</label>
        <button className="primary" disabled={!confirmed||busy} onClick={()=>{if(confirm('Allow automatic CrossFit bookings and cancellations for this pairing?'))invoke('enable');}}>Enable automatic reservations</button>
      </>}
    </section>}
    <section className="connection-activity">
    <h3 className="font-bold">Recent activity</h3>
    {!s.history.length&&<p className="connection-note">No runs recorded.</p>}
    {s.history.map((x,i)=><div key={i} className="border-t py-2">
      <strong>{x.transition} · {x.outcome}</strong> {x.session_start&&time(x.session_start)}
      <p className="text-sm">{time(x.at)} · Attempt {x.attempt} · {x.duration_ms} ms · {x.calls} calls</p>
      {x.reason&&<p>{messages[x.reason]||x.reason}</p>}
    </div>)}
    </section>
    <div className="connection-toolbar connection-footer">
      <p className="connection-note">Missed work is checked every 15 minutes. Never enter a token here.</p>
      {s.mode!=='off'&&<button disabled={busy} className="olt-quiet connection-revoke" onClick={()=>{if(confirm('Disable the executor and revoke its registration? Existing reservations will remain.'))invoke('disable');}}>Disable and revoke</button>}
    </div>
  </>}
 </ConnectionSection>;
}
