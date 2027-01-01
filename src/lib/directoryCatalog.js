import { sections, workouts } from './apps.js';

export const groupLabels = { 'My apps':'Family Apps', 'Kids & family':'Kids Apps', Studio:'My Studio' };

// Directory sections (Dec 26, 2026): My apps (daily tools), Kids & family,
// Studio (experiments), and an Admin panel reached from the top-right menu.
// Finglish, Piano Coach, the meal planner, Family OS, Family Storybooks,
// Connection center and iPhone widgets appear only for an account that
// already passed the Studio catalog check. Their routes and server
// authorization remain Studio-only; grouping here changes nothing about
// gating. The public app manifest deliberately does not contain them; the
// meal planner and older Family OS entries use catalog titles, so they
// match by title.
const isFamilyApp = app =>
  app.href === '/studio/piano' ||
  app.href === '/studio/family-books' ||
  /meal planner/i.test(app.title || '') ||
  app.href === '/studio/family-os' || /^family os$/i.test((app.title || '').trim());

const isAdminApp = app =>
  app.href === '/admin/external-accounts' ||
  app.href === '/admin/message-bus' ||
  app.href === '/admin/usage' ||
  app.href === '/admin/connections' ||
  app.href === '/studio/widgets';

export function prioritizePersonalApps({ training, studio = [], signedIn }) {
  const authorizedStudio = signedIn ? studio : [];
  const finglish = authorizedStudio.find(app => app.href === '/studio/finglish');
  const reminders = sections[1].apps.find(app => app.href === '/parent/reminders');
  const goals = sections[1].apps.find(app => app.href === '/goals');
  const personalApps = [
    ...(signedIn && training ? [workouts] : []),
    ...(reminders ? [reminders] : []),
    ...(finglish ? [finglish] : []),
    ...(signedIn ? [{ title: 'Home Dashboard', href: '/home', icon: 'PanelsTopLeft',
      color: '#cfe4ff', detail: 'Your day, family and home at a glance', privateOnly: true }] : []),
    // The public Yearly Goals listing belongs in Family Apps (My apps).
    ...sections[0].apps.filter(app => app.href === '/2027-goals'),
    ...sections[1].apps.filter(app => app.href !== '/parent/reminders' && app.href !== '/goals'),
  ].filter(app => signedIn || !app.privateOnly);
  const familyApps = [
    ...sections[0].apps.filter(app => app.href !== '/2027-goals'),
    ...(goals ? [goals] : []),
    ...authorizedStudio.filter(isFamilyApp),
  ];
  const adminApps = authorizedStudio.filter(isAdminApp);
  return {
    personalApps,
    familyApps,
    adminApps,
    studioApps: authorizedStudio.filter(app =>
      app.href !== '/studio/finglish' && !isFamilyApp(app) && !isAdminApp(app)),
  };
}
