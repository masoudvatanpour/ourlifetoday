import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import IntegrationOverview from '../components/IntegrationOverview';

export default function Connections() {
  const {supabaseUser} = useAuth();
  const [access,setAccess]=useState(null);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    supabase.from('studio_access').select('user_id').abortSignal(controller.signal).maybeSingle()
      .then(({data,error})=>{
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
      <IntegrationOverview accountId={supabaseUser.id}/>
      <footer className="connection-footer"><p>Signing out keeps pairings active. Server-managed OpenAI keys are never shown here.</p><a href="/privacy/">Privacy &amp; help</a></footer>
    </main>
  </>;
}
