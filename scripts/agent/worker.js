import { createHash } from 'node:crypto';

export function fingerprint(token) {
  if (!/^olt_[a-f0-9]{64}$/.test(token ?? '')) throw Error('Missing or invalid OLT_AGENT_TOKEN');
  return createHash('sha256').update(token).digest('hex');
}

export function createWorker(env, send = fetch, entries = false, now=Date.now, rpc = null) {
  const { OLT_AGENT_TOKEN: token, OLT_SUPABASE_URL: url, OLT_PUBLISHABLE_KEY: key } = env;
  fingerprint(token);
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key?.startsWith('sb_publishable_')) {
    throw Error('Set OLT_SUPABASE_URL and OLT_PUBLISHABLE_KEY');
  }
  const path = rpc || (entries ? '/rest/v1/rpc/add_entry' : '/rest/v1/rpc/agent_worker');
  let authStopped=false, notBefore=0;
  return async (op, args = {}) => {
    if(authStopped)throw Object.assign(Error('Worker connection stopped'),{status:401});
    if(now()<notBefore)throw Object.assign(Error('Worker is rate limited; wait '+Math.ceil((notBefore-now())/1000)+' seconds'),{status:429,retryAfter:Math.ceil((notBefore-now())/1000)});
    const payload = path.endsWith('workout_day_status') ? { args: { date: args.date || op } } : { op, args };
    const response = await send(url + path, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { apikey: key, 'x-agent-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      if([401,403].includes(response.status))authStopped=true;
      if(response.status===429){
        const value=response.headers.get('Retry-After');
        const seconds=value==null?60:Number(value);
        const delay=Number.isFinite(seconds)?Math.max(1,seconds*1000):Math.max(1000,Date.parse(value)-now()||60_000);
        notBefore=now()+delay;
      }
      throw Object.assign(Error('Worker request refused ('+response.status+')'+(response.status===429?'; wait '+Math.ceil((notBefore-now())/1000)+' seconds':authStopped?'; stop until re-paired':'')),{status:response.status,
        retryAfter:response.status===429?Math.ceil((notBefore-now())/1000):undefined});
    }
    return response.json();
  };
}

// One job per invocation. Only the transport sees the lease and token.
export async function processOne(call, respond) {
  const job = await call('claim');
  if (!job) return 'idle';
  const { id, lease, ...input } = job;
  const { answer, action } = await respond(input);
  if (typeof answer !== 'string' || !answer.trim() || answer.length > 4000 ||
      (action != null && (!input.actions || typeof action !== 'string'))) {
    throw Error('Invalid response');
  }
  await call('reply', { id, lease, answer, action });
  return 'replied';
}
