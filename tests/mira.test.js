import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readApp,sources} from '../src/lib/mira.js';
import {returnRoute} from '../src/lib/returnRoute.js';

const call=app=>({name:'read_app',arguments:{app}});
const signal=new AbortController().signal;
test('Mira rejects unshared apps and unknown tools before reading',async()=>{
  for(const tool of [call('Benefits'),call('Reminders'),call('__proto__'),{...call('Shopping'),name:'write'}])
    assert.ok((await readApp(null,'test',['Shopping'],tool,signal)).error);
  assert.equal(returnRoute('/studio/mira/'),'/studio/mira');
  assert.equal(returnRoute('/studio/mira/other'),'/apps/');
});

function fixture(role,log){
  return {from(table){
    log.push(table);
    const query=new Proxy({}, {get(_,key){
      if(key==='abortSignal')return ()=>({data:table==='studio_access'?{studio_role:role}:
        table==='workout_settings'?{enabled:false}:Array(16).fill({title:'Example'})});
      return (...args)=>{if(key==='eq'&&args[0]==='owner_id')assert.equal(args[1],'test');return query};
    }});
    return query;
  }};
}

test('role revocation and disabled workouts fail closed',async()=>{
  for(const role of ['owner','builder']){
    const log=[];
    assert.ok((await readApp(fixture(role,log),'test',sources,call('Workouts'),signal)).error);
    assert.deepEqual(log,role==='owner'?['studio_access','workout_settings']:['studio_access']);
  }
});
test('bounded results are marked partial',async()=>{
  const result=await readApp(fixture('owner',[]),'test',sources,call('Shopping'),signal);
  assert.equal(result.items.length,15);
  assert.equal(result.partial,true);
});
test('no credentials in the panel and no automatic camera or visitor ID',()=>{
  const ui=readFileSync('src/pages/Mira.jsx','utf8');
  assert.doesNotMatch(ui,/NUANCE_API_KEY|SERVICE_ROLE/);
  assert.match(ui,/cameraEnabled:false/);
  assert.match(ui,/visitorId:false/);
  assert.match(ui,/onClick=\{start\}/);
});
