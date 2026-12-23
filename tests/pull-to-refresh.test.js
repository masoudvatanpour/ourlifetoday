import test from 'node:test';
import assert from 'node:assert/strict';
import { installPullToRefresh, pullDistance, pullOffset, PULL_THRESHOLD, REFRESH_SETTLE_MS, createRefreshFeedback } from '../src/lib/pullToRefresh.js';

test('only predominantly downward motion contributes to refresh', () => {
  const start={clientX:50,clientY:100};
  assert.equal(pullDistance(start,{clientX:60,clientY:180}),80);
  assert.equal(pullDistance(start,{clientX:170,clientY:180}),0);
  assert.equal(pullDistance(start,{clientX:50,clientY:10}),0);
});
function harness() {
  const handlers=new Map();
  const root={style:{}};
  const body={append(){}};
  const nodes=[];
  const node=()=>({style:{},setAttribute(){},remove(){},append(){},animate(){return {cancel(){}}}});
  const indicator=node();
  const target={closest:()=>null,parentElement:body,scrollHeight:0,clientHeight:0,scrollWidth:0,clientWidth:0};
  const doc={documentElement:root,body,activeElement:null,querySelector:()=>null,createElement:()=>{const element=nodes.length===0?indicator:node();nodes.push(element);return element},
    addEventListener:(type,fn)=>handlers.set(type,fn),removeEventListener:type=>handlers.delete(type)};
  const win={scrollY:0,location:{href:'https://example.test/apps/'},navigator:{onLine:true},confirm:()=>false};
  let count=0, enabled=true, prevented=0, vibrations=0, ticks=0, id=0;
  const timers=new Map();
  const schedule=(fn,ms)=>{timers.set(++id,{fn,ms});return id};
  const cancel=id=>timers.delete(id);
  function flush() { const pending=[...timers]; for(const [id,{fn}] of pending) {timers.delete(id);fn();} }
  const feedback={vibrate(){vibrations++;return true},tick(){ticks++},dispose(){}};
  const cleanup=installPullToRefresh({win,doc,refresh:()=>count++,enabled:()=>enabled,feedback,schedule,cancel});
  const point=(y,x=20,id=1)=>({clientX:x,clientY:y,identifier:id});
  const fire=(type,touches,changedTouches=[])=>handlers.get(type)({target,touches,changedTouches,cancelable:true,preventDefault:()=>prevented++});
  const start=()=>fire('touchstart',[point(100)]);
  const move=(y,x=20)=>fire('touchmove',[point(y,x)]);
  const end=(y,x=20)=>fire('touchend',[],[point(y,x)]);
  return {win,doc,target,indicator,announcement:nodes[3],message:nodes[4],ring:nodes[1],logo:nodes[2],handlers,cleanup,start,move,end,fire,point,flush,timers,count:()=>count,prevented:()=>prevented,disable:()=>enabled=false,vibrations:()=>vibrations,ticks:()=>ticks};
}
test('refresh requires release past threshold and runs only once',()=>{
  const h=harness();
  try {
    h.start(); h.move(100+PULL_THRESHOLD-1); h.end(179); assert.equal(h.count(),0);
    h.start(); h.move(190); assert.equal(h.announcement.textContent,'Release to refresh');
    h.end(190); assert.equal(h.count(),0); assert.equal([...h.timers.values()][0].ms,REFRESH_SETTLE_MS); h.flush(); assert.equal(h.count(),1); assert.equal(h.announcement.textContent,'Refreshing…');
    h.start(); h.move(220); h.end(220); assert.equal(h.count(),1);
  } finally { h.cleanup(); }
  assert.equal(h.handlers.size,0);
});
test('scrolled, horizontal, canceled, reversed, multitouch and disabled gestures never refresh',()=>{
  const h=harness();
  try {
    h.win.scrollY=20; h.start(); h.move(220); h.end(220); assert.equal(h.prevented(),0);
    h.win.scrollY=0; h.start(); h.move(190,180); h.end(190,180);
    h.start(); h.move(220); h.fire('touchcancel',[]); h.end(220);
    h.start(); h.move(220); h.move(130); h.end(130);
    h.start(); h.move(220); h.fire('touchmove',[h.point(220),h.point(100,40,2)]); h.end(220);
    h.disable(); h.start(); h.move(220); h.end(220);
    assert.equal(h.count(),0);
  } finally { h.cleanup(); }
});
test('offline, modal, editing, and navigation changes do not reload',()=>{
  const h=harness();
  try {
    h.win.navigator.onLine=false; h.start(); h.move(220); h.end(220);
    assert.match(h.announcement.textContent,/Offline/);
    h.win.navigator.onLine=true; h.doc.querySelector=()=>({}); h.start(); h.move(220); h.end(220);
    h.doc.querySelector=()=>null; h.doc.activeElement={matches:()=>true}; h.start(); h.move(220); h.end(220);
    h.doc.activeElement=null; h.start(); h.move(220); h.win.location.href+='other'; h.end(220);
    assert.equal(h.count(),0);
  } finally { h.cleanup(); }
});
test('potential unsaved changes require confirmation; declining leaves page intact',()=>{
  const h=harness();
  try {
    h.handlers.get('input')({target:{matches:selector=>!selector.includes('search')}});
    h.start(); h.move(220); h.end(220); assert.equal(h.count(),0);
    h.win.confirm=()=>true; h.start(); h.move(220); h.end(220); h.flush(); assert.equal(h.count(),1);
  } finally { h.cleanup(); }
});

test('brand indicator follows the finger with resistance and fires one tactile detent and tick',()=>{
  const h=harness();
  try {
    assert.equal(h.logo.src,'/star.svg');
    h.start(); h.move(130);
    const early=h.indicator.style.transform;
    h.move(180); assert.notEqual(h.indicator.style.transform,early);
    assert.equal(h.vibrations(),1); assert.equal(h.ticks(),0);
    h.move(170); h.move(200); assert.equal(h.vibrations(),1);
    h.end(200); assert.equal(h.ticks(),1); assert.equal(h.vibrations(),1);
    h.flush(); assert.equal(h.count(),1);
    assert.ok(pullOffset(180)-pullOffset(80)<30);
  } finally { h.cleanup(); }
});
test('cancel, offline and declined edits never play the commit tick',()=>{
  const h=harness();
  try {
    h.start(); h.move(200); h.fire('touchcancel',[]);
    h.win.navigator.onLine=false; h.start(); h.move(200); h.end(200);
    h.win.navigator.onLine=true; h.handlers.get('input')({target:{matches:s=>!s.includes('search')}});
    h.start(); h.move(200); h.end(200); h.flush();
    assert.equal(h.ticks(),0);assert.equal(h.count(),0);
  } finally {h.cleanup();}
});
test('delayed refresh does not reload a different route',()=>{
  const h=harness();
  try {
    h.start();h.move(200);h.end(200);h.win.location.href+='other';h.flush();
    assert.equal(h.count(),0);
  } finally {h.cleanup();}
});
test('feedback degrades safely without vibration or Web Audio support',()=>{
  const feedback=createRefreshFeedback({navigator:{}});
  assert.equal(feedback.vibrate(),false);
  assert.doesNotThrow(()=>feedback.tick());
  assert.doesNotThrow(()=>feedback.dispose());
});
test('feedback synthesizes a single short tick with Web Audio',()=>{
  const times=[];let connected=0,vibrated=0;
  class Audio {
    state='running';currentTime=2;destination={};
    createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){connected++},disconnect(){},start:t=>times.push(t),stop:t=>times.push(t)}}
    createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){connected++},disconnect(){}}}
    close(){this.state='closed';return Promise.resolve()}
  }
  const feedback=createRefreshFeedback({navigator:{vibrate(ms){vibrated=ms;return true}},AudioContext:Audio});
  assert.equal(feedback.vibrate(),true);assert.equal(vibrated,12);feedback.tick();
  assert.deepEqual(times,[2,2.06]);assert.equal(connected,2);feedback.dispose();
});
