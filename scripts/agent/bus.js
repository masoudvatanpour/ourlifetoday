import { createWorker } from './worker.js';

// The socket never gets a pairing credential. A broadcast is an untrusted
// hint; only the authenticated inbox can cause a job to be handed to the host.
export function busClient(env, send = fetch) {
  return createWorker(env, send, false, Date.now, '/rest/v1/rpc/agent_bus');
}

export async function watchBus(env, notify, {signal, call = busClient(env), Client} = {}) {
  const {topic, expires_at} = await call('open');
  if (!/^olt-[0-9a-f-]{36}$/.test(topic) || !Number.isFinite(Date.parse(expires_at))) throw Error('Bad route');
  const Socket = Client || (await import('@supabase/realtime-js')).RealtimeClient;
  const socket = new Socket(env.OLT_SUPABASE_URL.replace(/^https:/,'wss:')+'/realtime/v1', {
    params:{apikey:env.OLT_PUBLISHABLE_KEY},
    reconnectAfterMs: n => Math.min(60000,1000*2**Math.min(n,6))+Math.random()*1000,
  });
  return new Promise((resolve,reject)=>{
    let closed=false, busy=false, dirty=false, timer, last=0, failures=0, disconnects=0;
    const stop=error=>{
      if(closed)return;
      closed=true;
      clearTimeout(timer);
      clearInterval(reconcile);
      signal?.removeEventListener('abort',abort);
      socket.disconnect();
      if(error)reject(error); else resolve();
    };
    const abort=()=>stop();
    const schedule=()=>{
      if(closed)return;
      dirty=true;
      if(busy || timer)return;
      timer=setTimeout(check,Math.max(200,last+20000-Date.now()));
    };
    const check=async()=>{
      timer=null;
      if(closed)return;
      if(Date.now()>=Date.parse(expires_at))return stop(Object.assign(Error('Expired'),{status:401}));
      busy=true;
      dirty=false;
      last=Date.now();
      try {
        const ready=await call('peek');
        if(!closed && ready && ['reserve','result','ask'].includes(ready.kind))await notify({event:'ready',version:1});
        failures=0;
      } catch(error) {
        if(error.terminal||[401,403,429].includes(error.status)||++failures>=4)return stop(error);
        last=Date.now()+Math.random()*2000+1000*2**failures;
        dirty=true;
      } finally {
        busy=false;
        if(dirty)schedule();
      }
    };
    // 96 idle checks per 24 hours, within the shared 360-call ceiling.
    const reconcile=setInterval(schedule,15*60*1000);
    if(signal?.aborted)return stop();
    signal?.addEventListener('abort',abort,{once:true});
    try {
      socket.channel(topic).on('broadcast',{event:'wake'},schedule).subscribe(status=>{
        if(status==='SUBSCRIBED'){disconnects=0;schedule();}
        else if(['CLOSED','CHANNEL_ERROR','TIMED_OUT'].includes(status)&&++disconnects>=6)stop(Error('Listener offline'));
      });
      schedule();
    } catch(error){stop(error);}
  });
}

export async function busCommand(env, op) {
  const call=busClient(env);
  if(op==='watch'||op==='relay') {
    const controller=new AbortController();
    process.once('SIGTERM',()=>controller.abort());
    process.once('SIGINT',()=>controller.abort());
    const notify=op==='relay'?(await import('./relay.js')).relay(env):event=>console.log(JSON.stringify(event));
    return watchBus(env,notify,{call,signal:controller.signal});
  }
  if(!['peek','claim','complete'].includes(op))throw Error('Expected watch, peek, claim or complete');
  if(op==='claim' && process.stdout.isTTY)throw Error('Pipe private output to the worker');
  let input='';
  if(op==='complete')for await(const chunk of process.stdin){
    input+=chunk;
    if(input.length>16384)throw Error('Too large');
  }
  console.log(JSON.stringify(await call(op,input?JSON.parse(input):{})));
}
