// One allowlist for app entry, OAuth return and login labels. Never accept an
// arbitrary URL, encoded separator, query, fragment or dot segment.
export const kidPaths = ['/today', '/history', '/dashboard', '/report', '/rewards'];
export const parentPaths = ['/parent', '/parent/kids', '/parent/goals', '/parent/report', '/parent/school'];
export const familyPaths = ['/goals', ...kidPaths, ...parentPaths];
export const studioPaths = ['/studio/widgets', '/studio/finglish', '/studio/list', '/studio/piano', '/studio/family-books', '/studio/classic-stories'];
const privatePaths = [...familyPaths, ...studioPaths, '/library', '/benefits', '/counters', '/parent/reminders', '/admin/connections'];
const rentalPath = /^\/rentals(?:\/(?:properties(?:\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})?|reminders|maintenance|finances))?$/;
const studioPath = /^\/studio\/[1-9]\d?$/;

export function canonicalPath(path) {
  if (typeof path !== 'string' || !/^\/[a-zA-Z0-9/-]*$/.test(path) || path.includes('//')) return null;
  const normalized = path.replace(/\/$/, '') || '/';
  if (normalized === '/family-books') return '/studio/family-books';
  if (['/studio/connections','/admin/token-generator'].includes(normalized)) return '/admin/connections';
  if (normalized === '/parent/login') return '/parent';
  if (/^\/pin\/[a-zA-Z0-9-]+$/.test(normalized)) return '/goals';
  if (normalized === '/workout') return '/workout/';
  if (normalized === '/' || normalized === '/apps') return '/apps/';
  if (privatePaths.includes(normalized) || rentalPath.test(normalized) || studioPath.test(normalized)) return normalized;
  return null;
}

export function isFamilyRoute(path) {
  return familyPaths.includes(canonicalPath(path));
}

export function returnRoute(path) {
  return canonicalPath(path) ?? '/apps/';
}

export function loginPath(path) {
  return '/login?' + new URLSearchParams({next: returnRoute(path)}).toString();
}

export function loginDestination(search) {
  return returnRoute(new URLSearchParams(search).get('next'));
}

export function appName(path) {
  const target = returnRoute(path);
  if (target.startsWith('/rentals')) return 'Rental Brain';
  if (target === '/parent/reminders') return 'Reminders';
  if (target === '/admin/connections') return 'Connection center';
  if (target === '/benefits') return 'Benefits Hub';
  if (target === '/counters') return 'Counters';
  if (target === '/library') return 'Library Tracker';
  if (target === '/workout/') return 'Workouts';
  if (['/studio/family-books', '/studio/classic-stories'].includes(target)) return 'Family Storybooks';
  if (target === '/studio/list') return 'Shopping list';
  if (target === '/studio/piano') return 'Piano Coach';
  if (target === '/studio/widgets') return 'iPhone widgets';
  if (target.startsWith('/studio/')) return 'My Studio';
  if (isFamilyRoute(target)) return 'Family Goals';
  return null;
}

export function tabStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

const RETURN_KEY = 'olt_return';
const MAX_AGE = 15 * 60 * 1000;
export function rememberReturn(storage, path, now = Date.now()) {
  try { storage?.setItem(RETURN_KEY, JSON.stringify({path: returnRoute(path), at: now})); } catch { /* storage unavailable */ }
}
export function pendingReturn(storage, now = Date.now()) {
  try {
    const record = JSON.parse(storage?.getItem(RETURN_KEY));
    if (record && Number.isFinite(record.at) && record.at <= now && now - record.at <= MAX_AGE) return returnRoute(record.path);
  } catch { /* invalid or inaccessible storage */ }
  return null;
}
export function clearReturn(storage) {
  try { storage?.removeItem(RETURN_KEY); } catch { /* storage unavailable */ }
}
