import { createHash } from 'node:crypto';

export function fingerprint(token) {
  if (!/^olt_[a-f0-9]{64}$/.test(token ?? '')) throw Error('Missing or invalid OLT_AGENT_TOKEN');
  return createHash('sha256').update(token).digest('hex');
}

export function createWorker(env, send = fetch, mode = false) {
  const { OLT_AGENT_TOKEN: token, OLT_SUPABASE_URL: url, OLT_PUBLISHABLE_KEY: key } = env;
  fingerprint(token);
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key?.startsWith('sb_publishable_')) {
    throw Error('Set OLT_SUPABASE_URL and OLT_PUBLISHABLE_KEY');
  }
  return async (op, args = {}) => {
    const notifications = mode === 'notifications';
    if (notifications && (op !== 'notification_snapshot' || !/^\d{4}-\d{2}-\d{2}$/.test(args.p_today) ||
        Object.keys(args).some(key => key !== 'p_today'))) throw Error('Invalid notification read');
    const rpc = notifications ? 'worker_notification_snapshot' : mode === true ? 'add_entry' : 'agent_worker';
    const response = await send(url + '/rest/v1/rpc/' + rpc, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { apikey: key, 'x-agent-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify(notifications ? args : { op, args }),
    });
    if (!response.ok) throw Error('Worker request refused (' + response.status + ')');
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
