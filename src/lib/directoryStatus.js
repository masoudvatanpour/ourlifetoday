// Keep failed checks distinct from a genuine zero or empty result. The last
// successful check is retained in memory, never persisted to a public cache.
const MAX_CHECK_AGE_MS = 5 * 60000;
const recentCheck = (resource, now) => Number.isFinite(resource.checkedAt) &&
  resource.checkedAt <= now && now-resource.checkedAt <= MAX_CHECK_AGE_MS;

export const emptyResource = () => ({ phase: 'loading', value: null, checkedAt: null });
export function resourceTransition(previous, phase, value, now = Date.now()) {
  if (phase === 'ready') return { phase, value, checkedAt: now };
  return { ...previous, phase };
}
export function directoryStatus(resources, online = true, now = Date.now()) {
  const checks = Object.values(resources);
  if (!online) return {tone:'warning', text:'Offline — app information may be out of date.'};
  if (checks.some(item => item.phase === 'error')) return {tone:'warning', text:'Some app information couldn’t update.'};
  if (checks.some(item => item.phase === 'loading')) return {tone:'neutral', text:'Checking app information…'};
  if (checks.some(item => !recentCheck(item,now))) {
    return {tone:'warning', text:'Some app information hasn’t been checked recently.'};
  }
  return {tone:'ok', text:'App information was checked successfully.'};
}
export function countStatus(resource, online = true, now = Date.now()) {
  if (!resource) return null;
  if (!online || resource.phase === 'error') return {
    text: resource.checkedAt === null ? 'Count unavailable' : 'Count not current',
    tone:'warning',
  };
  if (resource.phase === 'loading') return {
    text: 'Checking count…', tone:'neutral',
  };
  if (!recentCheck(resource,now)) return {
    text: Number.isFinite(resource.checkedAt) ? 'Count not current' : 'Count unavailable',
    tone:'warning',
  };
  if (!Number.isInteger(resource.value) || resource.value < 0) return {
    text: 'Count unavailable', tone:'warning',
  };
  if (resource.value > 0) return {
    text: resource.value + (resource.value === 1 ? ' item needs attention' : ' items need attention'),
    count:resource.value, tone:'warning',
  };
  return null;
}
