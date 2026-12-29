import { today } from './dateUtils.js';

export const plannerPath = '/studio/family-os';
export const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const familyItem = item => /^family os$/i.test(item.title?.trim()) || item.href === plannerPath;
export function plannerCard(catalog) {
  const item = JSON.parse(catalog.content).find(familyItem);
  if (!item && !catalog.owner) return null;
  return { ...item, title:item?.title || 'Family OS', href:plannerPath, icon:'CalendarDays',
    detail:'Daily plans, weekly activities and tasks', color:'#d4edda', privateOnly:true };
}

export const emptyPlan = () => ({members:[], tasks:[], schedule:[], todayEvents:[]});
export const storageKey = uid => 'olt:planner:v1:' + uid;
export const timeOf = row => row.time || row.startTime;
export function timeline(plan,date) {
  const day = days[(new Date(date+'T12:00:00').getDay()+6)%7];
  return [...plan.schedule.filter(r=>r.days.includes(day)), ...plan.todayEvents.filter(r=>r.date===date)]
    .sort((a,b)=>timeOf(a).localeCompare(timeOf(b)));
}

// Older browsers stored four separate JSON strings and undated one-off events.
export function readPlan(raw, date=today()) {
  const plan = emptyPlan();
  const invalid = () => { throw Error('Invalid family plan'); };
  const time = t => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
  const validDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
  let found = false;
  for (const key of Object.keys(plan)) {
    const input = raw[key] ?? raw[key==='todayEvents'?'fo_today_events':'fo_'+key];
    if (input===undefined) continue;
    found = true;
    const rows = typeof input==='string' ? JSON.parse(input) : input;
    if (!Array.isArray(rows)) invalid();
    const ids = new Set();
    for (const r of rows) {
      if (!r?.id || typeof r.id!=='string' || ids.has(r.id)) invalid();
      ids.add(r.id);
      for (const [field,value] of Object.entries(r)) {
        if ((field==='days' && key==='schedule') || (field==='age' && Number.isFinite(value)) ||
          (field==='done' && typeof value==='boolean')) continue;
        if (value!=null && typeof value!=='string') invalid();
      }
      if (!(key==='members'?r.name:r.title)?.trim()) invalid();
      if (key==='schedule' && (!Array.isArray(r.days) || !r.days.length || !r.days.every(d=>days.includes(d))
        || !time(r.startTime) || !time(r.endTime))) invalid();
      if (key==='todayEvents') {
        r.date ||= date;
        if (!time(r.time) || !validDate(r.date)) invalid();
      }
      if (key==='tasks' && r.dueDate && !validDate(r.dueDate)) invalid();
      plan[key].push(r);
    }
  }
  if (!found) invalid();
  return plan;
}
