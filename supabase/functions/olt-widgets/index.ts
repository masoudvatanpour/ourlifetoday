import {handle} from './handler.js';
async function read(digest_hex:string,widget_kind:string){
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const response=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/olt_widget_read',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({digest_hex,widget_kind}),
  });
  if(!response.ok)throw Error('Unavailable');
  return response.json();
}
Deno.serve(req=>handle(req,read));
