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
  assert.deepEqual(parseView('yearly_goals'),['yearly_goals']);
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
test('yearly goals widget stays read only and shows bounded progress with pace',async()=>{
  const data={kind:'yearly_goals',date:'2027-06-01',year:2027,count:1,items:[{
    id:'g1',title:'Hike with the kids',icon:'🏔️',year:2027,cadence:'yearly',period_target:5,done:1,
    note:'secret',
  }]};
  const response=await handle(req('yearly_goals'),async(digest,kind)=>{assert.equal(kind,'yearly_goals');return data;});
  assert.equal(response.status,200);
  const card=widgetCard('yearly_goals',await response.json());
  assert.equal(card.route,'/2027-goals');
  assert.ok(card.rows[0].value.includes('/'));
  assert.ok(/Ahead|On pace|Behind/.test(card.rows[0].value));
  assert.ok(!JSON.stringify(card).includes('secret'));
  assert.equal((await handle(req('yearly_goals',auth,'POST'),()=>assert.fail())).status,405);
});
test('yearly goals widget formats daily totals and milestone count or Done',()=>{
  const daily=widgetCard('yearly_goals',{kind:'yearly_goals',date:'2027-06-01',year:2027,count:1,items:[{
    id:'d1',title:'Read',icon:'📚',year:2027,cadence:'daily',period_target:1,done:10,
  }]});
  assert.equal(daily.rows[0].value.startsWith('10/365'), true);
  assert.ok(/Ahead|On pace|Behind/.test(daily.rows[0].value));
  const milestone=widgetCard('yearly_goals',{kind:'yearly_goals',date:'2027-06-01',year:2027,count:1,items:[{
    id:'m1',title:'Pull-ups',icon:'💪',year:2027,cadence:'milestone',period_target:20,done:12,
  }]});
  assert.equal(milestone.rows[0].value,'12/20');
  assert.doesNotMatch(milestone.rows[0].value,/Ahead|On pace|Behind/);
  const done=widgetCard('yearly_goals',{kind:'yearly_goals',date:'2027-06-01',year:2027,count:1,items:[{
    id:'m1',title:'Pull-ups',icon:'💪',year:2027,cadence:'milestone',period_target:20,done:12,completed_at:'2027-06-01T18:00:00Z',
  }]});
  assert.equal(done.rows[0].value,'Done');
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
      return {version:1,cards:['counters','workout','reminders','library','yearly_goals'].map(title=>({title,state:'ok'}))};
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


test('workout sections preserve actual cap, reps and movement text, with a bounded legacy fallback',()=>{
  const record=normalizeWorkout({kind:'workout',state:'imported',date:'2026-12-20',entry:{summary:'Example plan',parts:[
    {name:'Strength',cap:'3 sets · every 2:30',movements:[{name:'Deadlift',total:'3 × 5 reps · 70–75%',note:'private note'}]},
    {name:'Metcon',cap:'10 min cap',movements:[{name:'Squat',total:'50 reps'},{name:'Row',total:'500 m'}]},
  ]}});
  const card=widgetCard('workout',record);
  assert.deepEqual(card.workoutSections,[
    {title:'Strength',lines:['3 sets · every 2:30','3 × 5 reps · 70–75% — Deadlift']},
    {title:'Metcon',lines:['10 min cap','50 reps — Squat','500 m — Row']},
  ]);
  assert.ok(!JSON.stringify(card).includes('private note'));
  const legacy=widgetCard('workout',{state:'planned',title:'Strength',parts:[{name:'Strength',detail:'3 sets · 3 × 5 reps Deadlift'}]});
  assert.deepEqual(legacy.workoutSections,[{title:'Strength',lines:['3 sets','3 × 5 reps Deadlift']}]);
  const personal=widgetCard('workout',{state:'planned',title:'Personal plan',summary:'Bike 10 min\n5 × 5 Squat'});
  assert.deepEqual(personal.workoutSections,[{title:'',lines:['Bike 10 min','5 × 5 Squat']}]);
  assert.deepEqual(widgetCard('workout',{state:'disabled'}).workoutSections,[]);
  assert.equal(widgetCard('workout',record,403).workoutSections,undefined);
  const bounded=widgetCard('workout',{state:'planned',parts:Array.from({length:5},()=>({name:'X',lines:Array(20).fill('L'.repeat(300))}))});
  assert.equal(bounded.workoutSections.length,3);
  assert.equal(bounded.workoutSections[0].lines.length,6);
  assert.equal(bounded.workoutSections[0].lines[0].length,120);
});

test('large dashboard uses a double-height workout tile, native shortcut links and a stale footer',()=>{
  const source=readFileSync(new URL('../src/widgets/our-life-today.js.txt',import.meta.url),'utf8').split('await run();')[0];
  class Stack{
    constructor(){this.children=[];}
    addStack(){const stack=new Stack();this.children.push(stack);return stack;}
    addText(text){const item={text};this.children.push(item);return item;}
    addImage(){const item={};this.children.push(item);return item;}
    addSpacer(){} setPadding(){} centerAlignContent(){} topAlignContent(){} layoutVertically(){} layoutHorizontally(){}
  }
  class Size{constructor(width,height){this.width=width;this.height=height;}}
  class DateFormatter{string(){return '4:20 PM';}}
  const Font={systemFont:n=>n,boldSystemFont:n=>n,semiboldSystemFont:n=>n};
  const api=new Function('config','args','Color','ListWidget','LinearGradient','Size','Font','SFSymbol','DateFormatter','Device',
    source+'\nreturn {render,path,view:v=>view=v,family:v=>family=v};')(
    {runsInWidget:true,widgetFamily:'large'},{},class{},Stack,class{},Size,Font,{named:()=>({image:{}})},DateFormatter,
    {screenSize:()=>({width:390,height:844})});
  const cards=[
    widgetCard('counters',{count:1,items:[{label:'Example',total:2}]}),
    widgetCard('workout',{state:'planned',title:'Strength',parts:[{name:'Strength',lines:['3 sets','3 × 5 reps — Deadlift']}]}),
    widgetCard('reminders',{today:2,overdue:1,active:3}),
  ];
  const base='https://kids.ourlifetoday.com',data={version:1,cards,checkedAt:'2026-12-22T23:20:00Z',stale:true};
  const flatten=node=>[node,...(node.children||[]).flatMap(flatten)];
  const result=flatten(api.render(data));
  const tiles=result.filter(node=>node.url&&node.size);
  const tile=route=>tiles.find(node=>node.url===base+route);
  assert.equal(tiles.length,5);
  assert.equal(tile('/workout/').size.height,tile('/counters').size.height+tile('/parent/reminders').size.height+8);
  assert.ok(tile('/workout/').size.width>tile('/counters').size.width);
  assert.ok(tile('/studio/finglish'));assert.ok(tile('/studio/list'));
  assert.equal(returnRoute('/studio/finglish'),'/studio/finglish');
  assert.equal(returnRoute('/studio/list'),'/studio/list');
  assert.ok(result.some(node=>node.text==='3 × 5 reps — Deadlift'));
  assert.ok(result.some(node=>node.text==='Stale · 4:20 PM'));
  assert.equal(api.path('/not-an-app'),base+'/studio/widgets');
  assert.equal(api.path('https://bad.example'),base+'/studio/widgets');
  api.view('reminders,counters,workout,library');
  const four=flatten(api.render({...data,cards:[cards[2],cards[0],cards[1],widgetCard('library',{})]}));
  assert.deepEqual(four.filter(node=>node.url&&node.size).map(node=>node.url),
    ['/parent/reminders','/counters','/workout/','/library'].map(route=>base+route));
  api.view('dashboard');api.family('medium');
  const medium=flatten(api.render(data));
  assert.ok(!medium.some(node=>node.url===base+'/studio/finglish'));
  assert.ok(medium.some(node=>node.text==='Use large size to see all apps'));
  api.family('small');api.view('workout');
  assert.equal(api.render({...data,cards:[cards[1]]}).url,base+'/workout/');
});

test('widget workout title rolls to Tomorrow/Monday from day_label or future date',()=>{
  assert.equal(widgetCard('workout',{state:'planned',title:'Strength',day_label:'Tomorrow'}).title,'Tomorrow’s workout');
  assert.equal(widgetCard('workout',{state:'empty',day_label:'Monday'}).title,'Monday’s workout');
  assert.equal(widgetCard('workout',{state:'planned',title:'Strength',day_label:'Today'}).title,'Today’s workout');
  const tomorrow=new Date(Date.now()+86400000);
  const iso=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(tomorrow);
  // Only assert derivation when tomorrow PT is indeed the next PT date.
  const todayIso=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date());
  if(Math.round((Date.parse(iso)-Date.parse(todayIso))/86400000)===1)
    assert.equal(widgetCard('workout',{state:'planned',title:'Strength',date:iso}).title,'Tomorrow’s workout');
  const normalized=normalizeWorkout({kind:'workout',date:iso,day_label:'Tomorrow',state:'imported',entry:{summary:'x',parts:[]}});
  assert.equal(normalized.day_label,'Tomorrow');assert.equal(normalized.title,'Tomorrow’s workout');
  const migration=readFileSync(new URL('../supabase/migrations/20261223213000_widget_workout_rollover.sql',import.meta.url),'utf8');
  assert.match(migration,/workout_result_logs/);assert.match(migration,/workout_reservations/);
  assert.match(migration,/interval '60 minutes'/);assert.match(migration,/day_label/);
  assert.match(migration,/create or replace function public\.olt_widget_read/);
});
