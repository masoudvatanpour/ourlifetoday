// A valid pairing permits requests; it is not evidence that a worker is online.
export const EXPIRY_WARNING_MS = 3 * 24 * 60 * 60 * 1000;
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
