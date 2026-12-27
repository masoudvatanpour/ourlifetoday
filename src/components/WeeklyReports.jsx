import { useEffect, useState } from 'react';
import { BarChart3, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './WeeklyReports.css';

const dates = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' });
const range = week => dates.formatRange(new Date(week.start), new Date(week.end));
const groups = [
  ['Accounts', [
    ['accounts','Registered'], ['families','Families'], ['newAccounts','New accounts'],
    ['activated','New with activity'], ['active','With activity'], ['returning','Active both weeks'],
    ['multi','Used 2+ apps']
  ]],
  ['App records', [
    ['logged','Workouts logged'], ['failed','Failed workout logs'], ['counters','Positive counter rows'],
    ['completed','Completed reminders'], ['approved','Goals approved'], ['skipped','Goals skipped'],
    ['shopping','Shopping items added']
  ]],
  ['Integrations', [['requests','Agent requests']]]
];

function Results({ weeks }) {
  const [week, prior] = weeks;
  return <>
    <h2>{range(week)}</h2>
    <p>Compared with {range(prior)} · Pacific time</p>
    {week.active === 0 && <p>No qualifying activity recorded for this selection.</p>}
    {week.failed > 0 && <p className="wr-warning">Review workout logging · {week.failed} failed</p>}
    <table aria-label="Weekly usage comparison">
      <thead><tr><th scope="col">Metric</th><th scope="col">Week</th><th scope="col">Prior</th><th scope="col">Change</th></tr></thead>
      {groups.map(([group,rows]) => <tbody key={group}>
        <tr><th colSpan="4" scope="rowgroup">{group}</th></tr>
        {rows.map(([key,label]) => {
          const diff = week[key] - prior[key];
          return <tr key={key}><th scope="row">{label}</th>
            <td>{week[key]}</td><td>{prior[key]}</td><td>{diff > 0 ? '+' : ''}{diff}</td></tr>;
        })}
      </tbody>)}
    </table>
    <details><summary>How counts work</summary>
      <p>Activity counts distinct registered accounts with a logged workout, positive counter, completed reminder, approved family goal or shopping addition. Shared and automated edits can count. Agent requests alone and widget refreshes never count.</p>
      <p>Both weeks means the selected week and the one before it. Each prior value uses its own comparison week. New with activity counts accounts created and active in the same week.</p>
      <p>Reports use surviving records. Reminders use the last edit, goals use completion time and counters use their assigned day. Edits and deletions can change past totals. Excluding yourself also removes records attributed to your family account.</p>
    </details>
  </>;
}

export default function WeeklyReports() {
  const [open,setOpen] = useState(false);
  const [offset,setOffset] = useState(0);
  const [exclude,setExclude] = useState(false);
  const [revision,setRevision] = useState(0);
  const [result,setResult] = useState(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    async function read() {
      try {
        const {data,error} = await supabase.rpc('weekly_usage', {
          weeks_back:offset, exclude_self:exclude
        }).abortSignal(controller.signal);
        if (error || !Array.isArray(data) || data.length !== 2) throw new Error();
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setResult('error');
      }
    }
    read();
    return () => controller.abort();
  },[open,offset,exclude,revision]);
  function move(value) {
    setResult(null);
    setOffset(value);
  }
  return <section className="weekly-reports">
    <button type="button" className="wr-toggle" aria-expanded={open} aria-controls="weekly-content"
      onClick={() => {setResult(null); setOpen(!open);}}>
      <BarChart3 aria-hidden="true" size={21}/>Weekly reports<ChevronDown aria-hidden="true" size={20}/>
    </button>
    <div id="weekly-content" hidden={!open}>
      <div className="wr-controls">
        <button disabled={offset===51} onClick={()=>move(offset+1)}>Earlier</button>
        <button disabled={!offset} onClick={()=>move(offset-1)}>Later</button>
        <button disabled={!offset} onClick={()=>move(0)}>Latest</button>
      </div>
      <label><input type="checkbox" checked={exclude} onChange={e=>{setResult(null);setExclude(e.target.checked);}}/>Exclude my account</label>
      <div aria-live="polite">
        {!result ? (open && 'Loading report…') : result==='error' ? <>
          <p>Couldn’t load the report.</p>
          <button onClick={()=>{setResult(null);setRevision(r=>r+1);}}>Try again</button>
        </> : <Results weeks={result}/>}
      </div>
    </div>
  </section>;
}
