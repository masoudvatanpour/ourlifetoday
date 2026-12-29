import {useState} from 'react';
import {supabase} from '../lib/supabase';

export default function ReminderSchedules(){
  const [rows,setRows]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function run(op,args={},form){
    if(busy)return;
    setBusy(true);setError('');
    try{
      const {data,error}=await supabase.rpc('reminder_schedule',{op,args}).abortSignal(AbortSignal.timeout(10000));
      if(error||!Array.isArray(data))throw Error();
      setRows(data);
      form?.reset();
    }catch{setError('Couldn’t confirm the schedule. Choose a future Pacific time within two years and refresh before retrying.');}
    finally{setBusy(false);}
  }
  return <details className="panel p-4 mt-4" onToggle={e=>{if(e.currentTarget.open)run('list');}}>
    <summary className="cursor-pointer font-bold py-3">Scheduled reminders</summary>
    <p className="text-sm">Create reminders at a Pacific time. Repeats skip any occurrence while the previous reminder is still active.</p>
    <form className="grid gap-3 my-4" onSubmit={e=>{
      e.preventDefault();
      const form=e.currentTarget;
      run('create',Object.fromEntries(new FormData(form)),form);
    }}>
      <label>Reminder<input className="block w-full" name="title" required maxLength={160} pattern=".*\S.*" /></label>
      <label>First occurrence (Pacific)<input className="block w-full min-w-0" name="start" type="datetime-local" required /></label>
      <label>Repeat<select name="cadence" className="block w-full">
        <option value="once">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
      </select></label>
      <button className="primary" disabled={busy||!rows||rows.length>=20}>Schedule reminder</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    <p role="status">{busy?'Updating…':rows&&`${rows.length} of 20 schedules`}</p>
    {rows?.map(row=><div className="border-t py-3" key={row.id}>
      <strong className="break-words">{row.title}</strong>
      <p>{row.start} Pacific · {row.cadence}</p>
      <button className="olt-quiet" disabled={busy} onClick={()=>{if(confirm('Stop future occurrences? Existing reminders will stay.'))run('cancel',{id:row.id});}}>Cancel schedule</button>
    </div>)}
    <button className="olt-quiet" disabled={busy} onClick={()=>run('list')}>Refresh schedules</button>
  </details>;
}
