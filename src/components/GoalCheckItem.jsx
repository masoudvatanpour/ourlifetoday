import { Check } from 'lucide-react';

export default function GoalCheckItem({ goal, completed, status, onToggle, disabled }) {
  return (
    <button type="button" disabled={disabled} aria-pressed={completed} onClick={onToggle} className="goal-item">
      <span className="goal-icon" aria-hidden>{goal.icon}</span>
      <span className="flex-1">
        <strong>{goal.title}</strong>
        <small className="block capitalize">{status === 'claimed' ? 'Done — waiting for approval' : status === 'skipped' ? 'Skipped today' : goal.category}</small>
      </span>
      <span className="tick">{completed ? <Check aria-hidden size={19} /> : status === 'claimed' ? '⏳' : null}</span>
    </button>
  );
}
