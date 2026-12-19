// The gym feed's Today/Tomorrow labels and import timestamps change even
// when the workout doesn't. Hash just the meaningful version of a day.
export function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return false;
  const parsed = new Date(day+'T00:00:00Z');
  return !Number.isNaN(+parsed) && parsed.toISOString().slice(0,10) === day;
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}

export function workoutFingerprintInput(day, personal = false) {
  if (personal) {
    // Match PostgreSQL exactly, including non-ASCII titles.
    return new TextEncoder().encode(day.title).length + ':' + day.title + day.plan;
  }
  return JSON.stringify(canonical({ summary: day.summary ?? '', parts: day.parts ?? [] }));
}

export async function workoutNotificationId(day, personal = false, subtle = globalThis.crypto?.subtle) {
  const date = day?.date ?? day?.day;
  if (!validDay(date) || !subtle || (personal && (!day.title || !day.plan))
    || (!personal && !day.parts?.length)) return null;
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(workoutFingerprintInput(day, personal)));
  return (personal ? 'personal:' : 'gym:') + date + ':' +
    Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
}
