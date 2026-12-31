import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { catalog, withReads } from './catalog.js';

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

test('offline catalog separates the four MCP surfaces and their schemas', async () => {
  const tools=await catalog();
  const shared=['goals','history','reminders','rentals','shopping','workouts'].map(s=>'olt_read_'+s);
  for (const [mode,expected] of Object.entries({
    manual:shared, oauth:[...shared,'olt_read_today','olt_get_workout','olt_get_workout_status',
      'olt_gym_overview','olt_training_summary','olt_workout_history','olt_workout_progress',
      'olt_compare_athlete','olt_gym_benchmarks','olt_list_properties',
      'olt_rental_summary','olt_add_expense','olt_add_reminder','olt_add_rental_reminder','olt_add_shopping_item'],
    worker:['olt_claim','olt_receipt','olt_reply','olt_suggest'],
    entries:['olt_add_expense','olt_add_goal','olt_add_reminder','olt_add_rental_reminder'],
  })) {
    assert.deepEqual(tools[mode].map(t=>t.name).sort(),expected.sort());
    for(const tool of tools[mode]){
      assert.doesNotMatch(JSON.stringify(tool.inputSchema), /token|owner_id|user_id/);
      if(mode==='manual'||mode==='oauth'){
        assert.equal(tool.annotations.readOnlyHint,!tool.name.startsWith('olt_add_'));
        if(tool.name.startsWith('olt_read_'))assert.deepEqual(Object.keys(tool.inputSchema.properties),['offset']);
        assert.equal(tool.inputSchema.additionalProperties,false);
      }
    }
  }
});

test('a limited OAuth briefing uses the proxy, pages reminders and cannot invoke writes',async()=>{
  const calls=[];
  await withReads(true,['reminders','today'],(op,offset)=>{
    calls.push([op,offset]);
    if(op==='today')return {items:[{date:'2026-01-01',parts:[],stale:true}]};
    return {items:Array.from({length:11-offset},(_,i)=>({title:'Task '+(offset+i)}))};
  },async client=>{
    const names=(await client.listTools()).tools.map(t=>t.name).sort();
    assert.deepEqual(names,['olt_read_reminders','olt_read_today']);
    const page=async(name,offset=0)=>JSON.parse((await client.callTool({name,arguments:{offset}})).content[0].text);
    const first=await page('olt_read_reminders');
    assert.equal(first.records.length,10);
    assert.equal(first.nextOffset,10);
    const last=await page('olt_read_reminders',first.nextOffset);
    assert.deepEqual(last,{records:[{title:'Task 10'}],nextOffset:null});
    const gym=(await page('olt_read_today')).records[0];
    assert.equal(gym.stale,true);
    assert.equal(Object.hasOwn(gym,'reserved'),false);
    for(const name of ['olt_read_history','olt_add_reminder','olt_claim']){
      await assert.rejects(page(name),error=>error.code===-32602);
    }
    assert.deepEqual(calls,[['reminders',0],['reminders',10],['today',0]]);
  });
});

test('manual discovery still respects a single granted scope',async()=>{
  await withReads(false,['shopping'],()=>({items:[{title:'bread'}]}),async client=>{
    assert.deepEqual((await client.listTools()).tools.map(t=>t.name),['olt_read_shopping']);
    const result=await client.callTool({name:'olt_read_shopping',arguments:{}});
    assert.equal(JSON.parse(result.content[0].text).records[0].title,'bread');
  });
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

test('OAuth add-only client sees one tool and gets a bounded receipt through the proxy',async()=>{
  const inputs=[];
  await withReads(true,['add_reminder'],(op,offset,args)=>{
    inputs.push({op,args});return {status:'added'};
  },async client=>{
    assert.deepEqual((await client.listTools()).tools.map(t=>t.name),['olt_add_reminder']);
    const args={title:'Fixture',source_ref:'calendar:1'};
    const result=await client.callTool({name:'olt_add_reminder',arguments:args});
    assert.deepEqual(JSON.parse(result.content[0].text),{status:'added'});
    await assert.rejects(client.callTool({name:'olt_read_reminders',arguments:{}}));
    assert.deepEqual(inputs,[{op:'add_reminder',args}]);
  });
});
