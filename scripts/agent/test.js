import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('workout-day helper posts a bounded date to the metered Muse read contract', async () => {
  const { createWorker } = await import('./worker.js');
  const env = { OLT_AGENT_TOKEN: 'olt_' + randomBytes(32).toString('hex'), OLT_SUPABASE_URL: 'https://abc.supabase.co', OLT_PUBLISHABLE_KEY: 'sb_publishable_test' };
  const call = createWorker(env, async (url, options) => {
    assert.equal(url, 'https://abc.supabase.co/rest/v1/rpc/workout_day_status');
    assert.equal(options.headers['x-agent-token'], env.OLT_AGENT_TOKEN);
    assert.equal(options.body, '{"args":{"date":"2026-12-24"}}');
    return Response.json({ reserved: true, skipped: true, class_start: 't0', class_end: 't1', result_sent: false, check_skipped_first: true });
  }, false, Date.now, '/rest/v1/rpc/workout_day_status');
  const status = await call('2026-12-24', { date: '2026-12-24' });
  assert.equal(status.skipped, true);
  assert.equal(status.check_skipped_first, true);
});

test('MCP worker starts over stdio with only the four scoped tools', async t => {
  const client = new Client({ name:'test', version:'1' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command:process.execPath, args:['index.js','mcp'],
    env:{
      OLT_AGENT_TOKEN: 'olt_' + randomBytes(32).toString('hex'),
      OLT_SUPABASE_URL: 'https://example.supabase.co',
      OLT_PUBLISHABLE_KEY:'sb_publishable_test',
    },
  }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(),['olt_claim','olt_receipt','olt_reply','olt_suggest']);
  for (const tool of tools) {
    assert.doesNotMatch(JSON.stringify(tool.inputSchema), /token|owner_id|user_id/);
  }
});
test('MCP worker starts over stdio with only the four add actions in entries mode', async t => {
  const client = new Client({ name:'test', version:'1' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command:process.execPath, args:['index.js','entries'],
    env:{
      OLT_AGENT_TOKEN: 'olt_' + randomBytes(32).toString('hex'),
      OLT_SUPABASE_URL: 'https://example.supabase.co',
      OLT_PUBLISHABLE_KEY:'sb_publishable_test',
    },
  }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(),['olt_add_expense','olt_add_goal','olt_add_reminder','olt_add_rental_reminder']);
  for (const tool of tools) {
    assert.doesNotMatch(JSON.stringify(tool.inputSchema), /token|owner_id|user_id/);
  }
});

test('official Streamable HTTP client discovers only approved reads and gets bounded JSON', async t=>{
  const { StreamableHTTPClientTransport }=await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const { handle }=await import('../../supabase/functions/olt-mcp/handler.js');
  const client=new Client({name:'test',version:'1'});
  t.after(()=>client.close());
  const transport=new StreamableHTTPClientTransport(new URL('https://example.test/functions/v1/olt-mcp'),{
    requestInit:{headers:{Authorization:'Bearer olt_read_'+randomBytes(32).toString('hex')}},
    fetch:(url,init)=>handle(new Request(url,init),async(_,op)=>op==='discover'?
      {scopes:['shopping']}:{items:Array(11).fill({title:'bread'})}),
  });
  await client.connect(transport);
  const {tools}=await client.listTools();
  assert.deepEqual(tools.map(t=>t.name),['olt_read_shopping']);
  const result=await client.callTool({name:tools[0].name,arguments:{}});
  const page=JSON.parse(result.content[0].text);
  assert.equal(page.records.length,10);
  assert.equal(page.nextOffset,10);
});
