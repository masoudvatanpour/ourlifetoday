// Pure helpers for the School Week board. Items are plain objects:
// { id, kidId|null, date, kind, title, detail, repeatsWeekly, done }.
// A weekly item shows on the weekday of its start date, every week from
// that date onward. One-off items show only on their date and can be
// checked off; weekly schedule entries are not checkable tasks.
import { addDays, today } from './dateUtils.js';

export const SCHOOL_KINDS = [
  { kind: 'form', icon: '📄', label: 'Form due' },
  { kind: 'outfit', icon: '👕', label: 'Outfit theme' },
  { kind: 'lunch', icon: '🍱', label: 'Lunch plan' },
  { kind: 'pickup', icon: '🎒', label: 'Pickup' },
  { kind: 'class', icon: '🎹', label: 'Class / activity' },
  { kind: 'dismissal', icon: '🕐', label: 'Early dismissal' },
  { kind: 'note', icon: '📌', label: 'Note' },
];

export const kindIcon = (kind) =>
  SCHOOL_KINDS.find((k) => k.kind === kind)?.icon || '📌';

const weekday = (dateStr) => new Date(dateStr + 'T12:00:00').getDay();

export const itemOccursOn = (item, dateStr) => {
  if (!item.repeatsWeekly) return item.date === dateStr;
  return dateStr >= item.date && weekday(dateStr) === weekday(item.date);
};

export const itemsForDate = (items, dateStr) =>
  items
    .filter((item) => itemOccursOn(item, dateStr))
    .sort((a, b) =>
      Number(a.done) - Number(b.done) || a.title.localeCompare(b.title));

// Undone one-off items due today or later, soonest first, plus overdue
// undone items (flagged) so nothing quietly slips past.
export const upcomingItems = (items, fromDate = today(), limit = 5) => {
  const open = items.filter((item) => !item.repeatsWeekly && !item.done);
  const overdue = open.filter((item) => item.date < fromDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = open.filter((item) => item.date >= fromDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return [
    ...overdue.map((item) => ({ ...item, overdue: true })),
    ...upcoming.map((item) => ({ ...item, overdue: false })),
  ].slice(0, limit);
};

// Next occurrence date for display in lists; one-offs keep their date.
export const nextOccurrence = (item, fromDate = today()) => {
  if (!item.repeatsWeekly) return item.date;
  let date = fromDate < item.date ? item.date : fromDate;
  while (!itemOccursOn(item, date)) date = addDays(date, 1);
  return date;
};
