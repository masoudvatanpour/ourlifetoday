import PushPressExecutor from '../components/PushPressExecutor';
import { Consent, DelegatedAccess } from "../components/DelegatedAccess";
import { pendingConsent } from "../lib/authorization";
import BusHealth from '../components/BusHealth';
import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import ManagedConnections from '../components/ManagedConnections';
import StudioTeam from '../components/StudioTeam';
import IntegrationOverview from '../components/IntegrationOverview';
import AdminCli from '../components/AdminCli';

export default function Connections() {
  const {supabaseUser} = useAuth();
  const [request]=useState(pendingConsent);
  const [owner,setOwner]=useState(false);
  const [access,setAccess]=useState(null);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    supabase.from('studio_access').select('user_id,studio_role').abortSignal(controller.signal).maybeSingle()
      .then(({data,error})=>{
        if (!controller.signal.aborted) setOwner(data?.studio_role==='owner');
        if (!controller.signal.aborted) setAccess(error?'error':data?.user_id===supabaseUser.id?'allowed':'denied');
      }).catch(()=>{if(!controller.signal.aborted)setAccess('error');});
    return ()=>controller.abort();
  },[supabaseUser.id,revision]);
  if (access!=='allowed') return <>
    <AppHeader title="Connection center" />
    <main className="content" role="status">
      {access===null?'Opening…':access==='error'?<><p>Couldn’t check access.</p><button className="olt-quiet" onClick={()=>{setAccess(null);setRevision(r=>r+1);}}>Try again</button></>:'This app is unavailable for this account.'}
    </main>
  </>;
  if(owner && request) return <main className="content connection-center"><Consent request={request} user={supabaseUser}/></main>;
  return <>
    <AppHeader title="Connection center" />
    <main className="content connection-center">
      <header className="page-head"><h1>Connection Center</h1></header>
      {owner ? <>
        <StudioTeam accountId={supabaseUser.id}/>
        <BusHealth key={supabaseUser.id}/>
        <PushPressExecutor key={"pp-"+supabaseUser.id}/>
        <AdminCli/>
        <DelegatedAccess/>
        <IntegrationOverview owner accountId={supabaseUser.id}/>
      </> : <ManagedConnections member={supabaseUser.id}/>}
    </main>
  </>;
}
