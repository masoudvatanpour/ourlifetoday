import { randomBytes } from 'node:crypto';
import { createWorker, fingerprint, processOne } from './worker.js';

async function main(op) {
  if (op === 'generate') {
    if (process.stdout.isTTY) throw Error('Pipe generate directly to a secret manager');
    process.stdout.write('olt_' + randomBytes(32).toString('hex'));
    return;
  }
  if (op === 'fingerprint') return console.log(fingerprint(process.env.OLT_AGENT_TOKEN));
  if (op === 'entries') {
    const { serveEntries } = await import('./entries.js');
    return serveEntries(createWorker(process.env, fetch, true));
  }
  if (op === 'notifications' || op === 'notifications-mcp') {
    const { serveNotifications, localDate } = await import('./notifications.js');
    const read = createWorker(process.env, fetch, 'notifications');
    if (op === 'notifications-mcp') return serveNotifications(read);
    return console.log(JSON.stringify(await read('notification_snapshot', { p_today: localDate() })));
  }
  const call = createWorker(process.env);
  if (op === 'once') {
    const { execFile } = await import('node:child_process');
    const { isAbsolute } = await import('node:path');
    const handler = process.argv[3];
    if (!handler || !isAbsolute(handler)) throw Error('Expected an absolute executable path');
    const result = await processOne(call, input => new Promise((resolve, reject) => {
      const child = execFile(handler, [], {
        env: { PATH: process.env.PATH }, timeout: 210000, maxBuffer: 32768,
      }, (err, output) => {
        if (err) return reject(err);
        try { resolve(JSON.parse(output)); } catch (e) { reject(e); }
      });
      child.stdin.on('error', reject);
      child.stdin.end(JSON.stringify(input));
    }));
    return console.log(result);
  }
  if (op === 'mcp') {
    const { serve } = await import('./mcp.js');
    return serve(call);
  }
  if (!['claim','reply','suggest','receipt'].includes(op)) {
    throw Error('Expected generate, fingerprint, mcp, entries, notifications, notifications-mcp, once, claim, reply, suggest or receipt');
  }
  let input = '';
  if (op !== 'claim') {
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) input += chunk;
  }
  console.log(JSON.stringify(await call(op, input ? JSON.parse(input) : {})));
}

main(process.argv[2]).catch(() => {
  console.error('Agent operation failed. Check the command, vault bindings, connection and input.');
  process.exitCode = 1;
});
