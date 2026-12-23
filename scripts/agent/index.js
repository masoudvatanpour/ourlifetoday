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
    throw Error('Expected generate, fingerprint, mcp, entries, once, claim, reply, suggest or receipt');
  }
  let input = '';
  if (op !== 'claim') {
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) input += chunk;
  }
  console.log(JSON.stringify(await call(op, input ? JSON.parse(input) : {})));
}

main(process.argv[2]).catch(error => {
  // Never print response bodies, raw tokens or input. The scheduler must
  // observe these distinct exit codes and respect the retry delay.
  if(error?.status===429){
    console.error('Agent rate limited. Retry after '+(error.retryAfter||60)+' seconds.');
    process.exitCode=75;
  }else if([401,403].includes(error?.status)){
    console.error('Agent authorization failed. Stop scheduled calls until re-paired.');
    process.exitCode=77;
  }else{
    console.error('Agent operation failed. Check the command, vault bindings, connection and input.');
    process.exitCode=1;
  }
});
