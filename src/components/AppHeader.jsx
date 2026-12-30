import {useState,useEffect} from 'react';
import {useAuth} from '../lib/AuthContext';
import {isStudioOwner} from '../lib/studioOwner';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from './Brand';
import SignOut from './SignOut';

export default function AppHeader({
  title = 'Our Life Today',
  home = false,
  signOut = true,
  extra = null,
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
  const showDaybook = supported && uid && owner === uid;
  return (
    <header className="entry-bar app-header">
      <Brand title={title} home={home} />
      {(extra || showDaybook || signOut) && <div className="app-tools">
        {extra}
        {showDaybook && <a className="olt-quiet" href="/apps/#daybook" aria-label="Open Daybook" title="Daybook"><CalendarDays aria-hidden size={19}/></a>}
        {signOut && <SignOut />}
      </div>}
      <Link className="olt-quiet apps-return" to="/apps/" replace={home} reloadDocument={!home}>
        <ArrowLeft aria-hidden />Back to All Apps
      </Link>
    </header>
  );
}
