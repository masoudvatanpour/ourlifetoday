// Group synced reminders for display. Pure logic, tested in tests/reminders.test.js.
export function groupReminders(items = []) {
  const bySort = (a, b) =>
    (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
    String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')) ||
    a.title.localeCompare(b.title);
  const active = items.filter((i) => i.status !== 'completed');
  return {
    waiting: active.filter((i) => i.attention === 'waiting').sort(bySort),
    upcoming: active.filter((i) => i.attention !== 'waiting').sort(bySort),
    completed: items
      .filter((i) => i.status === 'completed')
      .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
      .slice(0, 10),
  };
}

export function dueLabel(dueDate, today = new Date()) {
  if (!dueDate) return null;
  const due = new Date(`${dueDate}T12:00:00Z`);
  if (Number.isNaN(due)) return null;
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((Date.parse(`${dueDate}T00:00:00Z`) - todayUtc) / 86400000);
  const label = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (days < 0) return `${label} · overdue`;
  if (days === 0) return `${label} · today`;
  if (days === 1) return `${label} · tomorrow`;
  return label;
}
