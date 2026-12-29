import {test} from 'node:test';
import assert from 'node:assert/strict';
import {watchBus} from '../scripts/agent/bus.js';

async function listener(t,peek,ttl=3600000){
  t.mock.timers.enable({apis:['setTimeout','Date'],now:100000});
  const controller=new AbortController();
  const checks=[],events=[];
  let wake,disconnected=false;
  class Socket {
    channel(){return this;}
    on(type,filter,fn){wake=fn;return this;}
    subscribe(fn){fn('SUBSCRIBED');}
    disconnect(){disconnected=true;}
  }
  const call=async op=>{
    if(op==='open')return {topic:'olt-'+crypto.randomUUID(),expires_at:new Date(Date.now()+ttl).toISOString()};
    assert.equal(op,'peek');
    checks.push(Date.now());
    return peek(checks.length);
  };
  const done=watchBus({OLT_SUPABASE_URL:'https://example.invalid'},e=>events.push(e),
    {signal:controller.signal,call,Client:Socket});
  const tick=async ms=>{t.mock.timers.tick(ms);await new Promise(resolve=>setImmediate(resolve));};
  await tick(0);
  t.after(()=>controller.abort());
  return {tick,checks,events,wake,done,closed:()=>disconnected};
}

test('an authenticated peek restarts the idle recovery window, including after a wake',async t=>{
  const {checks,wake,tick}=await listener(t,()=>null);
  await tick(200);
  await tick(899000);
  wake();wake();
  await tick(200);
  await tick(1000);
  assert.equal(checks.length,2);
  await tick(899000);
  assert.equal(checks.length,3);
  assert.equal(checks[2]-checks[1],900000);
});

test('a burst during peek schedules just one follow-up and never claims work',async t=>{
  const gate=Promise.withResolvers();
  const {checks,wake,tick,events}=await listener(t,n=>n===1?gate.promise:{kind:'result'});
  await tick(200);
  wake();wake();wake();
  await tick(10000);
  gate.resolve({kind:'ask'});await tick(0);
  await tick(9999);
  assert.equal(checks.length,1);
  await tick(1);await tick(20000);
  assert.equal(checks.length,2);
  assert.deepEqual(events,[{event:'ready',version:1},{event:'ready',version:1}]);
});

test('expiry stops the listener without another request or a late notification',async t=>{
  for (const slow of [false,true]){
    const gate=Promise.withResolvers();
    const {checks,tick,events,done,closed}=await listener(t,()=>slow?gate.promise:null,1000);
    const stopped=assert.rejects(done,{status:401});
    await tick(200);await tick(800);
    gate.resolve({kind:'reserve'});
    await stopped;
    assert.equal(closed(),true);
    assert.deepEqual(events,[]);
    assert.equal(checks.length,1);
    t.mock.timers.reset();
  }
});

test('transient retry cannot be rushed by wakes and rate limits stop all recovery',async t=>{
  const {checks,tick,wake,done}=await listener(t,n=>{throw Object.assign(Error('fixture'),{status:n===1?503:429});});
  const stopped=assert.rejects(done,{status:429});
  await tick(200);
  wake();await tick(20000);
  assert.equal(checks.length,1);
  await tick(4000);
  await stopped;
  wake();await tick(900000);
  assert.equal(checks.length,2);
});
