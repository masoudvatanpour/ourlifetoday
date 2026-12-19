import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { today } from './dateUtils';
import { updateAppBadge } from './appBadge';

// Both the directory and optional installed-app badge use the same account-bound API.
export async function fetchNotificationSnapshot(userId, signal) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session || session.user.id !== userId) throw Error('Session changed');
  const response = await fetch('/api/notifications', {
    method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({p_today:today()}),cache:'no-store',redirect:'error',signal,
  });
  if (!response.ok) throw Error('Notification source unavailable');
  const data=await response.json();
  if (data?.schema_version!==2 || !Number.isSafeInteger(data.notification_count)) throw Error('Invalid notification feed');
  // If a different account signed in while the request was running, never
  // render the previous account's count or apply it to the app icon.
  const {data:{session:current}}=await supabase.auth.getSession();
  if (current?.user.id!==userId) throw Error('Session changed');
  return data;
}

export async function refreshInstalledNotificationBadge(userId) {
  if (!userId || typeof globalThis.navigator?.setAppBadge!=='function') return;
  try {
    const data=await fetchNotificationSnapshot(userId);
    updateAppBadge(data.partial?null:data.notification_count);
  } catch { /* The in-app badge refreshes when the directory is opened. */ }
}

// Re-read on focus/visibility and once per minute while the page is visible.
// Every result is tied to the caller's session; errors are not "zero alerts".
export function useNotifications(userId) {
  const [result, setResult] = useState({ userId: null, snapshot: null, error: false });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    let pending = false;
    const controller = new AbortController();
    async function load() {
      if (pending || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const data=await fetchNotificationSnapshot(userId,controller.signal);
        if (active) {
          setResult({userId,snapshot:data,error:false});
          updateAppBadge(data.partial ? null : data.notification_count);
        }
      } catch {
        if (active) { setResult({ userId, snapshot: null, error: true }); updateAppBadge(null); }
      } finally { pending = false; }
    }
    load();
    const timer = setInterval(load, 60_000);
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('focus', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [userId, revision]);
  return { ...(result.userId === userId ? result : { snapshot: null, error: false }),
    refresh: () => setRevision(n => n + 1) };
}
