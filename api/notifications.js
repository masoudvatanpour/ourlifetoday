import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { workoutNotificationId, validDay } from '../src/lib/workoutNotifications.js';

const readGymFeed = async () => JSON.parse(await readFile(join(process.cwd(),'public/workout/data.json'),'utf8'));
const order = (a,b) => Number(b.needs_attention) - Number(a.needs_attention)
  || (a.due_date || '9999').localeCompare(b.due_date || '9999')
  || a.app.localeCompare(b.app) || a.id.localeCompare(b.id);

// One feed for the directory and assistants. Database authorization tells
// us whether gym metadata may be read. Never load it for other users.
export async function aggregateNotifications(base, readFeed = readGymFeed) {
  const { workout_import: access, ...snapshot } = base;
  if (!access?.allowed) return snapshot;
  const workout = snapshot.apps.find(app=>app.app==='workouts' && app.state==='available');
  if (!workout) throw Error('Invalid workout scope');
  try {
    const feed = await readFeed();
    if (!Array.isArray(feed?.days) || !feed.days.every(day=>validDay(day?.date) && Array.isArray(day.parts))) throw Error('Invalid import');
    const today = snapshot.local_date;
    const future = new Date(today+'T00:00:00Z');
    future.setUTCDate(future.getUTCDate()+365);
    const end = future.toISOString().slice(0,10);
    const personal = new Set(access.personal_days || []);
    const seen = new Set(access.seen_ids || []);
    const uniqueDays = new Map(feed.days.filter(day=>day.parts.length>0
      && day.date>=today && day.date<=end && !personal.has(day.date)).map(day=>[day.date,day]));
    const newItems=[];
    for (const day of uniqueDays.values()) {
      const id=await workoutNotificationId(day);
      if (!id) throw Error('Invalid workout data');
      if (!seen.has(id)) newItems.push({app:'workouts',id,title:'New gym workout',due_date:day.date,
        href:'/workout/?day='+day.date,needs_attention:true,status:'new'});
    }
    const n=newItems.length;
    const total=snapshot.notification_count+n;
    return {...snapshot,notification_count:total,open_count:snapshot.open_count+n,
      attention_count:snapshot.attention_count+n,truncated:total>50,
      apps:snapshot.apps.map(app=>app===workout ? {...app,open_count:app.open_count+n,
        attention_count:app.attention_count+n} : app),
      items:[...snapshot.items,...newItems].sort(order).slice(0,50)};
  } catch {
    return {...snapshot,partial:true,
      apps:snapshot.apps.map(app=>app===workout ? {...app,state:'import_unavailable'} : app)};
  }
}

// Send credentials only to the project's trusted Supabase origin. The
// gateway verifies the Google JWT or independently provisioned agent token.
export function createNotificationHandler({send=fetch, readFeed=readGymFeed, env=process.env}={}) {
  return async (req,res) => {
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Vary','Authorization, X-Agent-Token');
    res.setHeader('X-Content-Type-Options','nosniff');
    if (req.method!=='POST') return res.status(405).end();
    const authorization=req.headers.authorization, token=req.headers['x-agent-token'];
    if (Boolean(authorization)===Boolean(token)
      || (authorization && (typeof authorization!=='string' || !/^Bearer [A-Za-z0-9._-]+$/.test(authorization)))
      || (token && (typeof token!=='string' || !/^olt_[a-f0-9]{64}$/.test(token)))) return res.status(401).end();
    let args;
    try { args=typeof req.body==='string'?JSON.parse(req.body):req.body; }
    catch { return res.status(400).end(); }
    if (!args || Object.keys(args).length!==1 || !validDay(args.p_today)) return res.status(400).end();
    const url=env.VITE_SUPABASE_URL, key=env.VITE_SUPABASE_ANON_KEY;
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url || '') || !key) return res.status(503).end();
    try {
      const rpc=token?'worker_notification_snapshot':'notification_snapshot';
      const response=await send(url+'/rest/v1/rpc/'+rpc,{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{apikey:key,'Content-Type':'application/json',
          ...(token?{'x-agent-token':token}:{authorization})},
        body:JSON.stringify(args),
      });
      if (!response.ok) return res.status([400,401,403].includes(response.status)?403:503).end();
      const base=await response.json();
      if (base?.schema_version!==2 || !Array.isArray(base.apps) || !Number.isSafeInteger(base.notification_count))
        return res.status(503).end();
      return res.status(200).json(await aggregateNotifications(base,readFeed));
    } catch { return res.status(503).end(); }
  };
}
export default createNotificationHandler();
