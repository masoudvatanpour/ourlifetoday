import test from 'node:test';
import assert from 'node:assert/strict';
import {busUpdates} from '../src/lib/busUpdates.js';

function setup(t) {
  t.mock.timers.enable({apis:['setTimeout','Date'],now:100000});
  const doc=Object.assign(new EventTarget(),{hidden:false});
  const win=new EventTarget();
  const net={onLine:true};
  for(const [key,value] of Object.entries({document:doc,window:win,navigator:net})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
  }
  const channels=[], removed=[];
  const client={
    channel(){
      const channel={
        on(type,filter,wake){this.filter=filter;this.wake=wake;return this;},
        subscribe(fn){fn('SUBSCRIBED');return this;},
      };
      channels.push(channel);
      return channel;
    },
    removeChannel(channel){removed.push(channel);},
  };
  const tick=async ms=>{t.mock.timers.tick(ms);await new Promise(resolve=>setImmediate(resolve));};
  return {client,channels,removed,tick,doc,win,net};
}

test('Workout and Ask share one channel per owner, no payload or sibling refresh on join',async t=>{
  const {client,channels,removed,tick}=setup(t);
  const seen=[];
  const stop=busUpdates(client,'a',(...args)=>seen.push(['workout',...args]));
  await tick(500);
  const ask=busUpdates(client,'a',(...args)=>seen.push(['ask',...args]));
  await tick(5000);
  assert.deepEqual(seen,[['workout']]);
  const other=busUpdates(client,'b',()=>seen.push(['other']));
  assert.deepEqual(channels.map(c=>c.filter.filter),['owner_id=eq.a','owner_id=eq.b']);
  await tick(500);
  seen.length=0;
  channels[0].wake({private:'ignored'});
  channels[0].wake({});
  await tick(500);
  assert.deepEqual(seen,[['workout'],['ask']]);
  stop();stop();
  assert.equal(removed.length,0);
  channels[0].wake();
  await tick(5000);
  assert.deepEqual(seen.at(-1),['ask']);
  ask();other();
  assert.deepEqual(removed,channels);
});

test('offline, hidden and disposed channels cancel pending work and ignore stale callbacks',async t=>{
  const {client,channels,removed,tick,doc,win,net}=setup(t);
  let reads=0;
  const stop=busUpdates(client,'owner',()=>reads++);
  doc.hidden=true; doc.dispatchEvent(new Event('visibilitychange'));
  await tick(6000);
  assert.equal(reads,0);
  doc.hidden=false; doc.dispatchEvent(new Event('visibilitychange'));
  await tick(500);
  channels[0].wake();
  await tick(6000);
  assert.equal(reads,1);
  net.onLine=false; win.dispatchEvent(new Event('offline'));
  net.onLine=true; win.dispatchEvent(new Event('online'));
  await tick(500);
  assert.equal(reads,2);
  channels[2].wake();stop();
  win.dispatchEvent(new Event('online'));
  await tick(6000);
  assert.equal(reads,2);
  assert.deepEqual(removed,channels);
});

test('slow reads coalesce bursts into one trailing refresh and failed consumers stay isolated',async t=>{
  const {client,channels,tick}=setup(t);
  let reads=0;
  const gate=Promise.withResolvers();
  const stop=busUpdates(client,'a',()=>{reads++;return gate.promise;});
  const fail=busUpdates(client,'a',()=>{throw Error('reader unavailable');});
  await tick(500);
  for(let i=0;i<5;i++){channels[0].wake();await tick(6000);}
  assert.equal(reads,1);
  gate.resolve();await tick(0);await tick(500);await tick(10000);
  assert.equal(reads,2);
  stop();fail();
});

test('a shared feed respects the five-second gap and 120 refresh ceiling',async t=>{
  const {client,channels,tick}=setup(t);
  let reads=0;
  const stop=busUpdates(client,'a',()=>reads++);
  await tick(500);
  channels[0].wake();
  await tick(4999);
  assert.equal(reads,1);
  await tick(1);
  for(let i=0;i<124;i++){channels[0].wake();await tick(5000);}
  assert.equal(reads,120);
  stop();
});
