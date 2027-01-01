import { useEffect, useRef, useState } from 'react';
import { Archive, History, Trash2 } from 'lucide-react';
import {
  CADENCES, MAX_AREA, MAX_PERIOD_TARGET, MAX_TITLE, PRESET_AREAS, SCORECARD_CATEGORIES,
  goalArtId, goalTargetLabel, normalizeArea, validateGoalInput,
} from '../lib/yearlyGoals';
import CategoryArt from './YearlyGoalArt';

const cadenceLabels = {
  milestone: 'By year end', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly',
  quarterly: 'Quarterly', yearly: 'Yearly',
};
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function initialForm(goal, year) {
  if (!goal) return { title: '', icon: '', area: 'Family & Relationships', customArea: '', year, cadence: 'yearly', period_target: 1 };
  const area = normalizeArea(goal.area);
  const custom = !PRESET_AREAS.includes(area);
  return {
    title: goal.title, icon: !goal.icon || goal.icon === '🎯' ? '' : goalArtId(goal), area: custom ? 'Custom' : area,
    customArea: custom ? area : '', year, cadence: goal.cadence, period_target: goal.period_target,
  };
}

export default function YearlyGoalEditor({ goal, year, hidden, logs, busy, error, onClose, onSave, onUndo, onArchive, onDelete }) {
  const dialog = useRef(null);
  const [form, setForm] = useState(() => initialForm(goal, year));
  const [onScorecard, setOnScorecard] = useState(!hidden);
  const [problem, setProblem] = useState('');
  const [confirming, setConfirming] = useState(false);
  const deleteButton = useRef(null);
  const keepButton = useRef(null);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function change(key, value) {
    setProblem('');
    setForm(old => ({ ...old, [key]: value }));
  }

  function submit(event) {
    event.preventDefault();
    const area = normalizeArea(form.area === 'Custom' ? form.customArea : form.area);
    const title = form.title.trim();
    const payload = {
      title, icon: form.icon || goalArtId({ title, area, icon: '' }), year, area,
      cadence: form.cadence, period_target: Number(form.period_target),
    };
    const issue = validateGoalInput(payload);
    if (issue) return setProblem(issue);
    onSave(payload, !onScorecard);
  }

  function confirmDelete(show) {
    setConfirming(show);
    requestAnimationFrame(() => (show ? keepButton : deleteButton).current?.focus());
  }

  return <dialog className="yg-dialog ui-dialog" ref={dialog} aria-labelledby="yg-dialog-title"
    onCancel={event => {
      event.preventDefault();
      if (!busy) confirming ? confirmDelete(false) : onClose();
    }}>
    {confirming ? <div className="yg-confirm">
      <h2 id="yg-dialog-title">Delete “{goal.title}”?</h2>
      <p>This permanently deletes the goal and all its log entries. You can archive it instead to keep its history.</p>
      {error && <p className="yg-alert" role="alert">{error}</p>}
      <div className="yg-actions">
        <button className="olt-quiet" type="button" disabled={busy} ref={keepButton} onClick={() => confirmDelete(false)}>Keep goal</button>
        <button className="ui-btn ui-btn-danger" type="button" disabled={busy} onClick={() => onDelete(goal)}>Delete permanently</button>
      </div>
    </div> : <form className="yg-form" onSubmit={submit}>
      <header>
        <h2 id="yg-dialog-title">{goal ? 'Edit goal' : 'New goal'}</h2>
        <span>{year}</span>
      </header>
      <fieldset disabled={busy}>
        <label>Goal
          <input required maxLength={MAX_TITLE} value={form.title} onChange={e => change('title', e.target.value)}
            placeholder="Hike with the family" />
        </label>
        <label>Area
          <select value={form.area} onChange={e => change('area', e.target.value)}>
            {[...PRESET_AREAS, 'Custom'].map(area => <option key={area}>{area}</option>)}
          </select>
        </label>
        <fieldset className="yg-art-picker">
          <legend>Image</legend>
          <label className={!form.icon ? 'is-selected' : ''}>
            <input type="radio" name="yg-icon" value="" checked={!form.icon} onChange={() => change('icon', '')} />
            <CategoryArt id={goalArtId({ title: form.title, area: form.area === 'Custom' ? form.customArea : form.area, icon: '' })} />
            <span>Automatic</span>
          </label>
          {SCORECARD_CATEGORIES.map(category => <label key={category.id} className={form.icon === category.id ? 'is-selected' : ''}>
            <input type="radio" name="yg-icon" value={category.id} checked={form.icon === category.id}
              onChange={() => change('icon', category.id)} />
            <CategoryArt id={category.id} />
            <span>{category.label}</span>
          </label>)}
        </fieldset>
        {form.area === 'Custom' && <label>Custom area
          <input required maxLength={MAX_AREA} value={form.customArea} onChange={e => change('customArea', e.target.value)} />
        </label>}
        <div className="yg-fields">
          <label>Frequency
            <select value={form.cadence} onChange={e => change('cadence', e.target.value)}>
              {CADENCES.map(cadence => <option key={cadence} value={cadence}>{cadenceLabels[cadence]}</option>)}
            </select>
          </label>
          <label>Target
            <input type="number" inputMode="numeric" min="1" max={MAX_PERIOD_TARGET} required
              value={form.period_target} onChange={e => change('period_target', e.target.value)} />
          </label>
        </div>
        {Number(form.period_target) > 0 && <p className="yg-preview">{goalTargetLabel(form)}</p>}
        {goal && <label className="yg-check">
          <input type="checkbox" checked={onScorecard} onChange={e => setOnScorecard(e.target.checked)} />
          Include on scorecard
        </label>}
      </fieldset>
      {(problem || error) && <p className="yg-alert" role="alert">{problem || error}</p>}
      <div className="yg-actions">
        <button className="olt-quiet" type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="primary" type="submit" disabled={busy}>{goal ? 'Save goal' : 'Create goal'}</button>
      </div>
      {goal && <>
        <details className="yg-history">
          <summary><History size={17} aria-hidden /> History ({logs.length})</summary>
          {logs.length ? <ol>{logs.map(log => <li key={log.id}>
            <span>{dateFormat.format(new Date(log.logged_on + 'T00:00:00Z'))}{log.note && ' · ' + log.note}</span>
            <button type="button" disabled={busy} onClick={() => onUndo(log)}>Remove</button>
          </li>)}</ol> : <p>No entries yet.</p>}
        </details>
        <div className="yg-manage">
          <button type="button" disabled={busy} onClick={() => onArchive(goal)}><Archive size={17} aria-hidden /> Archive</button>
          <button type="button" className="yg-danger" disabled={busy} ref={deleteButton}
            onClick={() => confirmDelete(true)}><Trash2 size={17} aria-hidden /> Delete goal</button>
        </div>
      </>}
    </form>}
  </dialog>;
}
