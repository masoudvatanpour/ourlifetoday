import { supabase } from './supabase';

// The database enforces the Google identity. Never put the key into browser storage.
export async function studioFile(id, signal) {
  const { data, error } = await supabase.from('studio_access').select('package_key').abortSignal(signal).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const bytes = Uint8Array.from(data.package_key.match(/../g), byte => parseInt(byte, 16));
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
  const response = await fetch('/packages/' + id + '.bin', { signal, cache: 'no-store' });
  if (!response.ok) throw Error('Package unavailable');
  const file = new Uint8Array(await response.arrayBuffer());
  const plaintext = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: file.slice(0, 12), additionalData: new TextEncoder().encode(id),
  }, key, file.slice(12));
  return new TextDecoder().decode(plaintext);
}
