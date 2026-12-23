import { useState } from 'react';
import { ArrowLeft, Bell, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import { useNotifications } from '../lib/notifications';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';

const labels={reminders:'Reminders',rentals:'Rental Brain',workouts:'Workouts',family:'School Week',library:'Library Tracker'};
const statuses={overdue:'Overdue',due_today:'Due today',pending:'Needs attention',upcoming:'Upcoming',new:'New workout'};
function itemLink(item){
  const fixed={reminders:'/parent/reminders',rentals:'/rentals/reminders',family:'/parent/school',library:'/library'};
  return item.app==='workouts'&&/^\d{4}-\d{2}-\d{2}$/.test(item.due_date)?'/workout/?day='+item.due_date:fixed[item.app]||'/apps/';
}

export default function Notifications() {
  const {supabaseUser}=useAuth();
  const {snapshot,error,refresh}=useNotifications(supabaseUser?.id);
  const [marking,setMarking]=useState(null);
  const [markError,setMarkError]=useState(false);
  async function markRead(item){
    setMarking(item.id);setMarkError(false);
    try{
      const {data:{session}}=await supabase.auth.getSession();
      if(session?.user.id!==supabaseUser?.id)throw Error('Session changed');
      const {error}=await supabase.rpc('acknowledge_workout_notification',{p_id:item.id});
      if(error)throw error;
      refresh();
    }catch{setMarkError(true);}
    finally{setMarking(null);}
  }
  const partial=error||snapshot?.partial;
  return <>
    <header className="entry-bar"><Brand/><div className="flex items-center gap-2"><a href="/apps/"><ArrowLeft aria-hidden/>All apps</a><SignOut/></div></header>
    <main className="content" style={{maxWidth:840}}>
      <header className="page-head"><h1>Notifications</h1><button className="olt-quiet" onClick={refresh}><RefreshCw aria-hidden size={17}/>Refresh</button></header>
      {partial&&<p role="alert" className="directory-status" data-tone="warning">{error?'Notifications could not refresh.':'The latest gym feed is unavailable.'} {snapshot?'Showing known items — count not current.':'Try again.'}</p>}
      {!snapshot&&!error&&<p role="status">Loading notifications…</p>}
      {snapshot&&<>
        <section className="panel p-4 grid gap-3" aria-label="Notification summary">
          <div className="flex gap-2 items-center"><Bell size={20} aria-hidden/><strong className="text-xl">{partial?'Known items':snapshot.notification_count+' open notifications'}</strong></div>
          <p>{partial?'Last successful check':'Updated'} {new Date(snapshot.generated_at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}{!partial&&' · '+snapshot.attention_count+' need attention'}</p>
          <div className="grid grid-cols-2 gap-2">{snapshot.apps.map(app=><div key={app.app} className="border rounded-lg p-3"><strong>{labels[app.app]}</strong><p className="text-sm">{app.state==='not_configured'?'Disabled':app.state==='import_unavailable'?'Gym feed unavailable':partial?'Last known: '+app.open_count:app.open_count+' open'}</p></div>)}</div>
        </section>
        {markError&&<p role="alert">Could not mark workout as read. Refresh and try again.</p>}
        {!partial&&!snapshot.items.length&&<p className="mt-5">You’re all caught up.</p>}
        {[true,false].map(attention=>{
          const items=snapshot.items.filter(item=>item.needs_attention===attention);
          return items.length>0&&<section key={String(attention)} className="mt-5">
            <h2>{attention?'Needs attention':'Upcoming'}</h2>
            <ul className="panel mt-3 divide-y">{items.map(item=><li key={item.app+item.id} className="p-4 flex flex-wrap items-center gap-3">
              <a className="grow min-w-0 block" href={itemLink(item)}><span className="text-sm">{labels[item.app]} · {statuses[item.status]}</span><strong className="block break-words">{item.title}</strong>{item.due_date&&<span className="text-sm">{item.due_date}</span>}</a>
              {item.app==='workouts'&&<button className="olt-quiet" onClick={()=>markRead(item)} disabled={marking!==null||error} aria-label={'Mark workout on '+item.due_date+' as read'}>{marking===item.id?'Marking…':'Mark read'}</button>}
            </li>)}</ul>
          </section>;
        })}
        {snapshot.truncated&&<p className="mt-4">Showing up to 50 items. Open the source app for the full list.</p>}
      </>}
      <p className="mt-5 text-sm">Counts refresh while this page or All apps is open. Manage optional assistant read access in <a className="underline" href="/admin/connections#mcp">Connection center</a>. This is not push delivery.</p>
    </main>
  </>;
}
