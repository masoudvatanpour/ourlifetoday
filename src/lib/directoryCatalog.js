import { sections, workouts } from './apps.js';

// Finglish is grouped with everyday apps only for an account that already
// passed the Studio catalog check. Its route and server authorization remain
// Studio-only. The public app manifest deliberately does not contain it.
export function prioritizePersonalApps({ training, studio = [], signedIn }) {
  const authorizedStudio = signedIn ? studio : [];
  const finglish = authorizedStudio.find(app => app.href === '/studio/finglish');
  const personalApps = [
    ...(signedIn && training ? [workouts] : []),
    ...(finglish ? [finglish] : []),
    ...sections[1].apps,
  ].filter(app => signedIn || !app.privateOnly);
  return {
    personalApps,
    studioApps: authorizedStudio.filter(app => app.href !== '/studio/finglish'),
  };
}
