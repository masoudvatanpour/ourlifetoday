import { useState, useEffect, useRef } from 'react';
import { ArrowUpRight, RefreshCw, X, Plus, Sunrise } from 'lucide-react';
import { supabase as db } from '../lib/supabase';
import { isStudioOwner } from '../lib/studioOwner';
import { counterToday, counterLabel, counterDayOffset } from '../lib/counters';
import { drafts, saveDraft, sources, agenda, links } from '../lib/daybook';
import './daybook.css';

const short = (date) =>
  new Date(date + 'T12:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.slice(0, 4) === counterToday().slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  });
const dateHint = (item, day) =>
  [
    item.urgent ? 'Urgent' : '',
    item.date && item.date < day ? 'Overdue' : '',
    item.waiting ? 'Waiting' : '',
    item.stale ? 'Open 7+ days' : '',
    !item.date
      ? 'No date'
      : item.date === day
        ? 'Today'
        : item.date === counterDayOffset(day, 1)
          ? 'Tomorrow'
          : short(item.date),
  ]
    .filter(Boolean)
    .join(' · ');

function Review({ rows, setRows, properties, day }) {
  return rows.map((row, index) => {
    const change = (patch) =>
      setRows((all) => all.map((item) => (item === row ? { ...row, ...patch } : item)));
    const rental = row.target === 'Rentals';
    return (
      <div className="db-row" key={index}>
        <select
          aria-label="Destination"
          value={row.target}
          onChange={(e) => change({ target: e.target.value })}
        >
          <option>Reminders</option>
          <option>Shopping</option>
          <option value="Rentals">Rental Brain</option>
        </select>
        <button
          type="button"
          aria-label={'Remove item ' + (index + 1)}
          onClick={() => setRows(rows.filter((item) => item !== row))}
        >
          <X aria-hidden size={18} />
        </button>
        <input
          className="db-wide"
          aria-label="Item"
          required
          pattern=".*\S.*"
          value={row.title}
          onChange={(e) => change({ title: e.target.value })}
        />
        {rental && (
          <>
            <select
              className="db-wide"
              aria-label="Property"
              required
              value={row.property_id}
              onChange={(e) => change({ property_id: e.target.value })}
            >
              <option value="">Choose property</option>
              {properties?.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.address}
                </option>
              ))}
            </select>
            {!properties?.length && <a href="/rentals">Check properties in Rental Brain</a>}
            <select
              aria-label="Rental entry type"
              value={row.kind}
              onChange={(e) => change({ kind: e.target.value, date: row.date || day })}
            >
              <option>Reminder</option>
              <option>Expense</option>
              <option>Maintenance</option>
            </select>
            {row.kind !== 'Reminder' && (
              <label>
                Amount ($)
                <input
                  type="number"
                  min=".01"
                  max="999999999999.99"
                  step=".01"
                  required
                  value={row.amount}
                  onChange={(e) => change({ amount: e.target.value })}
                />
              </label>
            )}
          </>
        )}
        {row.target !== 'Shopping' && (
          <label>
            {rental && row.kind !== 'Reminder' ? 'Entry date' : 'Due date'}
            <input
              type="date"
              value={row.date}
              required={rental}
              onChange={(e) => change({ date: e.target.value })}
            />
          </label>
        )}
      </div>
    );
  });
}

export default function Daybook({ uid, close }) {
  const dialog = useRef(),
    pending = useRef(),
    busy = useRef(false);
  const [input, type] = useState(''),
    [rows, setRows] = useState([]),
    [saving, setSaving] = useState(false);
  const [history, record] = useState([]),
    [message, say] = useState(''),
    [version, reload] = useState(0);
  const [snapshot, show] = useState(null),
    [online, connect] = useState(navigator.onLine);
  const [day, setDay] = useState(counterToday);
  const refresh = () => {
    setDay(counterToday());
    reload((v) => v + 1);
  };
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    const update = () => {
      connect(navigator.onLine);
      setDay(counterToday());
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      el.close();
      pending.current?.abort();
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    show(null);
    async function load() {
      if (!(await isStudioOwner(uid, signal))) throw Error();
      const data = {},
        failed = [];
      await Promise.all(
        Object.entries(sources(db, day, uid, signal)).map(async ([name, read]) => {
          try {
            data[name] = await read();
          } catch {
            failed.push(name);
          }
        }),
      );
      if (!controller.signal.aborted)
        show({
          data,
          failed,
          time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        });
    }
    load().catch(() => {
      if (!controller.signal.aborted) show({ error: true });
    });
    return () => controller.abort();
  }, [uid, version, day]);
  function dismiss() {
    if (
      !busy.current &&
      (!(input.trim() || rows.length) || window.confirm('Discard this unsaved capture?'))
    )
      close();
  }
  async function save(e) {
    e.preventDefault();
    if (busy.current || !rows.length) return;
    busy.current = true;
    setSaving(true);
    say('');
    const controller = (pending.current = new AbortController());
    const remaining = [...rows];
    try {
      while (remaining.length) {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
        const row = remaining[0];
        const {
          data: { session },
        } = await db.auth.getSession();
        if (session?.user.id !== uid || !(await isStudioOwner(uid, signal))) throw Error();
        const result = await saveDraft(db, row, signal);
        record((prev) => [result + ' · ' + row.target + ' · ' + row.title, ...prev].slice(0, 20));
        remaining.shift();
      }
      say('Review complete.');
    } catch {
      say(
        'Stopped at the first unconfirmed item. Check its title, date and destination before retrying.',
      );
    } finally {
      busy.current = false;
      setSaving(false);
      type('');
      setRows([...remaining]);
      refresh();
    }
  }
  const data = snapshot?.data;
  const groups = data ? agenda(data, day) : {};
  const shopping = data?.Shopping;
  return (
    <dialog
      className="daybook"
      aria-labelledby="db-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="db-head">
        <Sunrise aria-hidden />
        <h2 id="db-title">Daybook</h2>
        <button
          aria-label="Refresh briefing"
          disabled={saving || !snapshot || !online}
          onClick={refresh}
        >
          <RefreshCw aria-hidden size={18} />
        </button>
        <button aria-label="Close Daybook" disabled={saving} onClick={dismiss}>
          <X aria-hidden />
        </button>
      </div>
      <div className="db-body">
        <strong>{counterLabel(day)}</strong>
        <small role="status">
          {!online
            ? 'Offline · check again when connected'
            : !snapshot
              ? 'Checking your apps…'
              : snapshot.error
                ? 'Couldn’t verify access. Try refreshing.'
                : 'Checked ' + snapshot.time}
        </small>
        {!!snapshot?.failed?.length && (
          <p role="alert">Unavailable · {snapshot.failed.join(', ')}. Refresh to retry.</p>
        )}
        {data && Object.values(data).some((list) => list.length > 100) && (
          <p>Showing up to 101 records per source. Open the app for more.</p>
        )}
        <form onSubmit={save} autoComplete="off">
          <fieldset disabled={saving}>
            {!rows.length ? (
              <>
                <label>
                  Quick capture
                  <textarea
                    rows="3"
                    maxLength={2400}
                    placeholder="Call the plumber tomorrow, buy milk and eggs, and log a $75 rental repair."
                    value={input}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <div className="db-actions">
                  <small>
                    Type or use keyboard dictation.
                    <br />
                    One line per task also works.
                  </small>
                  <button
                    type="button"
                    className="db-save"
                    disabled={!input.trim()}
                    onClick={() => {
                      const next = drafts(input);
                      if (!next.length || next.length > 20) return say('Enter 1–20 items.');
                      say('');
                      setRows(next);
                    }}
                  >
                    Review
                  </button>
                </div>
              </>
            ) : (
              <>
                <strong>
                  Review {rows.length} {rows.length === 1 ? 'item' : 'items'}
                </strong>
                {input && <p>{input}</p>}
                <Review {...{ rows, setRows, properties: data?.Properties, day }} />
                <div className="db-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setRows([]);
                      say('');
                    }}
                  >
                    {input ? 'Back' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    aria-label="Add item"
                    disabled={rows.length >= 20}
                    onClick={() => setRows([...rows, { ...drafts('Task', day)[0], title: '' }])}
                  >
                    <Plus aria-hidden />
                  </button>
                  <button type="submit" disabled={!online || !data} className="db-save">
                    {saving ? 'Saving…' : 'Confirm all'}
                  </button>
                </div>
              </>
            )}
          </fieldset>
          <div role="status">{message}</div>
          {!!history.length && (
            <details open>
              <summary>Activity this session</summary>
              {history.map((line, i) => (
                <small key={i}>{line}</small>
              ))}
            </details>
          )}
        </form>
        {Object.entries(groups).map(
          ([name, list]) =>
            list.length > 0 && (
              <section key={name}>
                <h3 data-urgent={name === 'Needs attention' ? true : undefined}>
                  {name} · {list.length}
                </h3>
                {list.map((item, i) => (
                  <a key={i} href={item.href}>
                    <span>
                      <small>
                        {item.source} · {dateHint(item, day)}
                      </small>
                      {item.title}
                      {item.warning && <small>{item.warning}</small>}
                    </span>
                    <ArrowUpRight aria-hidden size={18} />
                  </a>
                ))}
              </section>
            ),
        )}
        {data && !snapshot.failed.length && !Object.values(groups).flat().length && (
          <p>No open tasks or plans listed.</p>
        )}
        {!!shopping?.length && (
          <a href={links.Shopping}>
            <span>
              <small>Shopping · {shopping.length} open</small>
              {shopping
                .slice(0, 4)
                .map((i) => i.title)
                .join(', ')}
              {shopping.length > 4 ? '…' : ''}
            </span>
            <ArrowUpRight aria-hidden size={18} />
          </a>
        )}
      </div>
    </dialog>
  );
}
