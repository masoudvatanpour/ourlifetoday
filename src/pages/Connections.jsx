import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import StudioTeam from '../components/StudioTeam';
import IntegrationOverview from '../components/IntegrationOverview';

export default function Connections() {
  const {supabaseUser} = useAuth();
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
  return <>
    <AppHeader title="Connection center" />
    <main className="content connection-center">
      <header className="page-head"><div><h1>Connection center</h1><p>Access, usage and expiry for your agents and devices.</p></div></header>
       {owner ? <StudioTeam accountId={supabaseUser.id}/> :
        <p className="panel p-4">Builder admin · These connections use your account. Only the owner can publish gym updates.</p>}
      <IntegrationOverview owner={owner} accountId={supabaseUser.id}/>
      <footer className="connection-footer"><p>Signing out keeps pairings active. Server-managed OpenAI keys are never shown here.</p><a href="/privacy/">Privacy &amp; help</a></footer>
    </main>
  </>;
}
