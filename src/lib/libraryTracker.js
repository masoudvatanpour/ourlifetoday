const DAY = 86400000;
const pacific = new Intl.DateTimeFormat('en-CA', { timeZone:'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit' });

export const libraryStatuses = { loan:'Checked out', waiting:'Hold waiting', ready:'Ready for pickup' };
export function libraryToday(now = new Date()) {
  const parts = Object.fromEntries(pacific.formatToParts(now).map(x => [x.type,x.value]));
  return [parts.year, parts.month, parts.day].join('-');
}
export function dayOffset(date, days) {
  return new Date(Date.parse(date+'T00:00:00Z') + days*DAY).toISOString().slice(0,10);
}
export function daysUntil(date, today = libraryToday()) {
  if (!date) return null;
  return Math.round((Date.parse(date+'T00:00:00Z') - Date.parse(today+'T00:00:00Z'))/DAY);
}
export function needsAttention(item, today = libraryToday()) {
  return item.status === 'ready' || (item.status === 'loan' && !!item.deadline && daysUntil(item.deadline,today) <= 3);
}
export function libraryDeadlineLabel(item, today = libraryToday()) {
  if (!item.deadline) return item.status === 'ready' ? 'Check pickup deadline in KCLS' : 'Waiting for availability';
  const days = daysUntil(item.deadline,today);
  if (days < 0) return item.status === 'ready' ? 'Recorded pickup deadline passed' : 'Overdue';
  if (days === 0) return item.status === 'ready' ? 'Pick up today' : 'Due today';
  if (days === 1) return item.status === 'ready' ? 'Pick up by tomorrow' : 'Due tomorrow';
  return (item.status === 'ready' ? 'Pickup in ' : 'Due in ') + days + ' days';
}
export function sortLibrary(items) {
  return [...items].sort((a,b)=>String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')) || a.title.localeCompare(b.title));
}
export function libraryCountFilter(today = libraryToday()) {
  return 'status.eq.ready,and(status.eq.loan,deadline.lte.'+dayOffset(today,3)+')';
}
