import {useRef,useState} from 'react';
import {example,parseTrainingCSV} from '../lib/trainingImport.js';
import './WorkoutComparisons.css';

function PersonalImport({run,imports}){
  const [input,setInput]=useState('');
  const [mine,setMine]=useState(false);
  const [fileError,setFileError]=useState('');
  const [reading,setReading]=useState(false);
  let records=[], error=fileError;
  if(input.trim())try{records=parseTrainingCSV(input);}catch(e){error=e.message;}
  function change(text,message=''){
    setInput(text);
    setMine(false);
    setFileError(message);
  }
  async function choose(e){
    const file=e.target.files?.[0];
    if(!file)return;
    e.target.value='';
    setReading(true);
    try{
      if(file.size>200000)change('','Split the file into smaller batches under 200 KB.');
      else change(await file.text());
    }catch{change('','Couldn’t open this file. Try pasting the rows.');}
    finally{setReading(false);}
  }
  return <details>
    <summary>Import my past scores</summary>
    <p>Paste or choose a CSV of your own results. Use up to 500 rows per batch. The same date, workout, division and score type replaces an earlier import. Synced scores take priority.</p>
    <p>Use minutes and seconds for time, rounds + extra reps, total reps, or reps × weight in lb or kg. Use the same optional variant for repeats with the same rules.</p>
    <pre>{example}</pre>
    <a href={'data:text/csv;charset=utf-8,'+encodeURIComponent(example.split('\n')[0]+'\n')} download="workout-history.csv">Download blank CSV</a>
    <label>CSV file<input type="file" accept=".csv,text/csv" disabled={reading} onChange={choose}/></label>
    <label>Review rows<textarea disabled={reading} rows="5" spellCheck="false" maxLength={200000}
      value={input} placeholder="Paste your CSV here" onChange={e=>change(e.target.value)}/></label>
    {error&&<p role="alert">{error}</p>}
    {records.length>0&&<p role="status">{records.length===1?'1 result ready':records.length+' results ready'} · {records[0].title}{records.length>1?' and '+(records.length-1)+' more':''}</p>}
    <p>Our Life Today stores these scores in your account until deleted. Your active comparison choices apply. This won’t write to PushPress.</p>
    <label className="choice"><input type="checkbox" checked={mine} onChange={e=>setMine(e.target.checked)}/>These are my scores. Save them to my history.</label>
    <button disabled={!mine||!records.length||reading} onClick={()=>run('import',{mine,rows:records},()=>change(''),'History saved.')}>Import scores</button>
    {imports>0&&<button className="quiet" onClick={()=>{
      if(window.confirm('Delete all '+imports+' imported results? Synced scores stay. This cannot be undone.'))run('erase',{},()=>change(''),'Imports deleted.');
    }}>Delete all imports ({imports})</button>}
  </details>;
}

function Invitations({run,aliases}){
  const [code,setCode]=useState('');
  const [label,setLabel]=useState('');
  const [copied,setCopied]=useState(false);
  return <details>
    <summary>Invite a gym member</summary>
    {aliases.length>0&&<p>Available for direct comparison · {aliases.join(', ')}</p>}
    <p>Send a code privately to one person you know. They open Today’s Workout, choose “Use an invite code” here and share their own results. A new code cancels the previous unused code.</p>
    <label>Your name as shown to them<input maxLength={40} value={label} onChange={e=>setLabel(e.target.value)}/></label>
    <button disabled={label.trim().length<2} onClick={()=>run('invite',{label},r=>{setCode(r.invite);setCopied(false);})}>Create one-time code</button>
    {code&&<div>
      <label>Invite code · valid for 24 hours<input readOnly onFocus={e=>e.target.select()} value={code}/></label>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(code);setCopied(true);}catch{document.querySelector('.training input[readonly]')?.focus();}}}>{copied?'Copied':'Copy code'}</button>
    </div>}
    <button className="quiet" onClick={()=>run('cancel_invite',{},()=>setCode(''),'Any unused code was cancelled.')}>Cancel unused code</button>
  </details>;
}

function AcceptInvite({run}){
  const [code,setCode]=useState(''),[invite,setInvite]=useState(null);
  const [direct,setDirect]=useState(false),[pool,setPool]=useState(false);
  const [alias,setAlias]=useState(''),[consent,setConsent]=useState(false);
  function reset(value){
    setCode(value);setInvite(null);setDirect(false);setPool(false);setConsent(false);setAlias('');
  }
  return <details>
    <summary>Use an invite code</summary>
    <label>Code from a gym member<input value={code} maxLength={50} autoComplete="off" onChange={e=>reset(e.target.value)}/></label>
    {!invite?<button disabled={!code.trim()} onClick={()=>run('inspect',{code:code.trim()},setInvite)}>Check invite</button>:
      <div>
        <p><strong>{invite.viewer}</strong> · {invite.gym}</p>
        <p>Confirm this display name with the person who sent your code. For 90 days they can ask their connected AI apps about your past and future matching workouts. Private notes stay hidden.</p>
        <label className="choice"><input type="checkbox" checked={direct} onChange={e=>{setDirect(e.target.checked);setConsent(false);}}/>
          Share my alias and individual scores on the same workout dates, including division, sets, weights and times.</label>
        {direct&&<label>Comparison alias<input value={alias} autoComplete="off" maxLength={40} onChange={e=>{setAlias(e.target.value);setConsent(false);}}/></label>}
        <label className="choice"><input type="checkbox" checked={pool} onChange={e=>{setPool(e.target.checked);setConsent(false);}}/>
          Include my scores in group statistics with at least five contributors. Group results omit names, though small groups may be recognizable.</label>
        <p>This replaces any previous choices for this person. Stop sharing here at any time. They may keep previous answers.</p>
        <label className="choice"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I’m an adult at this gym and consent to the selections above.</label>
        <button disabled={!consent||!(direct||pool)||(direct&&alias.trim().length<2)}
          onClick={()=>run('join',{code:code.trim(),viewer:invite.viewer,direct,pool,alias,consent},()=>reset(''),'Sharing enabled for 90 days.')}>Share selected results</button>
      </div>}
  </details>;
}

export default function WorkoutComparisons({supabase,owner}){
  const [status,setStatus]=useState(null),[busy,setBusy]=useState(false);
  const [message,setMessage]=useState(''),[error,setError]=useState('');
  const pending=useRef(false);
  async function request(action,data={}){
    const {data:auth}=await supabase.auth.getSession();
    if(auth.session?.user.id!==owner)throw Error();
    const reply=await supabase.rpc('workout_comparisons',{action,data}).abortSignal(AbortSignal.timeout(10000));
    if(reply.error||!reply.data)throw Error();
    return reply.data;
  }
  async function run(action,data,done,success=''){
    if(pending.current)return;
    pending.current=true;
    setBusy(true);setMessage('');setError('');
    let completed=false;
    try{
      const result=await request(action,data);
      completed=true;
      done?.(result);
      setMessage(success);
      if(action==='status')setStatus(result);
      else if(!['inspect','invite','cancel_invite'].includes(action))setStatus(await request('status'));
    }catch{
      setError(completed?'Refresh to check the current sharing and import status.':
        action==='inspect'?'Check the code or ask for a fresh invite.':
        action==='join'?'Couldn’t confirm sharing. Check your status, alias and invite.':
        action==='import'?'Couldn’t confirm the import. Check the rows and try again.':
        'Couldn’t confirm this request. Check your connection and try again.');
    }finally{pending.current=false;setBusy(false);}
  }
  return <details className="training card" onToggle={e=>{if(e.target===e.currentTarget&&e.target.open)run('status');}}>
    <summary>Workout history &amp; comparisons</summary>
    {status&&<fieldset disabled={busy}>
      <legend>{status.summary.scores} scores · {status.summary.days} days</legend>
      {status.summary.first&&<p>{status.summary.first} – {status.summary.last}</p>}
      {status.owner&&<p>Ask your connected assistant about repeat workouts and scores. Review permissions in <a href="/admin/connections">Connection Center</a>.</p>}
      {status.sharing.length?<section>
        <strong>Sharing with</strong>
        {status.sharing.map((s,i)=><p key={i}>{s.with} · {[s.direct&&'direct ('+s.alias+')',s.pool&&'group'].filter(Boolean).join(' + ')} until {new Date(s.expires).toLocaleDateString()}</p>)}
        <button className="quiet" onClick={()=>run('revoke',{},null,'Sharing stopped.')}>Stop all sharing</button>
      </section>:<p>You aren’t sharing results with other members.</p>}
      <PersonalImport run={run} imports={status.imports}/>
      {status.owner&&<Invitations run={run} aliases={status.aliases}/>}
      <AcceptInvite run={run}/>
    </fieldset>}
    <div role="status">{busy?'Checking…':message}</div>
    {error&&<div role="alert">{error} <button className="quiet" onClick={()=>run('status')}>Check status</button></div>}
  </details>;
}
