import test from 'node:test';
import assert from 'node:assert/strict';
import { installPullToRefresh, pullDistance, PULL_THRESHOLD } from '../src/lib/pullToRefresh.js';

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
  const indicator={style:{},setAttribute(){},remove(){}};
  const target={closest:()=>null,parentElement:body,scrollHeight:0,clientHeight:0,scrollWidth:0,clientWidth:0};
  const doc={documentElement:root,body,activeElement:null,querySelector:()=>null,createElement:()=>indicator,
    addEventListener:(type,fn)=>handlers.set(type,fn),removeEventListener:type=>handlers.delete(type)};
  const win={scrollY:0,location:{href:'https://example.test/apps/'},navigator:{onLine:true},confirm:()=>false};
  let count=0, enabled=true, prevented=0;
  const cleanup=installPullToRefresh({win,doc,refresh:()=>count++,enabled:()=>enabled});
  const point=(y,x=20,id=1)=>({clientX:x,clientY:y,identifier:id});
  const fire=(type,touches,changedTouches=[])=>handlers.get(type)({target,touches,changedTouches,cancelable:true,preventDefault:()=>prevented++});
  const start=()=>fire('touchstart',[point(100)]);
  const move=(y,x=20)=>fire('touchmove',[point(y,x)]);
  const end=(y,x=20)=>fire('touchend',[],[point(y,x)]);
  return {win,doc,target,indicator,handlers,cleanup,start,move,end,fire,point,count:()=>count,prevented:()=>prevented,disable:()=>enabled=false};
}
test('refresh requires release past threshold and runs only once',()=>{
  const h=harness();
  try {
    h.start(); h.move(100+PULL_THRESHOLD-1); h.end(179); assert.equal(h.count(),0);
    h.start(); h.move(190); assert.equal(h.indicator.textContent,'Release to refresh');
    h.end(190); assert.equal(h.count(),1); assert.equal(h.indicator.textContent,'Refreshing…');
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
    assert.match(h.indicator.textContent,/Offline/);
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
    h.win.confirm=()=>true; h.start(); h.move(220); h.end(220); assert.equal(h.count(),1);
  } finally { h.cleanup(); }
});
