import { sections, workouts } from './apps.js';

export const groupLabels = { 'My apps':'Family Apps', 'Kids & family':'Kids Apps', Studio:'My Studio' };

// Public tools retain their original URLs for bookmarks and widgets.
const piano = { title:'Piano Coach', href:'/studio/piano', icon:'Piano', color:'#9dcaff', detail:'Practice a melody with live note feedback', guest:true };
const finglish = { title:'Finglish', href:'/studio/finglish', icon:'Mic', color:'#ffb6d8', detail:'Write Persian in English letters', guest:true };
const isFamilyApp = app =>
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
  const authorizedStudio = signedIn ? studio.filter(app => app.href !== piano.href && app.href !== finglish.href) : [];
  const reminders = sections[1].apps.find(app => app.href === '/parent/reminders');
  const goals = sections[1].apps.find(app => app.href === '/goals');
  const personalApps = [
    ...(signedIn && training ? [workouts] : []),
    ...(reminders ? [reminders] : []),
    finglish,
    ...(signedIn ? [{ title: 'Home Dashboard', href: '/home', icon: 'PanelsTopLeft',
      color: '#9dcaff', detail: 'Your day, family and home at a glance', privateOnly: true }] : []),
    // The public Yearly Goals listing belongs in Family Apps (My apps).
    ...sections[0].apps.filter(app => app.href === '/2027-goals'),
    ...sections[1].apps.filter(app => app.href !== '/parent/reminders' && app.href !== '/goals'),
  ].filter(app => signedIn || !app.privateOnly);
  const familyApps = [
    ...sections[0].apps.filter(app => app.href !== '/2027-goals'),
    piano,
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
