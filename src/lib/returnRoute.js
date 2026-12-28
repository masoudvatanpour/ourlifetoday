// The OAuth callback always goes to this origin. Only restore known app paths.
export function returnRoute(path) {
  if (path === '/pricing') return path;
  if (/^\/studio\/[1-9]\d?$/.test(path)) return path;
  if (path === '/studio/finglish' || path === '/studio/finglish/') return '/studio/finglish';
  if (path === '/studio/widgets' || path === '/studio/widgets/') return '/studio/widgets';
  if (['/studio/connections','/studio/connections/','/admin/token-generator','/admin/connections','/admin/connections/'].includes(path)) return '/admin/connections';
  if (path === '/studio/mira' || path === '/studio/mira/') return '/studio/mira';
  if (path === '/studio/list' || path === '/studio/piano') return path;
  if (path === '/benefits' || path === '/benefits/') return '/benefits';
  if (path === '/counters' || path === '/counters/') return '/counters';
  if (path === '/library' || path === '/library/') return '/library';
  if (['/family-books','/family-books/','/studio/family-books','/studio/family-books/'].includes(path)) return '/studio/family-books';
  if (path === '/studio/classic-stories' || path === '/studio/classic-stories/') return '/studio/classic-stories';
  if (path === '/workout/') return path;
  if (/^\/rentals(\/(properties(\/[a-f0-9-]{36})?|reminders|maintenance|finances))?\/?$/.test(path)) return path;
  if (/^\/parent(\/(kids|goals|report|reminders))?\/?$/.test(path)) return path;
  if (/^\/(goals|today|dashboard|report|history|rewards)\/?$/.test(path)) return '/goals';
  return '/apps/';
}

// Only navigate after the signed-in plan lookup confirms access.
export function checkoutDestination(returned, rental, plan) {
  if (!returned || plan?.plus !== true) return null;
  return rental ? '/rentals' : '/apps/';
}
