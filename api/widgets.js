import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {bundledWorkout} from '../supabase/functions/olt-widgets/normalize.js';
export default async function widgets(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json');
  const reply=(status,value)=>res.status(status).json(value);
  if(req.method!=='GET')return reply(405,{error:'method'});
  const token=req.headers.authorization;
  if(typeof token!=='string'||!/^Bearer olt_widget_[a-f0-9]{64}$/.test(token))return reply(401,{error:'unauthorized'});
  const kind=req.query?.kind;
  if(!['workout','reminders','library'].includes(kind))return reply(400,{error:'widget'});
  try{
    const url=process.env.VITE_SUPABASE_URL+'/functions/v1/olt-widgets?kind='+kind;
    const response=await fetch(url,{headers:{Authorization:token},redirect:'error',signal:AbortSignal.timeout(8500)});
    if(!response.ok)return reply([401,429].includes(response.status)?response.status:503,{error:response.status===401?'unauthorized':'unavailable'});
    let record=await response.json();
    if(record.kind!==kind)return reply(503,{error:'unavailable'});
    if(kind==='workout'&&record.state==='fallback'){
      const feed=JSON.parse(await readFile(join(process.cwd(),'public/workout/data.json'),'utf8'));
      record=bundledWorkout(record,feed);
    }
    return reply(200,{...record,checkedAt:new Date().toISOString()});
  }catch{return reply(503,{error:'unavailable'});}
}
