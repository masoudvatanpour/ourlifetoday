const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeRoomCode() {
  const buf = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(buf, (n) => ALPHABET[n % ALPHABET.length]).join('');
}

export function normalizeCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}
