// Gym imports are scheduled twice daily. After 24h without a valid import,
// warn rather than treating a successfully fetched old document as current.
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
export function isWorkoutFeed(value) {
  return Boolean(value && Array.isArray(value.days) &&
    (value.history === undefined || Array.isArray(value.history)));
}

export async function readGymFeed({ live, fallback, previous = null }) {
  try {
    const feed = await live();
    if (isWorkoutFeed(feed)) return { feed, source: 'live', checkedAt: Date.now() };
  } catch { /* The user sees the explicit degraded state below. */ }
  if (previous?.feed) return { ...previous, source: 'retained' };
  try {
    const feed = await fallback();
    if (isWorkoutFeed(feed)) return { feed, source: 'fallback', checkedAt: null };
  } catch { /* Personal plans are independent of the gym feed. */ }
  return { feed: null, source: 'unavailable', checkedAt: null };
}

export function gymFeedStatus(result, { online = true, now = Date.now(), refreshing = false } = {}) {
  const { feed, source, checkedAt } = result;
  const parsed = feed?.updated ? Date.parse(feed.updated) : NaN;
  const importAt = Number.isFinite(parsed) ? parsed : null;
  let tone = 'warning', message;
  if (!online) message = feed ? 'Offline — showing last available gym import.' : 'Offline — gym import unavailable.';
  else if (refreshing) message = feed ? 'Checking for updates — showing previous gym import.' : 'Checking for gym updates…';
  else if (source === 'unavailable') message = 'Gym import unavailable. Your personal plans are still available.';
  else if (source === 'fallback') message = 'Stale — live import unavailable; showing a saved fallback.';
  else if (source === 'retained') message = 'Stale — refresh failed; showing the last available import.';
  else if (importAt === null || importAt > now + 5 * 60 * 1000) message = 'Import freshness unknown — check again before relying on this plan.';
  else if (now - importAt >= STALE_AFTER_MS) message = 'Stale — gym import is more than 24 hours old.';
  else { tone = 'ok'; message = 'Live gym import'; }
  return { tone, message, importAt, checkedAt };
}
