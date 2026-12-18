import { useLocation } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Editor from '../components/Editor';
import { useState } from 'react';
import { getKids, generateId } from '../lib/storage';
import { saveKid, deleteKid } from '../lib/db';
import { getTheme, AVATARS, COLOR_OPTIONS } from '../lib/themes';

const BLANK_KID = { name: '', pin: '', avatar: '🦋', color: 'purple', weeklyTarget: 5, age: 6 };

export default function ParentKids() {
  const { state } = useLocation();
  const [kids, setKids] = useState(getKids);
  const [editing, setEditing] = useState(state?.add ? 'new' : null);
  const [form, setForm] = useState(BLANK_KID);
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

  const reload = () => setKids(getKids());

  const startAdd = () => { setEditing('new'); setForm(BLANK_KID); setError(''); };
  const startEdit = (kid) => { setEditing(kid.id); setForm({ ...kid }); setError(''); };

  const handleSave = () => {
    if (!form.name.trim()) { setError('Name is required'); return; }
    if (!form.pin || form.pin.length !== 4 || !/^\d{4}$/.test(form.pin)) {
      setError('PIN must be exactly 4 digits'); return;
    }
    const id = editing === 'new' ? generateId() : editing;
    if (!Number.isInteger(Number(form.age)) || Number(form.age) < 1 || Number(form.age) > 18) {
      setError('Age must be between 1 and 18'); return;
    }
    void commit(() => saveKid({ ...form, id, age: Number(form.age), name: form.name.trim() }), true);
  };

  const handleDelete = (kidId) => {
    if (!confirm('Delete this kid and all their data?')) return;
    void commit(() => deleteKid(kidId));
  };

  const theme = editing ? getTheme(form.color) : null;

  return (
    <>
      <header className="page-head">
        <h1>Manage kids</h1>
        <button className="primary" disabled={busy} onClick={startAdd}>
          <Plus size={18} />Add kid
        </button>
      </header>

      <div className="space-y-3">
        {kids.map((kid) => {
          const t = getTheme(kid.color);
          return (
            <div key={kid.id} className="panel kid-row" style={{ borderLeftColor: t.primaryHex }}>
              <div className="p-4 flex items-center gap-3">
                <div className={`w-14 h-14 rounded-2xl ${t.bgLight} flex items-center justify-center text-4xl`}>{kid.avatar}</div>
                <div className="flex-1">
                  <p className="text-xl font-black text-gray-800">{kid.name}</p>
                  <p className="text-sm text-gray-500">Age {kid.age} · PIN: {'•'.repeat(kid.pin.length)} · Weekly target: {kid.weeklyTarget} days</p>
                </div>
                <div className="flex gap-2">
                  <button disabled={busy} aria-label={`Edit ${kid.name}`} onClick={() => startEdit(kid)} className="p-2 rounded-xl bg-gray-100 text-gray-600 active:scale-90"><Pencil size={18} /></button>
                  <button disabled={busy} aria-label={`Delete ${kid.name}`} onClick={() => handleDelete(kid.id)} className="p-2 rounded-xl bg-red-50 text-red-500 active:scale-90"><Trash2 size={18} /></button>
                </div>
              </div>
            </div>
          );
        })}

        {kids.length === 0 && !editing && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-5xl mb-3">👶</p>
            <p className="font-medium">No kids yet. Add one!</p>
          </div>
        )}
      </div>

      {!editing && error && <p role="alert" className="mx-4 mt-3 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}

      {/* Edit/Add form */}
      {editing && (
        <Editor title={editing === 'new' ? 'Add Kid' : `Edit ${form.name}`} error={error} busy={busy}
          onSave={handleSave} onCancel={() => { setEditing(null); setError(''); }}>
          <div>
            <label htmlFor="edit-Name" className="text-sm font-bold text-gray-700 mb-1 block">Name</label>
            <input id="edit-Name"
              className="w-full border-2 border-gray-200 rounded-xl p-3 text-lg font-semibold focus:border-gray-400 outline-none"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Kid's name"
            />
          </div>

          <div>
            <label htmlFor="edit-Age" className="text-sm font-bold text-gray-700 mb-1 block">Age</label>
            <input id="edit-Age"
              type="number" min="1" max="18"
              className="w-full border-2 border-gray-200 rounded-xl p-3 text-lg font-semibold focus:border-gray-400 outline-none"
              value={form.age}
              onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
            />
          </div>

          <div>
            <label htmlFor="edit-4-digit" className="text-sm font-bold text-gray-700 mb-1 block">4-digit PIN</label>
            <input id="edit-4-digit"
              type="password" inputMode="numeric" maxLength={4}
              className="w-full border-2 border-gray-200 rounded-xl p-3 text-lg font-semibold focus:border-gray-400 outline-none"
              value={form.pin}
              onChange={(e) => setForm((f) => ({ ...f, pin: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
              placeholder="e.g. 1234"
            />
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-1 block">Weekly goal (perfect days needed)</label>
            <div className="flex gap-2">
              {[3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n} aria-pressed={form.weeklyTarget === n}
                  onClick={() => setForm((f) => ({ ...f, weeklyTarget: n }))}
                  className={`flex-1 py-3 rounded-xl font-bold text-lg transition-all ${form.weeklyTarget === n ? `${theme?.bg || 'bg-gray-800'} text-white` : 'bg-gray-100 text-gray-600'}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 block">Avatar</label>
            <div className="icon-options">
              {AVATARS.map((a) => (
                <button
                  key={a} aria-pressed={form.avatar === a}
                  onClick={() => setForm((f) => ({ ...f, avatar: a }))}
                  className={`text-3xl p-1 rounded-xl ${form.avatar === a ? 'bg-gray-200 ring-2 ring-gray-400' : ''}`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-gray-700 mb-2 block">Color theme</label>
            <div className="flex gap-2 flex-wrap">
              {COLOR_OPTIONS.map((c) => {
                const t = getTheme(c);
                return (
                  <button
                    key={c} aria-pressed={form.color === c}
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    className={`px-4 py-2 rounded-xl font-semibold text-sm text-white transition-all ${t.bg} ${form.color === c ? 'ring-2 ring-gray-600 ring-offset-2 scale-105' : 'opacity-70'}`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>
        </Editor>
      )}
    </>
  );
}
