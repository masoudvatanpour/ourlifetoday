import {useEffect,useState} from 'react';
import {Brand} from '../components/Brand';
import {supabase} from '../lib/supabase';
import script from '../widgets/our-life-today.js.txt?raw';
const choices={
  counters:['Counters','Today’s counter labels, optional person names and values'],
  workout:['Today’s Workout','Today’s gym or personal workout plan and available prescriptions'],
  reminders:['Reminders','Counts due today, overdue and open; no titles'],
  library:['Library Tracker','Counts of books/holds needing attention; no titles or account nicknames'],
};
export default function Widgets(){
  const [ready,setReady]=useState(false),[message,setMessage]=useState(''),[layout,setLayout]=useState(['counters','workout','reminders']);
  useEffect(()=>{
    let active=true;
    supabase.from('studio_access').select('user_id').maybeSingle().then(({data,error})=>{
      if(!active)return;
      if(error||!data)setMessage('My Studio access is required for widget setup.');
      else setReady(true);
    }).catch(()=>{if(active)setMessage('Widget setup unavailable. Refresh to retry.');});
    return()=>{active=false;};
  },[]);
  async function copy(text,success){try{await navigator.clipboard.writeText(text);setMessage(success);}catch{setMessage('Clipboard unavailable. Open the page in Safari and try again.');}}
  return <>
    <header className="entry-bar"><Brand/><a href="/apps/">← All apps</a></header>
    <main className="content" style={{maxWidth:740}}>
      <header className="page-head"><div><h1>iPhone widgets</h1><p>Combine counters, workout, reminders and other apps on your Home Screen.</p></div></header>
      {ready&&<>
        <section className="panel p-5 grid gap-4">
          <h2>1. Install the widget script</h2>
          <p>Install <a className="underline" href="https://apps.apple.com/us/app/scriptable/id1405459188" target="_blank" rel="noreferrer">Scriptable</a> on your iPhone.</p>
          <button className="primary" onClick={()=>copy(script,'Script copied. Replace the code in your existing Our Life Today script, or create it if new.')}>Copy widget script</button>
          <p>Open your existing <strong>Our Life Today</strong> script, select all code and paste the replacement. New users: tap + and name it Our Life Today. This update keeps your saved token and existing widgets. Replace the script once to get the tiled dashboard.</p>
        </section>
        <section className="panel p-5 grid gap-4 mt-5">
          <h2>2. Connect your account</h2>
          <p>All widget tokens and app permissions are managed in Admin. Existing Scriptable tokens remain valid.</p>
          <a href="/admin/connections#widget" className="primary justify-self-start">Manage widget connection</a>
        </section>
        <section className="panel p-5 grid gap-4 mt-5">
          <h2>3. Add Home Screen widgets</h2>
          <ol className="list-decimal pl-5 space-y-2"><li>Long-press the Home Screen, choose Edit → Add Widget and search for Scriptable.</li><li>Pick large for the daily dashboard, or small/medium for a single app. Long-press the placed widget → Edit Widget.</li><li>Set Script to Our Life Today, then enter a Parameter from below. Repeat for other widgets.</li></ol>
          <div className="flex items-center justify-between gap-3"><span><strong>Daily dashboard</strong><span className="block text-sm">Counters, reminders, a larger workout tile and shortcuts to Finglish and Shopping list (large widget)</span></span><button className="olt-quiet" onClick={()=>copy('dashboard','Dashboard parameter copied.')}>Copy dashboard</button></div>
          <fieldset><legend className="font-bold">Build a custom widget</legend><p className="text-sm">Choose apps in display order. Deselect and reselect to move an app to the end.</p>
            {Object.entries(choices).map(([k,[title]])=><label key={k} className="flex gap-3 items-center py-2"><input type="checkbox" checked={layout.includes(k)} onChange={e=>setLayout(e.target.checked?[...layout,k]:layout.filter(v=>v!==k))}/>{title}{layout.includes(k)&&<span className="text-sm text-gray-600">({layout.indexOf(k)+1})</span>}</label>)}
          </fieldset><button className="primary" disabled={!layout.length} onClick={()=>copy(layout.join(','),'Custom parameter copied.')}>Copy custom parameter</button>
          <p className="text-sm">Use separate Scriptable widgets with different parameters. The Finglish and Shopping list shortcuts open the signed-in apps directly; they do not read data or use the microphone from the widget. Script layout or shortcut changes may require replacing the script.</p>
          {Object.entries(choices).map(([k,[title]])=><div className="flex items-center justify-between gap-3" key={k}><span>{title}</span><button className="olt-quiet" onClick={()=>copy(k,'Parameter copied.')}>Copy {k}</button></div>)}
          <p className="text-sm">The replacement script shares one device snapshot across widget layouts and attempts a network refresh at most every 30 minutes. iOS controls refresh scheduling. On a temporary failure it labels saved data stale for up to 24 hours; the snapshot lives in Scriptable Keychain and is removed when you replace or forget the token. Tap the app for current data. Revocation stops future authorized reads, but iOS may retain a rendered or cached view until the next check.</p>
          <a className="underline" href="/privacy/">Privacy &amp; help</a>
        </section>
      </>}
      <p className="mt-4" role="status">{message||(!ready&&'Checking access…')}</p>
    </main>
  </>;
}
