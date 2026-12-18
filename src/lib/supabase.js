import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.warn('Supabase env vars missing — running in offline/local mode only');
}

export const supabase = url && key ? createClient(url, key, {
  // Keep the SDK's existing storage key so upgrades preserve signed-in sessions.
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;
