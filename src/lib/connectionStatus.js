// A valid pairing permits requests; it is not evidence that a worker is online.
export const EXPIRY_WARNING_MS = 7 * 24 * 60 * 60 * 1000;
// Metadata refresh uses epoch milliseconds; database timestamps use ISO strings.
export function connectionDate(value, detailed = false) {
  if (value == null || value === '') return 'Not recorded';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Not recorded';
  return new Intl.DateTimeFormat(undefined, {
    month:'short', day:'numeric', ...(detailed?{year:'numeric',timeZoneName:'short'}:{}),
    hour:'numeric', minute:'2-digit',
  }).format(date);
}
export function expiryCountdown(expiresAt, now = Date.now()) {
  const remaining = Date.parse(expiresAt)-now;
  if (!(remaining>0)) return null;
  if (remaining>=86400000) return Math.ceil(remaining/86400000)+'d left';
  if (remaining>=3600000) return Math.ceil(remaining/3600000)+'h left';
  return Math.ceil(remaining/60000)+'m left';
}
export function expiryStatus(expiresAt, now = Date.now()) {
  const expiry = expiresAt ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expiry)) return {tone:'warning',text:'Expiry unknown'};
  if (expiry <= now) return {tone:'warning',text:'Expired'};
  if (expiry-now <= EXPIRY_WARNING_MS) return {tone:'warning',text:'Expires soon'};
  return {tone:'ok',text:'Valid pairing'};
}
export const connectionFields = Object.freeze({
  entries:'id,label,scopes,expires_at',
  widget:'owner_id,scopes,expires_at,last_used',
  mcp:'id,label,scopes,expires_at,last_used',
});
export const scopeLabels = Object.freeze({
  get_workout:'Gym programming by date', get_workout_status:'Class and result status',
  gym_overview:'Gym and programming', training_summary:'Training summary',
  workout_history:'Workout scores and notes', workout_progress:'Repeat workout progress',
  compare_athlete:'Partner comparisons', gym_benchmarks:'Group comparisons',
  list_properties:'Property list', rental_summary:'Rental finances',
  add_reminder:'Add reminders', add_shopping_item:'Add groceries',
  add_expense:'Record rental expenses', add_rental_reminder:'Add rental reminders',
  today:'Today’s gym workout', shopping:'Shopping list', reminders:'Reminders', rentals:'Rental Brain',
  workouts:'Workouts', workout:'Workout', goals:'Family Goals',
  history:'OpenAI history', library:'Library Tracker', counters:'Counters', yearly_goals:'2027 Goals',
});


export function activityStatus(lastUsed,now=Date.now()){
  const last=lastUsed?Date.parse(lastUsed):NaN;
  if(!Number.isFinite(last))return {tone:'neutral',text:'Last activity not recorded'};
  return now-last>=24*60*60*1000?{tone:'warning',text:'No activity for 24+ hours'}:{tone:'ok',text:'Recent authenticated request'};
}
export function quotaStatus(meter){
  if(!meter||!['day_calls','day_cap','minute_calls','minute_cap'].every(k=>Number.isFinite(meter[k])&&meter[k]>=0)||!(meter.day_cap>0)||!(meter.minute_cap>0))return null;
  const percent=Math.floor(Math.max(meter.day_calls/meter.day_cap,meter.minute_calls/meter.minute_cap)*100);
  return {percent,warning:percent>=50,level:percent>=100?'100% · limit reached':percent>=80?'80% · near cap':percent>=50?'50% · monitor usage':null};
}

// Unknown activity/usage is reported separately, never inferred to be healthy.
export function needsConnectionReview(expires, lastUsed, meter, now = Date.now()) {
  return expiryStatus(expires,now).tone==='warning' ||
    activityStatus(meter?.last_used??lastUsed,now).tone==='warning' ||
    Boolean(quotaStatus(meter)?.warning);
}
