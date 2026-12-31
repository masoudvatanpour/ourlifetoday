// Fixed public client registration, pinned to the published ChatGPT metadata.
// No caller-controlled fetches, dynamic redirect URLs or general Supabase sessions.
export const issuer='https://ourlifetoday.com';
export const resource=issuer+'/mcp';
export const client='https://chatgpt.com/oauth/client.json';
export const callback='https://chatgpt.com/connector_platform_oauth_redirect';
// Trusted registrations only. The DB allowlist must agree before enabling a client.
const registrations=[Object.freeze({id:client,callback,name:'ChatGPT',provider:'OpenAI'})];
export const registration=id=>registrations.find(entry=>entry.id===id);
export const scope='olt.read';
const once=p=>new Set(p.keys()).size===p.size;
const binding=p=>once(p) && registration(p.get('client_id')) &&
  (!p.has('resource') || p.get('resource')===resource) &&
  !['request','request_uri','client_secret','client_assertion','authorization_details'].some(k=>p.has(k)) &&
  (!p.has('scope') || p.get('scope').split(' ').every(s=>[scope,'olt.add','offline_access'].includes(s)) && p.get('scope').split(' ').includes(scope));

export function authorization(search) {
  if(!search || search.length>8192) return null;
  const p=new URLSearchParams(search);
  if(!binding(p) || p.get('redirect_uri')!==registration(p.get('client_id')).callback || p.get('response_type')!=='code' ||
    (p.has('response_mode') && p.get('response_mode')!=='query') ||
    p.get('code_challenge_method')!=='S256' || !/^[A-Za-z0-9_-]{43}$/.test(p.get('code_challenge')||'') ||
    !p.get('state') || p.get('state').length>4096) return null;
  return {...(p.get('scope')?.split(' ').includes('olt.add')?{allowAdd:true}:{}),clientId:p.get('client_id'),challenge:p.get('code_challenge'),state:p.get('state')};
}
export function returnURL(clientId,state,code) {
  const url=new URL(registration(clientId).callback);
  url.search=new URLSearchParams({iss:issuer,state,...(code?{code}:{error:'access_denied'})}).toString();
  return url.href;
}
const digest=async str=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str)));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store',Pragma:'no-cache'}});
const error=(name='invalid_request')=>reply(400,{error:name});

export async function exchange(req,rpc){
  if(req.method!=='POST' || new URL(req.url).search || req.headers.has('authorization') ||
    req.headers.get('content-type')?.split(';')[0].trim()!=='application/x-www-form-urlencoded') return error();
  const reader=req.body?.getReader();
  if(!reader) return error();
  const bytes=new Uint8Array(8192);
  let n=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done) break;
    if(n+value.length>bytes.length){await reader.cancel();return error();}
    bytes.set(value,n); n+=value.length;
  }
  const p=new URLSearchParams(new TextDecoder().decode(bytes.subarray(0,n)));
  if(!binding(p)) return error();
  const kind=p.get('grant_type');
  let credential,proof=null;
  if(kind==='authorization_code'){
    credential=p.get('code');
    const verifier=p.get('code_verifier');
    if(p.get('redirect_uri')!==registration(p.get('client_id')).callback || !/^olt_code_[a-f0-9]{64}$/.test(credential||'') ||
      !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier||'')) return error('invalid_grant');
    proof=btoa(String.fromCharCode(...await digest(verifier))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  } else if(kind==='refresh_token'){
    credential=p.get('refresh_token');
    if(!/^olt_rt_[a-f0-9]{64}$/.test(credential||'')) return error('invalid_grant');
  } else return error('unsupported_grant_type');
  const access_token='olt_at_'+random(),refresh_token='olt_rt_'+random();
  const granted=await rpc('olt_exchange_v2',{wants_add:p.has('scope')?p.get('scope').split(' ').includes('olt.add'):null,requested_client:p.get('client_id'),kind,proof,presented:hex(await digest(credential)),
    access_digest:hex(await digest(access_token)),refresh_digest:hex(await digest(refresh_token))});
  if(granted==='invalid_scope')return error('invalid_scope');
  if(![scope,'olt.read olt.add'].includes(granted)) return error('invalid_grant');
  return reply(200,{access_token,refresh_token,token_type:'Bearer',expires_in:900,scope:granted});
}
