import {createClient} from 'npm:@supabase/supabase-js@2.103.3';
import {handler} from './handler.js';

const env=(name:string)=>Deno.env.get(name);
const url=env('SUPABASE_URL')!;
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const service=createClient(url,env('SUPABASE_SERVICE_ROLE_KEY')!,options);
const auth=createClient(url,env('SUPABASE_ANON_KEY')!,options);
// Browser calls require a verified user, checked again against the sole Studio
// owner in SQL. Database hints require a one-use, short-lived dispatch nonce.
Deno.serve(handler({
  env,
  async credential(operation:string,actor:string|null,run_id:string|null,candidate:string|null){
    const {data,error}=await service.rpc('olt_pushpress_credential',{operation,actor,run_id,candidate});
    if(error)throw Error(error.message==='check first'?'check_first':'control');
    return data;
  },
  async reference(date:string){
    const {data,error}=await service.from('workout_schedule').select('payload').eq('id',1).single();
    if(error||!Array.isArray(data?.payload?.sessions))throw Error('class_clock');
    return data.payload.sessions.filter((x:{date:string,class_type:string})=>x.date===date&&x.class_type==='CrossFit');
  },
  async authorize(header:string|null){
    if(!header?.startsWith('Bearer '))return null;
    const {data,error}=await auth.auth.getUser(header.slice(7));
    return error||data.user?.is_anonymous?null:data.user?.id;
  },
  async control(op:string,a:Record<string,unknown>){
    const {data,error}=await service.rpc('olt_pp_control',{op,a});
    if(error){
      const known=['denied','inactive','busy','stale'];
      const code=error.message==='check first'?'check_first':known.find(k=>error.message?.includes(k));
      throw Error(code||'control');
    }
    return data;
  }
}));
