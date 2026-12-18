import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { groupReminders, dueLabel } from '../lib/reminders';
import AgentPanel from '../components/AgentPanel';

// Parent-only (RequireParent route): Muse's tracked items, synced into
// Supabase by the paired worker. Nothing here is in the public repo.
export default function Reminders() {
  const [items, setItems] = useState(null); // null = loading
  const [setupPending, setSetupPending] = useState(false);

  useEffect(() => {
    let stopped = false;
    (async () => {
      if (!supabase) { setItems([]); return; }
      const { data, error } = await supabase
        .from('reminders')
        .select('slug,title,state,detail,status,attention,due_date,sort_order,updated_at')
        .order('sort_order');
      if (stopped) return;
      if (error) { setSetupPending(true); setItems([]); return; }
      setItems(data || []);
    })();
    return () => { stopped = true; };
  }, []);

  const groups = groupReminders(items || []);
  const askApp = {
    id: 'reminders',
    title: 'Reminders',
    context: (items || []).filter((i) => i.status !== 'completed')
      .map((i) => [i.title, i.state].filter(Boolean).join(' — ')).join('\n').slice(0, 1000),
    example: 'What needs my attention first?',
    actions: {},
  };

  const row = (item) => {
    const due = dueLabel(item.due_date);
    return (
      <li key={item.slug} className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold text-gray-900">{item.title}</p>
          {due && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              {due}
            </span>
          )}
        </div>
        {item.state && <p className="mt-1 text-sm text-gray-600">{item.state}</p>}
      </li>
    );
  };

  const section = (heading, list) => list.length > 0 && (
    <section className="mt-6">
      <h2 className="text-sm font-bold uppercase tracking-wide text-purple-700">{heading}</h2>
      <ul className="mt-2 space-y-2">{list.map(row)}</ul>
    </section>
  );

  return (
    <main className="min-h-screen px-4 pb-28 pt-4">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-gray-900">🔔 Reminders</h1>
          <AgentPanel app={askApp} />
        </div>
        <p className="mt-1 text-sm text-gray-500">Everything Muse is tracking for you.</p>

        {items === null && <p className="mt-8 text-gray-500">Loading…</p>}

        {items !== null && items.length === 0 && (
          <div className="mt-8 rounded-2xl bg-white p-6 text-center shadow-sm">
            <p className="text-lg font-semibold text-gray-800">No reminders synced yet</p>
            <p className="mt-1 text-sm text-gray-500">
              {setupPending
                ? 'One-time setup is still pending — see the Reminders section in the repo README.'
                : 'Once Muse is paired and syncs, your tracked items will appear here.'}
            </p>
          </div>
        )}

        {section('Waiting on you', groups.waiting)}
        {section('Upcoming', groups.upcoming)}

        {groups.completed.length > 0 && (
          <details className="mt-6">
            <summary className="cursor-pointer text-sm font-bold uppercase tracking-wide text-gray-500">
              Recently completed
            </summary>
            <ul className="mt-2 space-y-2 opacity-70">{groups.completed.map(row)}</ul>
          </details>
        )}
      </div>
    </main>
  );
}
