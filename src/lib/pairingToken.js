// Ask-bridge pairing token, generated entirely in the browser.
// Format must match scripts/agent/index.js and the SQL fingerprint check:
// token = 'olt_' + 64 hex (32 random bytes), fingerprint = SHA-256 hex of
// the token string. Nothing here transmits or stores the token.
import { generateCredential } from './connectionManagement.js';
export const generatePairingToken = (cryptoImpl=globalThis.crypto) => generateCredential('worker',cryptoImpl);

export const PAIRING_APPS = [
  { id: 'workout', title: "Today's Workout", href: '/workout/' },
  { id: 'directory', title: 'All apps directory', href: '/apps/' },
  { id: 'reminders', title: 'Reminders', href: '/parent/reminders' },
];
