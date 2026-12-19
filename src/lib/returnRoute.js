// The OAuth callback always goes to this origin. Only restore known app paths.
export function returnRoute(path) {
  if (/^\/studio\/[1-9]\d?$/.test(path)) return path;
  if (path === '/studio/connections' || path === '/studio/list' || path === '/studio/piano') return path;
  if (path === '/library' || path === '/library/') return '/library';
  if (path === '/family-books' || path === '/family-books/') return '/family-books';
  if (path === '/workout/') return path;
  if (/^\/rentals(\/(properties(\/[a-f0-9-]{36})?|reminders|maintenance|finances))?\/?$/.test(path)) return path;
  if (/^\/parent(\/(kids|goals|school|report|reminders))?\/?$/.test(path)) return path;
  if (/^\/(goals|today|dashboard|report|history|rewards)\/?$/.test(path)) return '/goals';
  return '/apps/';
}
