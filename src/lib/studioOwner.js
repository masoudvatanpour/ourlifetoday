import { supabase } from './supabase';

export async function isStudioOwner(userId,signal) {
  const {data,error}=await supabase.from('studio_access').select('user_id,studio_role')
    .eq('user_id',userId).abortSignal(signal).maybeSingle();
  if(error) throw error;
  return data?.user_id===userId && data.studio_role==='owner';
}
