import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { today } from './dateUtils';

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
        const { data, error } = await supabase.rpc('notification_snapshot', { p_today: today() })
          .abortSignal(controller.signal);
        if (active) setResult({ userId, snapshot: error ? null : data, error: Boolean(error || !data) });
      } catch {
        if (active) setResult({ userId, snapshot: null, error: true });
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
