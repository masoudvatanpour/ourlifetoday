// The OAuth callback always goes to this origin. Only restore known app paths.
export function returnRoute(path) {
  if (/^\/studio\/[1-9]\d?$/.test(path)) return path;
  if (path === '/studio/meal-planner' || path === '/studio/meal-planner/') return '/studio/meal-planner';
  if (path === '/studio/family-os' || path === '/studio/family-os/') return '/studio/family-os';
  if (path === '/studio/finglish' || path === '/studio/finglish/') return '/studio/finglish';
  if (path === '/studio/widgets' || path === '/studio/widgets/') return '/studio/widgets';
  if (path === '/admin/external-accounts' || path === '/admin/external-accounts/') return '/admin/external-accounts';
  if (path === '/admin/message-bus' || path === '/admin/message-bus/') return '/admin/message-bus';
  if (path === '/admin/usage' || path === '/admin/usage/') return '/admin/usage';
  if (['/studio/connections','/studio/connections/','/admin/token-generator','/admin/connections','/admin/connections/'].includes(path)) return '/admin/connections';
  if (path === '/studio/mira' || path === '/studio/mira/') return '/studio/mira';
  if (path === '/studio/list' || path === '/studio/piano') return path;
  if (path === '/benefits' || path === '/benefits/') return '/benefits';
  const home = /^\/home\/?(#(?:display|home|family))?$/.exec(path);
  if (home) return '/home' + (home[1] || '');
  if (path === '/counters' || path === '/counters/') return '/counters';
  if (path === '/2027-goals' || path === '/2027-goals/') return '/2027-goals';
  if (/^\/2027-goals\/?\?goal=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path)) {
    return '/2027-goals?goal=' + path.slice(path.indexOf('goal=') + 5);
  }
  if (path === '/library' || path === '/library/') return '/library';
  if (['/family-books','/family-books/','/studio/family-books','/studio/family-books/'].includes(path)) return '/studio/family-books';
  if (path === '/studio/classic-stories' || path === '/studio/classic-stories/') return '/studio/classic-stories';
  if (path === '/workout/') return path;
  if (/^\/rentals(\/(properties(\/[a-f0-9-]{36})?|reminders|maintenance|finances))?\/?$/.test(path)) return path;
  if (/^\/parent(\/(kids|goals|report|reminders))?\/?$/.test(path)) return path;
  if (/^\/(goals|today|dashboard|report|history|rewards)\/?$/.test(path)) return '/goals';
  return '/apps/';
}
