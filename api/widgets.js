import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {bundledWorkout} from '../supabase/functions/olt-widgets/normalize.js';
import {widgets as catalog,widgetLayout,parseView} from '../supabase/functions/olt-widgets/layout.js';
export default async function widgets(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json');
  const reply=(status,value)=>res.status(status).json(value);
  if(req.method!=='GET')return reply(405,{error:'method'});
  const token=req.headers.authorization;
  if(typeof token!=='string'||!/^Bearer olt_widget_[a-f0-9]{64}$/.test(token))return reply(401,{error:'unauthorized'});
  const kind=req.query?.kind;
  if(typeof kind!=='string'||(kind!=='layout'&&!Object.hasOwn(catalog,kind)))return reply(400,{error:'widget'});
  async function read(kind){
  try{
    const url=process.env.VITE_SUPABASE_URL+'/functions/v1/olt-widgets?kind='+kind;
    const response=await fetch(url,{headers:{Authorization:token},redirect:'error',signal:AbortSignal.timeout(8500)});
    if(!response.ok)return {status:[401,403,429].includes(response.status)?response.status:503,retryAfter:response.status===429?Number(response.headers.get('Retry-After'))||60:0};
    let record=await response.json();
    if(record.kind!==kind)return {status:503};
    if(kind==='workout'&&record.state==='fallback'){
      const feed=JSON.parse(await readFile(join(process.cwd(),'public/workout/data.json'),'utf8'));
      record=bundledWorkout(record,feed);
    }
    return {status:200,record:{...record,checkedAt:new Date().toISOString()}};
  }catch{return {status:503};}
  }
  if(kind==='layout'){
    if(!parseView(req.query?.view))return reply(400,{error:'widget'});
    const results=[];
    const layout=await widgetLayout(req.query?.view,async kind=>{const result=await read(kind);results.push(result);return result;});
    const delay=Math.max(0,...results.map(result=>result.retryAfter||0));
    if(delay)res.setHeader('Retry-After',String(delay));
    // A mixed layout still displays independently authorized panels.
    if(results.length&&results.every(result=>result.status===429))return reply(429,{error:'rate_limited'});
    if(results.length&&results.every(result=>[401,403].includes(result.status)))return reply(401,{error:'unauthorized'});
    return reply(200,layout);
  }
  const result=await read(kind);
  if(result.retryAfter)res.setHeader('Retry-After',String(result.retryAfter));
  return reply(result.status,result.record||{error:result.status===401?'unauthorized':'unavailable'});
}
