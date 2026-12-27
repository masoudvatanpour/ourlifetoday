// Active reminders are manually ordered. Completed reminders stay newest first.
const bySort = (a, b) =>
  (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER) ||
  String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')) ||
  a.title.localeCompare(b.title);

// Keep subtasks with their parent, with finished steps below open ones.
export function orderReminders(items = []) {
  const slugs = new Set(items.map((i) => i.slug));
  const children = new Map();
  const top = [];
  for (const item of items) {
    if (item.parent_slug && slugs.has(item.parent_slug) && item.parent_slug !== item.slug) {
      if (!children.has(item.parent_slug)) children.set(item.parent_slug, []);
      children.get(item.parent_slug).push(item);
    } else top.push(item);
  }
  for (const list of children.values()) list.sort((a, b) =>
    Number(a.status === 'completed') - Number(b.status === 'completed') || bySort(a, b));
  const active = top.filter((i) => i.status !== 'completed').sort(bySort);
  const completed = top
    .filter((i) => i.status === 'completed')
    .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  return { active, completed, children };
}

// The leading edge crosses the midpoint of each peer, including when a
// dragged group with children is much taller than the final reminder.
export function reminderDropIndex(rects, from, dy) {
  const start = rects[from];
  let next = from;
  rects.forEach((rect, idx) => {
    const middle = rect.top + rect.height / 2;
    if (idx > from && start.bottom + dy > middle) next++;
    if (idx < from && start.top + dy < middle) next--;
  });
  return next;
}

// Back-compat grouping (waiting/upcoming/completed) for any other consumer.
export function groupReminders(items = []) {
  const { active, completed } = orderReminders(items);
  return {
    waiting: active.filter((i) => i.attention === 'waiting'),
    upcoming: active.filter((i) => i.attention !== 'waiting'),
    completed: completed.slice(0, 10),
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
