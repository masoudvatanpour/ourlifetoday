import { sections, workouts } from './apps.js';

// Finglish, Piano Coach, the meal planner and Family OS are grouped with
// everyday apps only for an account that already passed the Studio catalog
// check. Their routes and server authorization remain Studio-only. The
// public app manifest deliberately does not contain them; the meal planner
// and Family OS arrive via the authorized catalog, so they match by title.
const isFamilyApp = app =>
  app.href === '/studio/piano' ||
  /meal planner/i.test(app.title || '') ||
  /^family os$/i.test((app.title || '').trim());

export function prioritizePersonalApps({ training, studio = [], signedIn }) {
  const authorizedStudio = signedIn ? studio : [];
  const finglish = authorizedStudio.find(app => app.href === '/studio/finglish');
  const familyApps = authorizedStudio.filter(isFamilyApp);
  const reminders = sections[1].apps.find(app => app.href === '/parent/reminders');
  const personalApps = [
    ...(signedIn && training ? [workouts] : []),
    ...(reminders ? [reminders] : []),
    ...(finglish ? [finglish] : []),
    ...sections[1].apps.filter(app => app.href !== '/parent/reminders'),
    ...familyApps,
  ].filter(app => signedIn || !app.privateOnly);
  return {
    personalApps,
    studioApps: authorizedStudio.filter(app => app.href !== '/studio/finglish' && !isFamilyApp(app)),
  };
}
