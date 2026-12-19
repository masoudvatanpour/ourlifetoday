import { useMemo, useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { refreshInstalledNotificationBadge } from '../lib/notifications';
import { getKids, getSchoolItems, generateId } from '../lib/storage';
import { saveSchoolItem, deleteSchoolItem } from '../lib/db';
import { SCHOOL_KINDS, kindIcon, itemsForDate, upcomingItems } from '../lib/schoolWeek';
import { today, getWeekDates, addDays, formatShort, getDayName, isToday } from '../lib/dateUtils';

const QUICK_ADD = [
  { kind: 'form', title: 'Form due: ' },
  { kind: 'outfit', title: 'Outfit: ' },
  { kind: 'lunch', title: 'Packed lunch' },
  { kind: 'pickup', title: 'Pickup ' },
  { kind: 'class', title: '', repeatsWeekly: true },
  { kind: 'dismissal', title: 'Early dismissal ' },
];

export default function SchoolWeek() {
  const {supabaseUser}=useAuth();
  const kids = getKids();
  const [items, setItems] = useState(() => getSchoolItems());
  const [weekAnchor, setWeekAnchor] = useState(() => today());
  const [form, setForm] = useState({
    title: '', detail: '', date: today(), kidId: '', kind: 'note', repeatsWeekly: false,
  });
  const [message, setMessage] = useState('');

  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);
  const comingUp = useMemo(() => upcomingItems(items, today(), 5), [items]);
  const kidName = (kidId) => kids.find((k) => k.id === kidId);

  const [busy, setBusy] = useState(false);
  async function commit(action) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try { await action(); void refreshInstalledNotificationBadge(supabaseUser?.id); }
    catch { setMessage('Could not save the change. Check your connection and try again.'); }
    finally { setBusy(false); }
  }

  const refresh = () => setItems(getSchoolItems());

  const addItem = async (event) => {
    event.preventDefault();
    const title = form.title.trim();
    if (!title || !form.date) {
      setMessage('Give it a title and a date.');
      return;
    }
    await saveSchoolItem({
      id: generateId(),
      kidId: form.kidId || null,
      date: form.date,
      kind: form.kind,
      title,
      detail: form.detail.trim(),
      repeatsWeekly: form.repeatsWeekly,
      done: false,
    });
    setForm({ ...form, title: '', detail: '' });
    setMessage('');
    refresh();
  };

  const toggleDone = async (item) => {
    await saveSchoolItem({ ...item, done: !item.done });
    refresh();
  };

  const removeItem = async (item) => {
    await deleteSchoolItem(item.id);
    refresh();
  };

  const quickAdd = (chip) => {
    setForm({
      ...form,
      kind: chip.kind,
      title: chip.title,
      repeatsWeekly: !!chip.repeatsWeekly,
    });
    document.getElementById('school-title')?.focus();
  };

  const itemRow = (item) => {
    const kid = item.kidId ? kidName(item.kidId) : null;
    return (
      <li key={item.id} className="flex items-start gap-2 py-1.5">
        {!item.repeatsWeekly ? (
          <input
            type="checkbox"
            checked={item.done}
            disabled={busy} onChange={() => commit(() => toggleDone(item))}
            aria-label={`Mark done: ${item.title}`}
            className="mt-1 h-5 w-5 shrink-0 accent-emerald-700"
          />
        ) : (
          <span aria-hidden="true" className="mt-0.5 w-5 shrink-0 text-center text-sm">↻</span>
        )}
        <span aria-hidden="true">{kindIcon(item.kind)}</span>
        <span className={`flex-1 ${item.done ? 'text-gray-400 line-through' : ''}`}>
          {item.title}
          {item.detail && <span className="block text-sm text-gray-500">{item.detail}</span>}
        </span>
        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
          {kid ? `${kid.avatar} ${kid.name}` : 'Everyone'}
        </span>
        <button
          type="button"
          disabled={busy} onClick={() => commit(() => removeItem(item))}
          aria-label={`Delete: ${item.title}`}
          className="shrink-0 px-1 text-gray-400 hover:text-red-600"
        >
          ✕
        </button>
      </li>
    );
  };

  return (
    <>
      <header className="page-head">
        <div><h1>School week</h1><p>Forms, outfits, lunches and pickups</p></div>
        <a className="primary school-shortcut" href="#add-school">Add item</a>
      </header>

      <div className="school-layout">
        <div className="space-y-4">
          {comingUp.length > 0 && (
            <section className="rounded-2xl bg-white p-4 shadow-sm" aria-label="Coming up">
              <h2 className="font-black text-gray-800">Coming up</h2>
              <ul className="mt-1 divide-y divide-gray-100">
                {comingUp.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 py-1.5">
                    <span aria-hidden="true">{kindIcon(item.kind)}</span>
                    <span className="flex-1">
                      {item.title}
                      {item.kidId && kidName(item.kidId) && (
                        <span className="text-gray-500"> · {kidName(item.kidId).name}</span>
                      )}
                    </span>
                    <span className={`text-sm font-semibold ${item.overdue ? 'text-red-600' : 'text-gray-500'}`}>
                      {item.overdue ? `Overdue · ${formatShort(item.date)}`
                        : item.date === today() ? 'Today' : formatShort(item.date)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setWeekAnchor(addDays(weekDates[0], -7))}
              className="rounded-xl bg-white px-2 py-2 font-semibold shadow-sm"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => setWeekAnchor(today())}
              className="rounded-xl bg-emerald-700 px-3 py-2 font-semibold text-white shadow-sm"
            >
              This week
            </button>
            <button
              type="button"
              onClick={() => setWeekAnchor(addDays(weekDates[0], 7))}
              className="rounded-xl bg-white px-2 py-2 font-semibold shadow-sm"
            >
              Next →
            </button>
          </div>
          <p className="text-center text-sm font-semibold text-gray-500">
            Week of {formatShort(weekDates[0])} – {formatShort(weekDates[6])}
          </p>

          {weekDates.map((dateStr) => {
            const dayItems = itemsForDate(items, dateStr);
            const past = dateStr < today();
            return (
              <section
                key={dateStr}
                aria-label={`${getDayName(dateStr)} ${formatShort(dateStr)}`}
                className={`rounded-2xl bg-white p-4 shadow-sm ${isToday(dateStr) ? 'ring-2 ring-emerald-500' : ''} ${past ? 'bg-gray-50' : ''}`}
              >
                <h2 className="font-black text-gray-800">
                  {getDayName(dateStr)} <span className="font-semibold text-gray-400">{formatShort(dateStr)}</span>
                  {isToday(dateStr) && <span className="ml-2 rounded-full bg-emerald-700 px-2 py-0.5 text-xs text-white">Today</span>}
                </h2>
                {dayItems.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-400">Nothing on the board.</p>
                ) : (
                  <ul className="mt-1 divide-y divide-gray-100">{dayItems.map(itemRow)}</ul>
                )}
              </section>
            );
          })}

        </div>
        <section className="panel p-5" aria-label="Add to the board">
          <h2 id="add-school">Add to the board</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_ADD.map((chip) => (
              <button
                key={chip.kind}
                type="button"
                onClick={() => quickAdd(chip)}
                className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700"
              >
                {kindIcon(chip.kind)} {SCHOOL_KINDS.find((k) => k.kind === chip.kind).label}
              </button>
            ))}
          </div>
          <form onSubmit={event => { event.preventDefault(); commit(() => addItem(event)); }} className="mt-3 space-y-3">
            <input
              id="school-title" aria-label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="What's happening? e.g. Book exchange book due"
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5"
            />
            <input
              aria-label="Details" value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
              placeholder="Detail (optional) — e.g. wrapped, in backpack"
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold text-gray-600">
                Date
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal"
                />
              </label>
              <label className="text-sm font-semibold text-gray-600">
                Who
                <select
                  value={form.kidId}
                  onChange={(e) => setForm({ ...form, kidId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal"
                >
                  <option value="">Everyone</option>
                  {kids.map((kid) => (
                    <option key={kid.id} value={kid.id}>{kid.avatar} {kid.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-gray-600">
                Kind
                <select
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal"
                >
                  {SCHOOL_KINDS.map(({ kind, icon, label }) => (
                    <option key={kind} value={kind}>{icon} {label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-end gap-2 pb-2.5 text-sm font-semibold text-gray-600">
                <input
                  type="checkbox"
                  checked={form.repeatsWeekly}
                  onChange={(e) => setForm({ ...form, repeatsWeekly: e.target.checked })}
                  className="h-5 w-5 accent-emerald-700"
                />
                Repeats weekly
              </label>
            </div>
            {message && <p role="alert" className="text-sm font-semibold text-red-600">{message}</p>}
            <button
              type="submit" disabled={busy}
              className="w-full rounded-xl bg-emerald-700 py-3 font-black text-white"
            >
              Add item
            </button>
            <p className="text-xs text-gray-400">
              Tip: add pickups and classes once with “Repeats weekly” and they
              show up every week. One-off items get a checkbox to tick off.
            </p>
          </form>
        </section>
      </div>
    </>
  );
}
