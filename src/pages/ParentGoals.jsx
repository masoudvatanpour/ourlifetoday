import { useLocation } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Editor from '../components/Editor';
import { useState } from 'react';
import { getKids, getGoals, getRewards, generateId } from '../lib/storage';
import { getProgress } from '../lib/progress';
import { today } from '../lib/dateUtils';
import { saveGoal, deleteGoal } from '../lib/db';
import { GOAL_ICONS, GOAL_CATEGORIES, CATEGORY_COLORS } from '../lib/themes';
import { DAY_LABELS, ALL_DAYS, daysLabel } from '../lib/goalsBoard';

const BLANK_GOAL = { title: '', icon: '⭐', category: 'chore', active: true, daysOfWeek: ALL_DAYS, oneOffDate: null };

export default function ParentGoals() {
  const { state } = useLocation();
  const kids = getKids();
  const [selectedKidId, setSelectedKidId] = useState(kids.find(k => k.id === state?.kidId)?.id || kids[0]?.id || null);
  const [goals, setGoals] = useState(() => getGoals(selectedKidId));
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK_GOAL);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const commit = async (action, close = false) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      if (close) setEditing(null);
      reload();
    } catch {
      setError('Could not confirm the change. Check your connection before trying again.');
    } finally {
      setBusy(false);
    }
  };

  const reload = (kidId = selectedKidId) => setGoals(getGoals(kidId));

  const switchKid = (id) => { setSelectedKidId(id); setError(''); reload(id); setEditing(null); };

  const startAdd = () => { setEditing('new'); setForm({ ...BLANK_GOAL, kidId: selectedKidId }); setError(''); };
  const startEdit = (goal) => { setEditing(goal.id); setForm({ ...goal, daysOfWeek: Array.isArray(goal.daysOfWeek) ? goal.daysOfWeek : ALL_DAYS }); setError(''); };

  const handleSave = () => {
    if (!form.title.trim()) { setError('Title is required'); return; }
    const id = editing === 'new' ? generateId() : editing;
    const order = editing === 'new' ? goals.length : form.order;
    void commit(() => saveGoal({ ...form, id, kidId: selectedKidId, title: form.title.trim(), order }), true);
  };

  const toggleActive = (goal) => {
    void commit(() => saveGoal({ ...goal, active: !goal.active }));
  };

  const handleDelete = (goalId) => {
    if (!confirm('Delete this goal and all its history?')) return;
    void commit(() => deleteGoal(goalId));
  };

  const activeGoals = goals.filter((g) => g.active).sort((a, b) => a.order - b.order);
  const inactiveGoals = goals.filter((g) => !g.active).sort((a, b) => a.order - b.order);

  return (
    <>
      <header className="page-head">
        <h1>Manage goals</h1>
        {selectedKidId && <button className="primary" disabled={busy} onClick={startAdd}>
          <Plus size={18} />Add goal
        </button>}
      </header>

      {!editing && error && <p role="alert" className="mx-4 mt-3 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}

      {/* Kid tabs */}
      <div className="flex gap-2 pt-2 overflow-x-auto pb-1">
        {kids.map((kid) => {
          const active = kid.id === selectedKidId;
          return (
            <button
              key={kid.id}
              aria-pressed={active} disabled={busy} onClick={() => switchKid(kid.id)}
              className={`flex items-center gap-2 min-h-11 px-4 py-2 rounded-full font-bold text-sm flex-shrink-0 transition-all ${
                active ? 'bg-emerald-800 text-white' : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              <span>{kid.avatar}</span>
              <span>{kid.name}</span>
            </button>
          );
        })}
      </div>

      <div className="pt-2 space-y-3">
        <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Active ({activeGoals.length})</h3>
        {activeGoals.map((goal) => (
          <GoalRow busy={busy} key={goal.id} goal={goal} onEdit={() => startEdit(goal)} onToggle={() => toggleActive(goal)} onDelete={() => handleDelete(goal.id)} />
        ))}

        {inactiveGoals.length > 0 && (
          <>
            <h3 className="font-bold text-gray-500 text-sm uppercase tracking-wide pt-2">Paused ({inactiveGoals.length})</h3>
            {inactiveGoals.map((goal) => (
              <GoalRow busy={busy} key={goal.id} goal={goal} inactive onEdit={() => startEdit(goal)} onToggle={() => toggleActive(goal)} onDelete={() => handleDelete(goal.id)} />
            ))}
          </>
        )}

        {goals.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-5xl mb-3">📋</p>
            <p className="font-medium">{selectedKidId ? 'No goals yet. Add one to get started!' : 'Add a kid before creating goals.'}</p>
          </div>
        )}
      </div>

      {/* Progress/trends at bottom, per kid */}
      <section className="pt-6 space-y-3" aria-label="Progress">
        <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Progress</h3>
        {kids.map((kid) => {
          const { days } = getProgress(kid.id, today(), 7);
          const t = days.at(-1);
          const rewards = getRewards(kid.id);
          const stars = rewards.filter((r) => r.type === 'star').length;
          const trophies = rewards.filter((r) => r.type === 'trophy').length;
          return (
            <article key={kid.id} className="panel p-4">
              <div className="flex justify-between items-center">
                <strong>{kid.avatar} {kid.name}</strong>
                <span className="text-sm text-gray-600">Today {t.completed}/{t.total} · ⭐ {stars} · 🏆 {trophies}</span>
              </div>
              <div className="flex items-end gap-1 mt-3" aria-hidden>
                {days.map((d, i) => (
                  <span key={i} title={d.date} style={{flex:1,height:`${8+Math.round((d.rate||0)*36)}px`,borderRadius:4,background:d.rate>=1?'#2e7d32':d.rate>0?'#a5d6a7':'#e5e0d5'}} />
                ))}
              </div>
            </article>
          );
        })}
      </section>

      {/* Edit/Add modal */}
      {editing && (
        <Editor title={editing === 'new' ? 'Add Goal' : 'Edit Goal'} error={error} busy={busy}
          onSave={handleSave} onCancel={() => { setEditing(null); setError(''); }}>
          <div>
            <label htmlFor="edit-Goal" className="text-sm font-bold text-gray-700 mb-1 block">Goal name</label>
            <input id="edit-Goal"
              className="w-full border-2 border-gray-200 rounded-xl p-3 text-lg font-semibold focus:border-gray-400 outline-none"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Brush teeth"
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 block">Icon</label>
            <div className="icon-options">
              {GOAL_ICONS.map((icon) => (
                <button
                  key={icon} aria-pressed={form.icon === icon}
                  onClick={() => setForm((f) => ({ ...f, icon }))}
                  className={`text-3xl min-h-11 min-w-11 p-1 rounded-xl ${form.icon === icon ? 'bg-gray-200 ring-2 ring-gray-400' : ''}`}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 block">Category</label>
            <div className="flex flex-wrap gap-2">
              {GOAL_CATEGORIES.map((cat) => (
                <button
                  key={cat} aria-pressed={form.category === cat}
                  onClick={() => setForm((f) => ({ ...f, category: cat }))}
                  className={`min-h-11 px-3 py-1.5 rounded-full text-sm font-semibold capitalize transition-all ${
                    form.category === cat ? 'ring-2 ring-offset-1 ring-gray-500 ' : 'opacity-70'
                  } ${CATEGORY_COLORS[cat]}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 block">Days (default schedule)</label>
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((label, day) => {
                const on = (form.daysOfWeek || ALL_DAYS).includes(day);
                return (
                  <button key={label} type="button" aria-pressed={on}
                    onClick={() => setForm((f) => {
                      const days = Array.isArray(f.daysOfWeek) ? f.daysOfWeek : ALL_DAYS;
                      return { ...f, daysOfWeek: on ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b) };
                    })}
                    className={`min-h-11 px-3 py-1.5 rounded-full text-sm font-semibold ${on ? 'bg-emerald-800 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-gray-500 mt-2">Today’s board shows this goal only on the selected days. Skipping a day on the board doesn’t change this default.</p>
          </div>
        </Editor>
      )}
    </>
  );
}

function GoalRow({ goal, inactive, busy, onEdit, onToggle, onDelete }) {
  return (
    <div className={`goal-row panel flex items-center gap-3 p-4 ${inactive ? 'bg-gray-50' : ''}`}>
      <span className="text-3xl">{goal.icon}</span>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-gray-800 break-words">{goal.title}</p>
        <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${CATEGORY_COLORS[goal.category]}`}>{goal.category}</span>{' '}
        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{daysLabel(goal)}</span>
      </div>
      <button disabled={busy} aria-label={goal.active ? "Pause goal" : "Resume goal"} onClick={onToggle} className={`text-sm min-h-11 px-3 py-2 rounded-lg font-semibold ${goal.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
        {goal.active ? '✓ On' : 'Off'}
      </button>
      <button disabled={busy} aria-label="Edit goal" onClick={onEdit} className="inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded-xl bg-gray-100 text-gray-600 active:scale-90"><Pencil size={18} /></button>
      <button disabled={busy} aria-label="Delete goal" onClick={onDelete} className="inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded-xl bg-red-50 text-red-500 active:scale-90"><Trash2 size={18} /></button>
    </div>
  );
}
