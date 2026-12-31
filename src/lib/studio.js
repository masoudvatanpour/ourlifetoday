import { supabase } from './supabase';

// The database enforces the Google identity. Never put the key into browser storage.
export async function openStudioFile(id, signal, ownerId) {
  const { data, error } = await supabase.from('studio_access').select('user_id,package_key,studio_role').abortSignal(signal).maybeSingle();
  if (error) throw error;
  if (!data || (ownerId && (data.user_id !== ownerId || data.studio_role !== 'owner'))) return null;
  const shared = data.studio_role === 'builder';
  if (shared && id === 'classic-stories') return null;
  const bytes = Uint8Array.from(data.package_key.match(/../g), byte => parseInt(byte, 16));
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
  let file;
  if (shared) {
    const copy = await supabase.from('studio_copies').select('ciphertext')
      .eq('user_id',data.user_id).eq('file_id',id).abortSignal(signal).maybeSingle();
    if (copy.error) throw copy.error;
    if (!copy.data) return null;
    file = Uint8Array.from(atob(copy.data.ciphertext), c=>c.charCodeAt(0));
  } else {
    const response = await fetch('/packages/' + id + '.bin', { signal, cache: 'no-store' });
    if (!response.ok) throw Error('Package unavailable');
    file = new Uint8Array(await response.arrayBuffer());
  }
  const plaintext = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: file.slice(0, 12), additionalData: new TextEncoder().encode(id),
  }, key, file.slice(12));
  return { content:new TextDecoder().decode(plaintext), shared, owner:data.studio_role === 'owner' };
}

export async function studioFile(id, signal, ownerId) {
  return (await openStudioFile(id, signal, ownerId))?.content;
}
