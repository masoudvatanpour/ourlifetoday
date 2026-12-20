// Ask-bridge pairing token, generated entirely in the browser.
// Format must match scripts/agent/index.js and the SQL fingerprint check:
// token = 'olt_' + 64 hex (32 random bytes), fingerprint = SHA-256 hex of
// the token string. Nothing here transmits or stores the token.
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

export async function generatePairingToken(cryptoImpl = globalThis.crypto) {
  const token = 'olt_' + hex(cryptoImpl.getRandomValues(new Uint8Array(32)));
  const fingerprint = hex(new Uint8Array(
    await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(token))));
  return { token, fingerprint };
}

export const PAIRING_APPS = [
  { id: 'workout', title: "Today's Workout", href: '/workout/' },
  { id: 'directory', title: 'All apps directory', href: '/apps/' },
  { id: 'reminders', title: 'Reminders', href: '/parent/reminders' },
];
