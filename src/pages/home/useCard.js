import { useState, useRef, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { openStudioFile } from '../../lib/studio';
import { startBoundedPoll } from '../../lib/boundedPolling';
import { changeRow, readCard } from './data';

export function useCard(id, { uid, day, city, studio }) {
  const [state, set] = useState({});
  const ref = useRef();
  const identity = [id, uid, day, city, studio].join(':');
  useEffect(() => {
    if (!id) {
      set({});
      return;
    }
    const ctl = { version: 0, busy: false, active: true };
    ref.current = ctl;
    function update(patch) {
      if (ctl.active)
        set((prev) => ({ ...(prev.identity === identity ? prev : {}), identity, ...patch }));
    }
    const gate = ['access', 'training', 'catalog'].includes(id);
    const policy = id === 'weather' ? { interval: 1800000, cap: 64 } : { interval: 300000, cap: 320 };
    const poll = startBoundedPoll({
      key: 'home-' + id,
      policy,
      async read(signal) {
        if (ctl.busy) return;
        const version = ctl.version;
        const data = await readCard(id, {
          uid,
          day,
          city,
          studio,
          signal,
          db: supabase,
          catalog: openStudioFile,
        });
        if (!signal.aborted && version === ctl.version) update({ data, error: null, failed: false });
      },
      onError(_, kind) {
        update({
          error: kind === 'auth' ? 'Check your sign-in.' : 'Update unavailable.',
          ...(gate || kind === 'auth' ? { data: undefined } : {}),
        });
      },
      onPause() {
        update({
          error: navigator.onLine ? 'Updates paused.' : 'Offline.',
          ...(gate ? { data: undefined } : {}),
        });
      },
    });
    ctl.refresh = poll.refresh;
    const pull = (e) => {
      e.preventDefault();
      poll.refresh();
    };
    window.addEventListener('olt-pull-refresh', pull);
    return () => {
      ctl.active = false;
      poll.stop();
      window.removeEventListener('olt-pull-refresh', pull);
    };
  }, [identity]);
  async function act(row, delta) {
    const ctl = ref.current;
    if (!ctl?.active || ctl.busy || state.failed || !navigator.onLine) return;
    ctl.busy = true;
    ctl.version++;
    set((prev) => ({ ...prev, busy: true }));
    try {
      const replacement = await changeRow(supabase, id, row, delta, AbortSignal.timeout(12000));
      if (ctl.active)
        set((prev) => ({
          ...prev,
          data: prev.data?.flatMap((item) =>
            item === row ? (replacement ? [replacement] : []) : [item],
          ),
        }));
    } catch {
      if (ctl.active)
        set((prev) => ({
          ...prev,
          failed: true,
          error: 'Change unconfirmed. Check again before retrying.',
        }));
    } finally {
      ctl.busy = false;
      if (ctl.active) set((prev) => ({ ...prev, busy: false }));
    }
  }
  return { ...(state.identity === identity ? state : {}), act, retry: () => ref.current?.refresh() };
}
