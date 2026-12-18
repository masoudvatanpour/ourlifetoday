// The OAuth callback always goes to this origin. Only restore known app paths.
export function returnRoute(path) {
  if (/^\/rentals(\/(properties(\/[a-f0-9-]{36})?|reminders|maintenance|finances))?\/?$/.test(path)) return path;
  if (/^\/parent(\/(kids|goals|school|report|reminders))?\/?$/.test(path)) return path;
  if (/^\/(goals|today|dashboard|report|history|rewards)\/?$/.test(path)) return '/goals';
  return '/apps/';
}
