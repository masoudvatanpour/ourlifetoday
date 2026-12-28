import {useEffect,useState} from 'react';
import {supabase} from './supabase';
export const sandbox=import.meta.env.VITE_BILLING_SANDBOX==='true';

export async function billing(action,signal){
  const {data:{session}}=await supabase.auth.getSession();
  if(!session) throw Error('Sign in again');
  const r=await fetch('/api/billing',{method:'POST',signal,redirect:'error',
    headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({action,rental:new URLSearchParams(location.search).get('from')==='rentals'})});
  if(!r.ok) throw Error('Billing unavailable');
  const result=await r.json();
  if(action!=='status'){
    const host=action==='portal'?'https://billing.stripe.com':'https://checkout.stripe.com';
    if(typeof result?.url!=='string' || new URL(result.url).origin!==host)
      throw Error('Invalid Stripe destination');
  }
  return result;
}
export function usePlan(enabled){
  const [state,set]=useState(null);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    set(null);
    billing('status',controller.signal).then(data=>{
      if(!controller.signal.aborted)set(data);
    }).catch(()=>{if(!controller.signal.aborted)set({error:true});});
    return ()=>controller.abort();
  },[enabled,attempt]);
  return [state,()=>retry(n=>n+1)];
}
