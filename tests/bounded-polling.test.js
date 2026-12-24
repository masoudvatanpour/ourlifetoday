import test from 'node:test';
import assert from 'node:assert/strict';
import {startBoundedPoll,pollPolicies,retryAfterMs,resumePollingAfterAuth,resumePollingAfterSessionRefresh} from '../src/lib/boundedPolling.js';
const day=86_400_000;
let sequence=0;
function harness(policy,read,options={}){
  let now=day*20000+1000,id=0;
  const tasks=new Map(),storage=new Map();
  const doc=Object.assign(new EventTarget(),{hidden:false});
  const win=Object.assign(new EventTarget(),{navigator:{onLine:true}});
  const calls=[],errors=[];
  const key='test-'+(++sequence);
  const params={key,policy,read:async signal=>{calls.push(now);return read(signal);},
    now:()=>now,random:()=>.5,schedule:(fn,ms)=>{tasks.set(++id,{fn,at:now+ms});return id;},cancel:id=>tasks.delete(id),
    doc,win,storage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},onError:(_,reason)=>errors.push(reason),...options};
  let poll=startBoundedPoll(params);
  async function settle(){for(let i=0;i<8;i++)await Promise.resolve();}
  async function advance(ms){
    await settle();const end=now+ms;
    while(true){const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;
      tasks.delete(next[0]);now=next[1].at;next[1].fn();await settle();}
    now=end;
  }
  return {calls,errors,doc,win,advance,settle,refresh:()=>poll.refresh(),stop:()=>poll.stop(),remount:()=>{poll.stop();poll=startBoundedPoll(params);}};
}
test('24 hour budget persists across remount and focus storms',async()=>{
  const h=harness(pollPolicies.directoryCount,()=>({}));await h.advance(0);
  for(let i=0;i<100;i++){h.remount();h.win.dispatchEvent(new Event('focus'));await h.settle();}
  await h.advance(day-1001);
  assert.equal(h.calls.length,240);
  assert.ok(h.calls.every((t,i)=>!i||t-h.calls[i-1]>=5000));
  h.stop();
});
test('no hidden/offline requests; visibility or online resumes within budget',async()=>{
  const h=harness(pollPolicies.inbox,()=>({}));await h.advance(0);
  h.doc.hidden=true;h.doc.dispatchEvent(new Event('visibilitychange'));await h.advance(300_000);assert.equal(h.calls.length,1);
  h.win.navigator.onLine=false;h.doc.hidden=false;h.doc.dispatchEvent(new Event('visibilitychange'));await h.advance(300_000);assert.equal(h.calls.length,1);
  h.win.navigator.onLine=true;h.win.dispatchEvent(new Event('online'));await h.advance(1);assert.equal(h.calls.length,2);h.stop();
});
test('network failure pauses after two attempts; focus cannot restart, online recovery can',async()=>{
  const h=harness(pollPolicies.inbox,()=>{throw Error('network');});await h.advance(300_000);
  assert.equal(h.calls.length,2);assert.deepEqual(h.errors,['retry','paused']);
  h.win.dispatchEvent(new Event('focus'));await h.advance(day/2);assert.equal(h.calls.length,2);
  h.win.navigator.onLine=false;h.win.dispatchEvent(new Event('offline'));h.win.navigator.onLine=true;h.win.dispatchEvent(new Event('online'));await h.advance(1);assert.equal(h.calls.length,3);h.stop();
});
test('auth failures halt immediately including remount and manual refresh',async()=>{
  const h=harness(pollPolicies.inbox,()=>{throw {status:401};});await h.advance(100_000);
  h.remount();h.refresh();h.win.dispatchEvent(new Event('online'));await h.advance(100_000);
  assert.equal(h.calls.length,1);assert.ok(h.errors.every(e=>e==='auth'));h.stop();
});
test('polling recovers after sign-in without remount or unauthenticated spam',async()=>{
  let signedIn=false;
  const h=harness(pollPolicies.inbox,()=>{if(!signedIn)throw {status:401};return {};});
  await h.advance(100_000);
  h.refresh();h.win.dispatchEvent(new Event('focus'));await h.advance(100_000);
  assert.equal(h.calls.length,1);assert.ok(h.errors.includes('auth'));
  signedIn=true;resumePollingAfterAuth();await h.advance(1);
  assert.equal(h.calls.length,2);
  await h.advance(20_000);assert.ok(h.calls.length>=3);
  signedIn=false;await h.advance(20_000);
  const halted=h.calls.length;h.refresh();h.win.dispatchEvent(new Event('online'));await h.advance(100_000);
  assert.equal(h.calls.length,halted);
  signedIn=true;resumePollingAfterAuth();await h.advance(5_000);assert.equal(h.calls.length,halted+1);
  h.stop();
});
test('remount after sign-in recovery is allowed; remount while signed out stays halted',async()=>{
  const h=harness(pollPolicies.library,()=>{throw {status:403};});await h.advance(0);
  h.remount();await h.advance(100_000);assert.equal(h.calls.length,1);
  resumePollingAfterAuth();await h.advance(5_000);assert.equal(h.calls.length,2);
  h.remount();await h.advance(100_000);assert.equal(h.calls.length,2);
  h.stop();
});
test('token refresh resumes 401-halted pollers but not persistent 403s',async()=>{
  const forbidden=harness(pollPolicies.library,()=>{throw {status:403};});
  await forbidden.advance(0);assert.equal(forbidden.calls.length,1);
  resumePollingAfterSessionRefresh();forbidden.refresh();forbidden.win.dispatchEvent(new Event('focus'));
  await forbidden.advance(100_000);assert.equal(forbidden.calls.length,1);
  forbidden.remount();await forbidden.advance(100_000);assert.equal(forbidden.calls.length,1);
  resumePollingAfterAuth();await forbidden.advance(5_000);assert.equal(forbidden.calls.length,2);
  forbidden.stop();

  const denied=harness(pollPolicies.reminders,()=>{throw {status:401,code:'42501'};});
  await denied.advance(0);resumePollingAfterSessionRefresh();await denied.advance(5_000);
  assert.equal(denied.calls.length,1);denied.stop();

  let expired=true;
  const session=harness(pollPolicies.inbox,()=>{if(expired)throw {status:401};return {};});
  await session.advance(0);assert.equal(session.calls.length,1);
  expired=false;resumePollingAfterSessionRefresh();await session.advance(5_000);
  assert.equal(session.calls.length,2);session.stop();
});
test('empty result backs off exponentially with additive jitter and retry-after is respected',async()=>{
  const h=harness({interval:1000,cap:100},()=>({empty:true}));await h.advance(10000);
  assert.deepEqual(h.calls.slice(1).map((t,i)=>t-h.calls[i]),[2200,4400]);h.stop();
  const r=harness({interval:1000,cap:100},()=>{throw {status:429,retryAfter:'60'};});await r.advance(59000);assert.equal(r.calls.length,1);await r.advance(1000);assert.equal(r.calls.length,2);r.stop();
  assert.equal(retryAfterMs('60'),60000);
});
