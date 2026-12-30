import { usePanelRefresh } from '../lib/usePanelRefresh';
import InfoPopup from './InfoPopup';
import ConnectionSection from './ConnectionSection';
import {useState} from 'react';
import {supabase} from '../lib/supabase';
import {today} from '../lib/dateUtils';

const time=value=>value?new Date(value).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—';
const messages={
  auth:'PushPress rejected the session. Replace the token and check again.',
  expired:'The member session or executor registration expired. Renew before continuing.',
  missing_token:'Set PUSHPRESS_JWT in Supabase Edge Function secrets, then refresh status.',
  token_object:'The secret includes a field name or JSON. Save only the member accessToken value.',
  token_short:'The saved value contains an ellipsis. The displayed token was likely shortened. Use the full value from the gym session.',
  token_space:'The saved token contains spaces or line breaks. Use a single uninterrupted value.',
  token_parts:'This value does not have the three parts of a JWT. It may be incomplete or a different token type. Use the gym-specific login helper or contact support.',
  token_chars:'Unexpected characters in the saved token. Check for copied punctuation or extra text.',
  token_payload:'The token payload could not be read. Check that the complete gym token was saved.',
  token_expiry:'This token has no supported expiration time. A time-limited member JWT is required.',
  token_gym:'No supported gym ID in this token. Use the accessToken for the active gym in the clients list.',
  token_member:'No supported member ID in this token. Use the member session for the active gym.',
  invalid_token:'The saved value is not a supported member JWT. Save just the accessToken value in PUSHPRESS_JWT, without the field name or JSON, then refresh status.',
  blocked:'Access is disabled, busy, expired or over budget. Check settings and try again later.',
  control:'Executor status could not be read from the database. Try again. Your read-only proof is kept.',
  check_first:'Read-only proof expired or does not match. Run Check read-only again, then enable within 10 minutes.',
  busy:'Executor is busy or the daily check limit was reached. Wait before retrying.',
  denied:'Executor access was denied for this account.',
  inactive:'Executor registration is inactive or expired. Register again.',
  stale:'Executor state changed. Refresh status and run Check read-only again.',
  session:'Could not identify a unique CrossFit session. Check the schedule.',
  ambiguous:'Check PushPress before taking another action.',
  identity:'PushPress account, gym or reservation ownership could not be confirmed.',
  booking_member_missing:'PushPress omitted the member ID and the class record could not confirm ownership.',
  booking_member_mismatch:'A reservation on this day has a different member ID. Check the active member in PushPress.',
  booking_gym_missing:'A reservation on this day has no verifiable gym ID.',
  booking_gym_mismatch:'A reservation on this day has a conflicting gym ID.',
  penalty_flag:'PushPress returned an unclear late cancellation warning. No cancellation sent.',
  penalty_offset:'PushPress returned an unsupported cancellation deadline. No cancellation sent.',
  penalty:'Withdrawal could cost a credit or incur a fee.',
  payment:'Price could not be confirmed as zero.',
  late:'Withdrawal stopped to avoid a fee.',
  class_clock:'PushPress times could not be matched uniquely to the imported workout schedule. Check the schedule before making changes.',
  class_list:'The schedule did not return a usable class list or class labels.',
  class_start:'A CrossFit class has a missing or unsupported start time.',
  class_start_zone:'A CrossFit start time has no UTC offset. The executor cannot safely determine Pacific time.',
  class_end:'A CrossFit class has a missing or invalid end time.',
  class_end_zone:'A CrossFit end time has no UTC offset.',
  class_date:'No returned CrossFit class starts on the selected Pacific date. Choose a day with a scheduled class.',
  class_id:'A CrossFit class has a missing or unsupported ID.',
  booking_list:'PushPress did not return a usable reservation list.',
  booking_id:'An existing reservation has a missing or unsupported ID.',
  booking_class:'An existing reservation has no supported class ID.',
  booking_start:'An existing reservation has a missing or unsupported start time.',
  booking_start_zone:'A reservation start time has no UTC offset.',
  booking_flags:'An existing reservation has unsupported cancellation, activity or waitlist indicators.',
  refused:'PushPress declined the request. Check recent activity before retrying.',
  schema:'The member API response could not be verified.',
  waitlist_review:'Check waitlist options in PushPress.',
  backoff:'Provider unavailable or rate limited. Review before resuming.',
};
export default function PushPressExecutor(){
 const [expanded,setExpanded]=useState(false);
 const [info,setInfo]=useState(null);
 const [proof,setProof]=useState(null);
 const [date,setDate]=useState(today());
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const s=info?.snapshot;
 usePanelRefresh(() => { if (expanded && !busy) invoke('status'); });
 async function invoke(op){
   if(busy)return;
   setError('');setBusy(true);
   if(!['status','import'].includes(op)){setProof(null);setConfirmed(false);}
   const call=async op=>{
       const {data,error}=await supabase.functions.invoke('olt-pushpress',{body:{op,date}});
       if(error){
         let code;
         try{
           const failure=await error.context.json();
           code=failure.error;
           if(op==='check'&&failure.preview)setProof({...failure.preview,partial:true});
         }catch{}
         throw Error(messages[code]||'Cannot confirm executor status. Refresh before retrying.');
       }
       return data;
     };
   try{
     const response=await call(op);
     if(op==='check')setProof(response.profile);
     setInfo(op==='status'||op==='register'?response:await call('status'));
   }catch(e){
     setError(e.message);
     if(op==='check'){
       try{setInfo(await call('status'));}catch{setInfo(null);}
     }
   }
   finally{setBusy(false);}
 }
 return <ConnectionSection title="PushPress" subtitle="Reservation executor" onToggle={e=>{setExpanded(e.currentTarget.open);if(e.currentTarget.open&&!info)invoke('status');if(!e.currentTarget.open){setProof(null);setConfirmed(false);}}}>
  <div className="connection-toolbar">
    <div>
      {s&&<p role="status"><strong className="connection-tag">{{off:'Off',read:'Read only',live:'Automatic reservations on',paused:'Paused'}[s.mode]}</strong> · Token {info.configured?'present':info.tokenIssue==='expired'?'expired':!info.tokenIssue||info.tokenIssue==='missing_token'?'missing':'needs attention'}</p>}
      <p className="connection-note">Reservations only · Pacific time</p>
    </div>
    {busy && <span role="status">Checking…</span>}
  </div>
  {error&&<p role="alert">{error} <button className="underline" disabled={busy} onClick={()=>invoke('status')}>Try again</button></p>}
  {s&&<>
    <dl className="connection-metrics">
      <div><dt>Registration expires</dt><dd>{time(s.pairingExpires)}</dd></div>
      <div><dt>Token expires</dt><dd>{s.expires?time(s.expires):'Not checked'}</dd></div>
      <div><dt>Provider calls today (UTC)</dt><dd>{s.calls}</dd></div>
      <div><dt>Wake attempts today (UTC)</dt><dd>{s.wakes} / 60</dd></div>
    </dl>
    {info.source&&<div className="connection-toolbar">
      <div>Token storage<InfoPopup title="Where the token is stored">{info.source==='vault'?'Encrypted Vault · Disable and revoke removes this copy. Rotate the server secret separately.':'Server secret · Import copies the verified token to encrypted storage for this registration. The server secret stays in place.'}</InfoPopup></div>
      {info.source==='environment'&&s.checked&&['read','live'].includes(s.mode)&&info.configured&&
        <button className="olt-quiet" disabled={busy} onClick={()=>invoke('import')}>Import into Vault</button>}
    </div>}
    {!error && info.tokenIssue && <p role="alert">{messages[info.tokenIssue]}</p>}
    {!error && !info.tokenIssue && s.issue && <p role="alert">Last check or run failed. {(s.issue.startsWith('token_')||['missing_token','invalid_token','expired'].includes(s.issue))?'Run a new read-only check to verify the current token.':messages[s.issue]||s.issue}</p>}
    {[s.expires,s.pairingExpires].some(v=>v&&Date.parse(v)-Date.now()<=14*86400000)&&<p role="alert"><strong>{[s.expires,s.pairingExpires].some(v=>v&&Date.parse(v)-Date.now()<=3*86400000)?'Urgent · ':''}Renew the expiring credential.</strong></p>}
    {info.permission==='off'&&<p>Provider access is off. PushPress requires prior written permission for automation.</p>}
    {s.mode==='off'?<button disabled={busy} className="olt-quiet" onClick={()=>invoke('register')}>Register read-only executor</button>:<>
      {s.mode!=='live'&&<div className="connection-check">
        <label><span>Schedule date</span><input type="date" disabled={busy} value={date} onChange={e=>{setDate(e.target.value);setProof(null);setConfirmed(false);}} /></label>
        <button className="primary" disabled={busy||!date||!info.configured||info.permission==='off'} onClick={()=>invoke('check')}>Check read-only</button>
      </div>}
    </>}
    {proof&&<section className="connection-proof" aria-live="polite">
      <h3 className="font-bold">{proof.name} · {proof.gym}</h3>
      <p>CrossFit sessions</p>
      {proof.classes.map((x,i)=><p key={i}>{time(x.start)} · {x.coach} · {x.spots??'Unknown'} spots</p>)}
      <p className="font-bold mt-2">My reservations</p>
      {proof.partial?<p>Reservations could not be verified. Automation stays paused.</p>:<>
      {!proof.bookings.length&&<p>No upcoming reservations returned for this date.</p>}
      {proof.bookings.map((x,i)=><p key={i}>{time(x.start)} · {x.crossfit?'CrossFit':'Other'} · {x.status}</p>)}
      {(info.writes??info.permission==='reserve')&&<>
        {proof.expiresAt&&<p role="status">Enable within 10 minutes of this check — proof expires {time(proof.expiresAt)}.</p>}
        <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I verified the account, schedule, bookings, provider permission, fee rules and membership. Existing eligible requests may run immediately.</label>
        <button className="primary" disabled={!confirmed||busy} onClick={()=>{if(confirm('Allow automatic CrossFit bookings and cancellations for this pairing?'))invoke('enable');}}>Enable automatic reservations</button>
      </>}
      </>}
    </section>}
    <section className="connection-activity">
    <h3 className="font-bold">Recent activity<InfoPopup title="When reservations run">Reservations wake the worker immediately. Recovery runs every 2 minutes.</InfoPopup></h3>
    {!s.history.length&&<p className="connection-note">No runs recorded.</p>}
    {s.history.map((x,i)=><div key={i} className="border-t py-2">
      <strong>{x.transition} · {x.outcome}</strong> {x.session_start&&time(x.session_start)}
      <p className="text-sm">{time(x.at)} · {x.job&&'Job '+x.job.slice(0,8)} {x.attempt!=null&&'· Attempt '+x.attempt} {x.duration_ms!=null&&'· '+x.duration_ms+' ms · '+x.calls+' calls'}</p>
      {x.reason&&<p>{x.reason==='missing_token'?'Member token missing or unreadable at the time of this run.':messages[x.reason]||x.reason}</p>}
    </div>)}
    </section>
    <div className="connection-toolbar connection-footer">
      <p className="connection-note">Never enter a token here.</p>
      {s.mode!=='off'&&<button disabled={busy} className="olt-quiet connection-revoke" onClick={()=>{if(confirm('Disable the executor and revoke its registration? Existing reservations will remain.'))invoke('disable');}}>Disable and revoke</button>}
    </div>
  </>}
 </ConnectionSection>;
}
