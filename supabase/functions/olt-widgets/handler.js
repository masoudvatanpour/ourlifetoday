import {normalizeWorkout} from './normalize.js';
const kinds=new Set(['workout','reminders','library','counters','yearly_goals']);
const reply=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store',...extra}});
export async function handle(req,read){
  if(req.method!=='GET')return reply(405,{error:'method'});
  const token=req.headers.get('Authorization')?.match(/^Bearer (olt_widget_[a-f0-9]{64})$/)?.[1];
  if(!token)return reply(401,{error:'unauthorized'});
  const kind=new URL(req.url).searchParams.get('kind');
  if(!kinds.has(kind))return reply(400,{error:'widget'});
  try{
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    const digest=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    const record=await read(digest,kind);
    if(!record)return reply(401,{error:'unauthorized'});
    if(record.rate_limited===true)return reply(429,{error:'rate_limited'},{'Retry-After':String(Number.isInteger(record.retry_after)&&record.retry_after>0?record.retry_after:60)});
    if(record.kind!==kind)return reply(503,{error:'unavailable'});
    return reply(200,normalizeWorkout(record));
  }catch{return reply(503,{error:'unavailable'});}
}
