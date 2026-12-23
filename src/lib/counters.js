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
// The UI is label-only. Keep legacy stored identities intact, including rows
// with the same label and different person keys. Never merge or overwrite them.
export function displayCounters(rows) {
  const normalize = value => value.trim().toLowerCase();
  const candidates = rows.map(row => ({
    row, base: row.person ? row.label + ' (' + row.person + ')' : row.label,
  })).sort((a, b) => a.base.localeCompare(b.base) ||
    Number(Boolean(a.row.person)) - Number(Boolean(b.row.person)) ||
    a.row.id.localeCompare(b.row.id));
  const reserved = new Set(candidates.map(({base}) => normalize(base)));
  const used = new Set();
  return candidates.map(({row, base}) => {
    let displayLabel = base;
    if (used.has(normalize(base))) {
      let suffix = 2;
      do { displayLabel = base + ' (' + suffix++ + ')'; }
      while (reserved.has(normalize(displayLabel)) || used.has(normalize(displayLabel)));
    }
    used.add(normalize(displayLabel));
    return { ...row, displayLabel };
  });
}
