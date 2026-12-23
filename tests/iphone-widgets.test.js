import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handle } from '../supabase/functions/olt-widgets/handler.js';
import { normalizeWorkout, bundledWorkout } from '../supabase/functions/olt-widgets/normalize.js';
import { returnRoute } from '../src/lib/returnRoute.js';
const auth='Bearer olt_widget_'+'a'.repeat(64);
const req=(kind,token=auth,method='GET')=>new Request('https://example.test/widgets?kind='+encodeURIComponent(kind),{method,headers:token?{Authorization:token}:{}});
test('invalid or missing token and invalid operation never read any data',async()=>{
  const read=()=>{assert.fail('must not query')};
  assert.equal((await handle(req('workout',''),read)).status,401);
  assert.equal((await handle(req('workout','Bearer wrong'),read)).status,401);
  assert.equal((await handle(req('history'),read)).status,400);
  assert.equal((await handle(req('library',auth,'POST'),read)).status,405);
});
test('private read uses token fingerprint, requested scope, no-store responses',async()=>{
  const r=await handle(req('reminders'),async(digest,kind)=>{
    assert.match(digest,/^[a-f0-9]{64}$/);assert.notEqual(digest,'a'.repeat(64));
    assert.equal(kind,'reminders');return {kind,date:'2026-12-20',today:2,overdue:1,active:4};
  });
  assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await r.json(),{kind:'reminders',date:'2026-12-20',today:2,overdue:1,active:4});
});
test('revoked token, rate limit, unavailable data and incorrect result scope fail closed',async()=>{
  assert.equal((await handle(req('library'),async()=>null)).status,401);
  assert.equal((await handle(req('library'),async()=>({rate_limited:true}))).status,429);
  assert.equal((await handle(req('library'),async()=>({kind:'reminders'}))).status,503);
  assert.equal((await handle(req('library'),async()=>{throw Error()})).status,503);
});
test('workout normalizer drops raw import fields and limits size',()=>{
  const entry={summary:'a'.repeat(600),private:'excluded',parts:[{name:'Strength',movements:[{name:'Squat',total:'5 reps',note:'excluded'}]}]};
  const result=normalizeWorkout({kind:'workout',date:'2026-12-20',state:'imported',entry});
  assert.equal(result.title,'Strength');assert.equal(result.summary.length,280);
  assert.equal(result.parts[0].detail,'5 reps Squat');
  assert.ok(!JSON.stringify(result).includes('excluded'));
});
test('bundled fallback only returns workout for the requested date and explicit fallback marker',()=>{
  const feed={days:[{date:'2026-12-20',summary:'Today',parts:[]}],history:[{date:'2026-12-19',summary:'Prior',parts:[]}]};
  const marker={kind:'workout',date:'2026-12-20',state:'fallback'};
  assert.equal(bundledWorkout(marker,feed).summary,'Today');
  assert.equal(bundledWorkout({...marker,date:'2026-12-21'},feed).state,'empty');
  assert.equal(bundledWorkout({...marker,state:'disabled'},feed).state,'disabled');
});
test('widget setup return route is allowed, script uses a fixed origin and Keychain',()=>{
  assert.equal(returnRoute('/studio/widgets'),'/studio/widgets');
  const source=readFileSync(new URL('../src/widgets/our-life-today.js.txt',import.meta.url),'utf8');
  assert.match(source,/Keychain\.set\(KEY,token\)/);
  assert.match(source,/https:\/\/kids\.ourlifetoday\.com/);
  assert.match(source,/Authorization:"Bearer "\+token/);
  assert.match(source,/onRedirect=\(\)=>null/);
  // Parse Scriptable's top-level await as async JavaScript without executing it.
  assert.doesNotThrow(()=>new (Object.getPrototypeOf(async function(){}).constructor)(source));
});

import {parseView,widgetLayout,widgetCard} from '../supabase/functions/olt-widgets/layout.js';
test('dashboard and arbitrary app combinations preserve order and reject unsupported views',()=>{
  assert.deepEqual(parseView('dashboard'),['counters','workout','reminders']);
  assert.deepEqual(parseView('library,counters'),['library','counters']);
  for(const invalid of ['constructor','__proto__','counters,counters','workout,private','', ['workout']])assert.equal(parseView(invalid),null);
});
test('layout requests each scope independently; an unauthorized panel cannot leak other fields',async()=>{
  const called=[];
  const result=await widgetLayout('dashboard',async kind=>{
    called.push(kind);
    if(kind==='counters')return {status:401,record:{items:[{person:'DO NOT LEAK',label:'private',total:2}]}};
    if(kind==='workout')return {status:200,record:{state:'planned',title:'Strength',summary:'Squats'}};
    return {status:200,record:{today:2,overdue:1,active:7}};
  });
  assert.deepEqual(called,['counters','workout','reminders']);
  assert.equal(result.version,1);assert.equal(result.cards[0].headline,'Not connected');
  assert.ok(!JSON.stringify(result).includes('DO NOT LEAK'));
  assert.equal(result.cards[1].headline,'Strength');assert.equal(result.cards[2].headline,'3 due or overdue');
});
test('counters snapshot supports read only and normalizes bounded rows',async()=>{
  const data={kind:'counters',count:12,items:Array.from({length:12},(_,i)=>({label:'a'.repeat(200),person:'test',total:i,private:'not included'}))};
  const response=await handle(req('counters'),async(digest,kind)=>{assert.equal(kind,'counters');return data;});
  assert.equal(response.status,200);
  const card=widgetCard('counters',await response.json());
  assert.equal(card.rows.length,8);assert.equal(card.rows[0].value,'0');assert.ok(card.rows[0].label.length<100);
  assert.ok(!JSON.stringify(card).includes('not included'));
  assert.equal((await handle(req('counters',auth,'POST'),()=>assert.fail())).status,405);
});

test('widget device snapshot shares one TTL across layouts, labels transient stale, and discards revoked data',async()=>{
  const source=readFileSync(new URL('../src/widgets/our-life-today.js.txt',import.meta.url),'utf8').split('await run();')[0];
  const saved=new Map();
  const Keychain={contains:k=>saved.has(k),get:k=>saved.get(k),set:(k,v)=>saved.set(k,v),remove:k=>saved.delete(k)};
  let time=1_800_000_000_000,calls=0,status=200;
  class Clock extends Date{static now(){return time;}}
  class Request{
    constructor(url){this.url=url;}
    async loadJSON(){
      calls++;this.response={statusCode:status};
      if(status!==200)throw Error('test failure');
      return {version:1,cards:['counters','workout','reminders','library'].map(title=>({title,state:'ok'}))};
    }
  }
  const api=new Function('config','args','Color','Keychain','Request','Date',source+'\nreturn {snapshot,view:v=>view=v,forgetCache};')({runsInWidget:true,widgetFamily:'large'},{},class{},Keychain,Request,Clock);
  const token='olt_widget_'+'a'.repeat(64);
  assert.equal((await api.snapshot(token)).cards.length,3);
  api.view('library');assert.equal((await api.snapshot(token)).cards[0].title,'library');
  assert.equal(calls,1);
  time+=30*60000;status=503;
  assert.equal((await api.snapshot(token)).stale,true);
  assert.equal((await api.snapshot(token)).stale,true);assert.equal(calls,2);
  time+=61*60000;status=401;await assert.rejects(api.snapshot(token));await assert.rejects(api.snapshot(token));assert.equal(calls,3);
  time+=24*60*60000;await assert.rejects(api.snapshot(token));assert.equal(calls,3);
  api.forgetCache();assert.equal(saved.size,0);
});

test('workout card preserves movement totals in bounded display rows and rejects denied detail',()=>{
  const normalized=normalizeWorkout({kind:'workout',state:'imported',entry:{summary:'Strength session',parts:[
    {name:'Strength',cap:'10 min',movements:[{total:'5 reps',name:'Squat'},{total:'10 reps',name:'Push-up'}]},
    {name:'Conditioning',movements:[{total:'200 m',name:'Run'}]}
  ]}});
  const card=widgetCard('workout',normalized);
  assert.deepEqual(card.workoutLines,['10 min','5 reps Squat','10 reps Push-up','Conditioning','200 m Run']);
  const bounded=widgetCard('workout',{state:'planned',parts:Array.from({length:9},()=>({name:'x'.repeat(300),detail:'y'.repeat(300)}))});
  assert.ok(bounded.workoutLines.length<=8);
  assert.ok(bounded.workoutLines.join('').length<=280);
  assert.ok(bounded.workoutLines.every(l=>l.length<=90));
  assert.deepEqual(widgetCard('workout',{state:'planned',summary:'Warm-up\n5 squats\n10 push-ups'}).workoutLines,['Warm-up','5 squats','10 push-ups']);
  assert.deepEqual(widgetCard('workout',{state:'planned',summary:'Easy day'}).workoutLines,[]);
  assert.equal(widgetCard('workout',normalized,401).workoutLines,undefined);
});
test('large dashboard places workout at right and enables auth-gated launch-only shortcuts',()=>{
  const source=readFileSync(new URL('../src/widgets/our-life-today.js.txt',import.meta.url),'utf8').split('await run();')[0];
  class Stack {
    constructor(){this.children=[];}
    addStack(){const s=new Stack();this.children.push(s);return s;}
    addText(text){const item={text};this.children.push(item);return item;}
    addImage(){const item={};this.children.push(item);return item;}
    addSpacer(){}
    setPadding(){}
    topAlignContent(){}
    centerAlignContent(){}
    layoutVertically(){this.layout='vertical';}
    layoutHorizontally(){this.layout='horizontal';}
  }
  const args={widgetParameter:'dashboard'},config={runsInWidget:true,widgetFamily:'large'};
  const Font={boldSystemFont:n=>n,semiboldSystemFont:n=>n,systemFont:n=>n};
  class Size{constructor(width,height){this.width=width;this.height=height;}}
  const Device={screenSize:()=>({width:390})};
  const SFSymbol={named:()=>({image:{}})};
  class DateFormatter{string(){return 'Dec 22';}}
  const api=new Function('config','args','Color','ListWidget','LinearGradient','Font','Size','Device','SFSymbol','DateFormatter',source+'\nreturn {render,path};')(config,args,class{},Stack,class{},Font,Size,Device,SFSymbol,DateFormatter);
  const cards=[
    widgetCard('counters',{count:1,items:[{label:'Example',total:3}]}),
    widgetCard('workout',{state:'planned',title:'Strength',parts:[{detail:'5 reps Squat · 10 reps Push-up'}]}),
    widgetCard('reminders',{today:1,overdue:1,active:3})
  ];
  const w=api.render({version:1,cards,checkedAt:'2026-12-22T12:00:00Z'});
  const links=node=>[...(node.url?[node.url]:[]),...(node.children||[]).flatMap(links)];
  const main=w.children[1];
  assert.equal(main.layout,'horizontal');
  assert.match(main.children[0].children[0].url,/\/counters$/);
  assert.match(main.children[0].children[1].url,/\/parent\/reminders$/);
  assert.match(main.children[1].url,/\/workout\/$/);
  assert.ok(main.children[1].size.height>main.children[0].children[0].size.height);
  assert.ok(links(w).some(url=>url.endsWith('/studio/finglish')));
  assert.ok(links(w).some(url=>url.endsWith('/studio/list')));
  assert.match(api.path('/unknown'),/\/studio\/widgets$/);
  const denied=api.render({version:1,cards:['counters','workout','reminders'].map(kind=>widgetCard(kind,{},401)),checkedAt:'2026-12-22T12:00:00Z'});
  assert.ok(!links(denied).some(url=>url.endsWith('/studio/finglish')||url.endsWith('/studio/list')));
});
