import {interpret} from '../supabase/functions/olt-score/score.js';
import assert from 'node:assert/strict';
import test from 'node:test';
const parts=['Snatch + Hang Snatch','Deadlift','Countdown'].map((description,i)=>({description,scoreType:i===2?'Time':'Weight',unit:'IMPERIAL',divisions:['Scaled','Rx']}));
test('explicit mixed sets and timed metcon survive an unavailable model',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
 const result=await interpret(parts,'Strength: Snatches 4 × 65 lb, 1 × 85 lb\nMetcon Time: 7:15\n40lb front racks','scaled');
 assert.deepEqual(result.map(x=>[x.index,x.sets.map(s=>[s.primaryScore,s.secondaryScore])]),[[0,[[4,65],[1,85]]],[2,[[7,15]]]]);
});
test('unnamed lifts allow model mapping but preserve entered pairs',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify({modified:true,missing:"none",rows:[{index:1,sets:[{reps:4,weight:65}]},{index:2,sets:[{minutes:7,seconds:15}]}]})}}]}));
 const rows=await interpret(parts,'Strength: 4 x 65, 1 x 85lb\nMetcon Time: 7:15','scaled');
 assert.equal(rows[0].index,1);
 assert.equal(rows[0].sets[1].secondaryScore,85);
});