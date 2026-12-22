// A valid pairing permits requests; it is not evidence that a worker is online.
export const EXPIRY_WARNING_MS = 7 * 24 * 60 * 60 * 1000;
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
  shopping:'Shopping list', reminders:'Reminders', rentals:'Rental Brain',
  workouts:'Workouts', workout:'Workout', goals:'Family Goals',
  history:'OpenAI history', library:'Library Tracker', counters:'Counters',
});


export function activityStatus(lastUsed,now=Date.now()){
  const last=lastUsed?Date.parse(lastUsed):NaN;
  if(!Number.isFinite(last))return {tone:'neutral',text:'Last activity not recorded'};
  return now-last>=24*60*60*1000?{tone:'warning',text:'No activity for 24+ hours'}:{tone:'ok',text:'Recent authenticated request'};
}
export function quotaStatus(meter){
  if(!meter||!Number.isFinite(meter.day_calls)||!(meter.day_cap>0))return null;
  const percent=Math.floor(Math.max(meter.day_calls/meter.day_cap,meter.minute_calls/meter.minute_cap)*100);
  return {percent,warning:percent>=50,level:percent>=100?'100% · limit reached':percent>=80?'80% · near cap':percent>=50?'50% · monitor usage':null};
}
