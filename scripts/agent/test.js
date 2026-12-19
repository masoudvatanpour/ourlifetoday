import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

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

test('notification MCP worker advertises only a read-only snapshot tool', async t => {
  const client = new Client({ name:'test', version:'1' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command:process.execPath, args:['index.js','notifications-mcp'],
    env:{
      OLT_AGENT_TOKEN: 'olt_' + randomBytes(32).toString('hex'),
      OLT_SUPABASE_URL: 'https://example.supabase.co',
      OLT_PUBLISHABLE_KEY:'sb_publishable_test',
    },
  }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), ['olt_notification_snapshot']);
  assert.equal(tools[0].annotations.readOnlyHint, true);
  assert.doesNotMatch(JSON.stringify(tools[0].inputSchema), /token|owner_id|user_id/);
});
