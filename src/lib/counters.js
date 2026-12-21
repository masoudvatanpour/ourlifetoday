const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
});
export const MAX_COUNT = 1_000_000_000;
export function counterToday(now = new Date()) {
  const parts = Object.fromEntries(pacific.formatToParts(now).map(part => [part.type, part.value]));
  return [parts.year, parts.month, parts.day].join('-');
}
export function counterDayOffset(date, days) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
}
export function counterLabel(date) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
}
export function previewCount(confirmed, deltas) {
  return deltas.reduce((value, delta) => Math.min(MAX_COUNT, Math.max(0, value + delta)), confirmed);
}
export function counterIdentity(row) {
  return JSON.stringify([row.person.trim().toLowerCase(), row.label.trim().toLowerCase()]);
}
export function copyCounters(rows, previous, day) {
  const existing = new Set(rows.map(counterIdentity));
  return previous.filter(row => !existing.has(counterIdentity(row)))
    .map(({ label, person }) => ({ label, person, day }));
}
export function groupCounters(rows) {
  const groups = new Map();
  for (const row of [...rows].sort((a, b) => a.person.localeCompare(b.person) || a.label.localeCompare(b.label))) {
    if (!groups.has(row.person)) groups.set(row.person, []);
    groups.get(row.person).push(row);
  }
  return [...groups];
}
