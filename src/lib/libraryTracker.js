const DAY = 86400000;
const pacific = new Intl.DateTimeFormat('en-CA', { timeZone:'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit' });

export const libraryStatuses = { loan:'Checked out', waiting:'Hold waiting', paused:'Hold paused', ready:'Ready to collect or borrow' };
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
  return item.status === 'ready' || (!!item.deadline && daysUntil(item.deadline,today) <= 3);
}
export function libraryDeadlineLabel(item, today = libraryToday()) {
  if (!item.deadline) return item.status === 'ready' ? 'Check pickup or checkout deadline in KCLS' : item.status === 'paused' ? 'Paused — resume in KCLS when ready' : 'Waiting for availability';
  if (item.status === 'waiting' || item.status === 'paused') {
    const days = daysUntil(item.deadline,today);
    return days < 0 ? 'Recorded hold expiration passed' : days === 0 ? 'Hold expires today' : days === 1 ? 'Hold expires tomorrow' : 'Hold expires in '+days+' days';
  }
  const days = daysUntil(item.deadline,today);
  if (days < 0) return item.status === 'ready' ? 'Recorded claim deadline passed' : 'Overdue';
  if (days === 0) return item.status === 'ready' ? 'Collect or borrow today' : 'Due today';
  if (days === 1) return item.status === 'ready' ? 'Collect or borrow by tomorrow' : 'Due tomorrow';
  return (item.status === 'ready' ? 'Claim deadline in ' : 'Due in ') + days + ' days';
}
export function sortLibrary(items) {
  return [...items].sort((a,b)=>String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')) || a.title.localeCompare(b.title));
}
export function libraryCountFilter(today = libraryToday()) {
  return 'status.eq.ready,deadline.lte.'+dayOffset(today,3);
}
