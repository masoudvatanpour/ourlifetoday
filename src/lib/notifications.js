import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { startBoundedPoll } from './boundedPolling';
import { updateAppBadge } from './appBadge';

export function validateNotificationSnapshot(data) {
  if(data?.schema_version!==3 || !Number.isSafeInteger(data.notification_count) ||
    data.notification_count<0 || !Number.isSafeInteger(data.attention_count) ||
    data.attention_count<0 || data.attention_count>data.notification_count ||
    !Array.isArray(data.apps) || !Array.isArray(data.items) || data.items.length>50 ||
    !Number.isFinite(Date.parse(data.generated_at)) || typeof data.partial!=='boolean') {
    throw Error('Invalid notification snapshot');
  }
  return data;
}

// Reads only the signed-in user's projection; no tokens or payload persisted.
export function useNotifications(userId) {
  const [result,setResult]=useState({userId:null,snapshot:null,error:false});
  const poller=useRef(null);
  useEffect(()=>{
    if(!userId || !supabase)return;
    let active=true;
    const degrade=()=>{if(active){setResult(prev=>({userId,snapshot:prev.userId===userId?prev.snapshot:null,error:true}));updateAppBadge(null);}};
    poller.current=startBoundedPoll({
      key:'notification-snapshot',authKey:'notification-snapshot:'+userId,
      policy:{interval:60000,cap:240},
      read:async signal=>{
        const {data:{session}}=await supabase.auth.getSession();
        if(session?.user.id!==userId)throw Object.assign(Error('Session changed'),{status:401});
        const {data,error}=await supabase.rpc('notification_snapshot').abortSignal(signal);
        if(error)throw error;
        const snapshot=validateNotificationSnapshot(data);
        const {data:{session:current}}=await supabase.auth.getSession();
        if(current?.user.id!==userId)throw Object.assign(Error('Session changed'),{status:401});
        if(!active||signal.aborted)return;
        setResult({userId,snapshot,error:false});
        updateAppBadge(snapshot.partial?null:snapshot.notification_count);
        return {empty:snapshot.notification_count===0};
      },
      onError:degrade,onPause:degrade,
    });
    const pull=event=>{event.preventDefault();poller.current?.refresh();};
    window.addEventListener('olt-pull-refresh',pull);
    return()=>{active=false;poller.current?.stop();poller.current=null;window.removeEventListener('olt-pull-refresh',pull);};
  },[userId]);
  const state=result.userId===userId?result:{snapshot:null,error:false};
  return {...state,refresh:()=>poller.current?.refresh()};
}
