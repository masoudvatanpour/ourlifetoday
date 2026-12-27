import {useState,useEffect} from 'react';
import {useAuth} from '../lib/AuthContext';
import {isStudioOwner} from '../lib/studioOwner';
import {CalendarDays} from 'lucide-react';
import { ArrowLeft } from 'lucide-react';
import { Brand } from './Brand';
import SignOut from './SignOut';

export default function AppHeader({
  title = 'Our Life Today',
  backHref = '/apps/',
  backLabel = 'All apps',
  signOut = true,
  extra = null,
  brand = true,
}) {
  const uid=useAuth()?.supabaseUser?.id;
  const [owner,setOwner]=useState(null);
  const supported=['Rental Brain','Reminders','Benefits Hub','Shopping list','Library Tracker','Counters'].includes(title);
  useEffect(()=>{
    if(!uid||!supported) return;
    const controller=new AbortController();
    isStudioOwner(uid,controller.signal).then(ok=>{
      if(!controller.signal.aborted) setOwner(ok?uid:null);
    }).catch(()=>{});
    return ()=>controller.abort();
  },[uid,supported]);
  return (
    <header className="entry-bar">
      {brand ? <Brand title={title} /> : <span />}
      <div className="flex items-center gap-2">
        {extra}
        {supported && uid && owner===uid && <a className="olt-quiet" href="/apps/#daybook" aria-label="Open Daybook" title="Daybook"><CalendarDays aria-hidden size={19}/></a>}
        <a className="olt-quiet" href={backHref}><ArrowLeft aria-hidden />{backLabel}</a>
        {signOut && <SignOut />}
      </div>
    </header>
  );
}
