// Offline inspection of actual MCP discovery. No account, token or network needed.
import { randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { proxy } from '../../api/mcp.js';
import { handle } from '../../supabase/functions/olt-mcp/handler.js';

const manual = ['shopping','reminders','rentals','workouts','goals','history'];
import { operations } from '../../supabase/functions/olt-mcp/operations.js';
const delegated = ['today', ...manual, ...Object.keys(operations)];
const secret = () => randomBytes(32).toString('hex');

// Use the web proxy for OAuth and the function root for manual credentials.
// Only the database call is simulated. Never forward to an actual backend.
export async function withReads(oauth, scopes, read, inspect) {
  const path = oauth ? 'https://olt.invalid/mcp' : 'https://db.invalid/functions/v1/olt-mcp';
  const client = new Client({name:'olt-offline-catalog',version:'1'});
  const run = req => handle(req, (_,op,offset,args) => {
    if (op === 'discover') return {scopes};
    return scopes.includes(op) ? read(op,offset,args) : {status:'denied'};
  }, oauth);
  const transport = new StreamableHTTPClientTransport(new URL(path), {
    requestInit:{headers:{authorization:'Bearer '+(oauth?'olt_at_':'olt_read_')+secret()}},
    fetch:(url,init) => {
      const req = new Request(url,init);
      return oauth ? proxy(req,'mcp',(u,opts)=>run(new Request(u,opts)),'https://db.invalid') : run(req);
    },
  });
  try {
    await client.connect(transport);
    return await inspect(client);
  } finally { await client.close(); }
}

async function localTools(mode) {
  const client = new Client({name:'olt-offline-catalog',version:'1'});
  try {
    await client.connect(new StdioClientTransport({
      command:process.execPath, args:[fileURLToPath(new URL('./index.js',import.meta.url)),mode],
      env:{OLT_AGENT_TOKEN:'olt_'+secret(),OLT_SUPABASE_URL:'https://example.supabase.co',OLT_PUBLISHABLE_KEY:'sb_publishable_fixture'},
    }));
    return (await client.listTools()).tools;
  } finally { await client.close(); }
}

export async function catalog() {
  const list = async client => (await client.listTools()).tools;
  const empty = () => ({items:[]});
  return {
    oauth:await withReads(true,delegated,empty,list),
    manual:await withReads(false,manual,empty,list),
    entries:await localTools('entries'),
    worker:await localTools('mcp'),
  };
}

if (import.meta.main) console.log(JSON.stringify(await catalog(),null,2));
