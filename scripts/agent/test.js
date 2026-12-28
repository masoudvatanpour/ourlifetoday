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

test('bus wake is a hint only, coalesces bursts, and never passes credentials or claims jobs',async()=>{
  const {watchBus}=await import('./bus.js');
  const controller=new AbortController(), calls=[],events=[];
  const env={OLT_SUPABASE_URL:'https://example.supabase.co',OLT_PUBLISHABLE_KEY:'sb_publishable_example'};
  class Socket {
    constructor(url,options){assert.deepEqual(options.params,{apikey:env.OLT_PUBLISHABLE_KEY});}
    channel(){return this;}
    on(_,filter,cb){assert.equal(filter.event,'wake');this.wake=cb;return this;}
    subscribe(cb){cb('SUBSCRIBED');this.wake({command:'ignored'});this.wake({});}
    disconnect(){}
  }
  const call=async op=>{
    calls.push(op);
    if(op==='open')return {topic:'olt-'+crypto.randomUUID(),expires_at:new Date(Date.now()+60000).toISOString()};
    return {kind:'reserve',detail:'private'};
  };
  await watchBus(env,event=>{events.push(event);controller.abort();},{signal:controller.signal,Client:Socket,call});
  assert.deepEqual(calls,['open','peek']);
  assert.deepEqual(events,[{event:'ready',version:1}]);
});

test('signed relay sends only ready, retries with the same delivery ID, refuses stale or modified input',async()=>{
  const {relay,verifyWake}=await import('./relay.js');
  const secret=randomBytes(32).toString('hex'),env={OLT_WAKE_URL:'https://receiver.invalid/events',OLT_WAKE_SECRET:secret};
  const ids=[];
  await relay(env,async(url,req)=>{
    assert.equal(req.redirect,'error');
    const headers=new Headers(req.headers);
    const id=verifyWake(req.body,headers,[secret]);
    assert.ok(id);
    ids.push(id);
    assert.equal(verifyWake(req.body+'!',headers,[secret]),null);
    assert.equal(verifyWake(req.body,headers,[secret],Date.now()+302000),null);
    assert.deepEqual(JSON.parse(req.body),{event:'ready',version:1});
    return new Response(null,{status:ids.length===1?503:202});
  },async()=>{})();
  assert.equal(ids.length,2);
  assert.equal(ids[0],ids[1]);
  assert.throws(()=>relay({...env,OLT_WAKE_URL:'http://receiver.invalid'}));
});
