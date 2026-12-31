import test from 'node:test';
import assert from 'node:assert/strict';
import {plannerCard,plannerPath,readPlan,storageKey,timeline} from '../src/lib/familyPlanner.js';
import {returnRoute} from '../src/lib/returnRoute.js';
test('only authorized planners launch internally',()=>{
  assert.equal(plannerCard({content:'[]'}),null);
  assert.equal(plannerCard({owner:true,content:'[]'}).href,plannerPath);
  assert.equal(plannerCard({content:JSON.stringify([{title:'Family OS',href:'https://retired.invalid'}])}).href,plannerPath);
  assert.equal(returnRoute(plannerPath+'/'),plannerPath);
  assert.equal(returnRoute(plannerPath+'/extra'),'/apps/');
  assert.notEqual(storageKey('a'),storageKey('b'));
});
test('legacy strings and arrays import and round trip with dated events',()=>{
  const plan=readPlan({fo_members:'[{"id":"a","name":"Example"}]',fo_tasks:[{id:'b',title:'Read',assignedTo:'a'}],
    fo_schedule:[{id:'c',title:'Practice',days:['Mon'],startTime:'11:00',endTime:'12:00'}],
    fo_today_events:[{id:'d',title:'Walk',time:'08:00'}]},'2026-12-28');
  assert.deepEqual(timeline(plan,'2026-12-28').map(r=>r.id),['d','c']);
  assert.deepEqual(timeline(plan,'2027-01-04').map(r=>r.id),['c']);
  assert.deepEqual(readPlan(JSON.parse(JSON.stringify(plan))),plan);
  for(const input of [{},{tasks:'bad'},{members:[{id:'a',name:{}}]},{schedule:[{id:'b',title:'Test',days:['X']}] }]) assert.throws(()=>readPlan(input));
});
