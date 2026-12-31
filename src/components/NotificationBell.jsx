import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';

const links = new Map([
  ['reminders',['Reminders due or overdue','/parent/reminders']],
  ['library',['Saved library items to review','/library']],
  ['benefits',['Urgent or due benefits tasks','/benefits']],
  ['rentals',['Rental reminders due','/rentals/reminders']],
  ['leases',['Leases ending within 30 days','/rentals']],
  ['workout',['Reservations to check','/workout/']],
  ['credentials',['PushPress needs attention','/admin/external-accounts']],
  ['bus',['Stopped requests','/admin/message-bus']],
]);

export default function NotificationBell({uid}) {
  const dialog=useRef(null), poll=useRef(null), generation=useRef(0);
  const [items,setItems]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const controller=startBoundedPoll({
      key:'notifications',authKey:'notifications:'+uid,policy:pollPolicies.directoryCount,
      read:async signal=>{
        const version=generation.current;
        const {data,error}=await supabase.rpc('notification_feed').abortSignal(signal);
        if(error||!Array.isArray(data))throw error||Error();
        if(!signal.aborted&&version===generation.current){
          setItems(data.filter(x=>links.has(x.category)));
          setError('');
        }
        return {};
      },
      onError:()=>setError('Couldn’t refresh alerts. Saved information may be out of date.'),
      onPause:()=>setError('Updates paused. Check your connection or try later.'),
    });
    poll.current=controller;
    controller.refresh();
    return ()=>controller.stop();
  },[uid]);
  async function mark(item,mode){
    if(busy)return;
    setBusy(true);
    generation.current++;
    try{
      const muted_until=mode==='snooze'?new Date(Date.now()+3600000).toISOString():null;
      const query=mode==='restore'
        ?supabase.from('notification_marks').delete().eq('category',item.category).eq('revision',item.revision)
        :supabase.from('notification_marks').upsert({category:item.category,revision:item.revision,muted_until},{onConflict:'owner_id,category'});
      const {error}=await query.abortSignal(AbortSignal.timeout(8000));
      if(error)throw error;
      setItems(old=>old.map(x=>x===item?{...x,seen:mode==='read',snoozed:mode==='snooze'}:x));
      setError('');
    }catch{setError('Couldn’t confirm this change. Refresh to check.');}
    finally{generation.current++;setBusy(false);}
  }
  const count=items?.filter(x=>!x.seen&&!x.snoozed).length||0;
  return <>
    <button type="button" className="directory-category relative"
      aria-label={error?'Notifications, refresh needed':`Notifications, ${count} unread groups`}
      onClick={()=>{dialog.current.showModal();poll.current?.refresh();}}>
      <Bell aria-hidden/>Notifications
      {(count>0||error)&&<span aria-hidden className="absolute top-0 right-0 rounded-full bg-red-800 text-white text-xs font-bold px-1.5">{error?'!':count}</span>}
    </button>
    <dialog ref={dialog} aria-labelledby="notification-heading" className="olt-alerts">
      <div className="flex items-center justify-between">
        <h2 id="notification-heading" className="text-xl font-bold">Notifications</h2>
        <button className="olt-quiet" aria-label="Close notifications" onClick={()=>dialog.current.close()}><X aria-hidden/></button>
      </div>
      {error&&<p role="alert">{error}</p>}
      {!items&&!error&&<p role="status">Checking…</p>}
      {items?.length===0&&<p className="py-4">Nothing needs your attention.</p>}
      {items?.map(x=><section key={x.category} className="border-t py-3">
        <a className="font-bold underline" href={links.get(x.category)[1]}>{links.get(x.category)[0]} · {x.total}</a>
        <p className="text-sm my-1">{x.snoozed?'Snoozed':x.seen?'Read':'Unread'}</p>
        <div className="flex gap-2 flex-wrap">
          <button className="olt-quiet" disabled={busy} onClick={()=>mark(x,x.seen||x.snoozed?'restore':'read')}>{x.snoozed?'Unsnooze':x.seen?'Mark unread':'Mark read'}</button>
          {!x.snoozed&&<button className="olt-quiet" disabled={busy} onClick={()=>mark(x,'snooze')}>Snooze 1 hour</button>}
        </div>
      </section>)}
      {error && <button className="olt-quiet mt-3" disabled={busy} onClick={()=>poll.current?.refresh()}>Try again</button>}
    </dialog>
  </>;
}
