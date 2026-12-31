import test from 'node:test';
import assert from 'node:assert/strict';
import {interpret,scopedRows,roundsReview,confirmRounds} from '../supabase/functions/olt-score/score.js';

const part=(scoreType,title)=>({scoreType,title,divisions:['Rx','Scaled'],unit:'IMPERIAL'});
const amrap=part('FOR_ROUNDS_REPS','Circuit');
const lift=part('FOR_WEIGHT','Deadlift');
const notes='One round with 60 lb, then 2 rounds with 35 lb';
function mockPlan(t,rows) {
 t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify({unclear:false,modified:false,rows})}}]}));
}
test('spoken and compact AMRAPs take both numbers only from the score field',async t=>{
 t.mock.method(globalThis,'fetch',()=>assert.fail('unnecessary provider call'));
 for(const score of ['3 rounds and 16 reps','3 rounds + 16 reps','3 + 16','3 rounds, 16 reps','3 rounds 16 reps']){
  for(const type of ['FOR_ROUNDS_REPS','Rounds + Reps','Rounds and reps']){
   const input='Metcon Rounds + reps: '+score+'\n'+notes;
   const [row]=await interpret([lift,part(type,'Circuit')],input,'scaled');
   assert.deepEqual(row,{index:1,division:'Scaled',sets:[{primaryScore:3,secondaryScore:16}]});
  }
 }
});
test('never reconstruct a missing or invalid AMRAP value from a note',async t=>{
 mockPlan(t,[{index:0,sets:[[3,35]]}]);
 for(const score of ['3 rounds and','3 + -2','3 + 10000','3.5 + 2','3 + 2 or 3 + 1']){
  await assert.rejects(interpret([amrap],'Metcon Rounds + reps: '+score+'\n'+notes,'scaled'),/rounds|clarify/);
 }
});
test('model may choose an option but cannot substitute note weights or change a typed set',async t=>{
 mockPlan(t,[{index:2,sets:[[2,60]]},{index:1,sets:[[2,35]]}]);
 const parts=[amrap,lift,part('FOR_ROUNDS_REPS','Alternate circuit')];
 const input='Strength: Deadlift 5 x 95 lb\nMetcon Rounds + reps: 3 rounds and 16 reps\n'+notes;
 const rows=scopedRows(await interpret(parts,input,'rx'),parts,input);
 assert.deepEqual(rows.map(r=>[r.index,r.sets]),[[2,[{primaryScore:3,secondaryScore:16}]],[1,[{primaryScore:5,secondaryScore:95}]]]);
 assert.ok(rows[0].comment.endsWith('3 rounds and 16 reps\n'+notes));
 assert.doesNotMatch(rows[0].comment,/Deadlift/);
 assert.ok(rows[1].comment.endsWith('Deadlift 5 x 95 lb'));
});
test('equipment quantity in strength prompts for confirmation, never a fabricated lift',async t=>{
 t.mock.method(globalThis,'fetch',()=>assert.fail('unexpected model call'));
 const parts=[lift,amrap,part('FOR_ROUNDS_REPS','Alternate circuit')];
 const input='Strength: 2 35lb DB carries\nMetcon Rounds + reps: 3 rounds and 16 reps\n'+notes;
 await assert.rejects(interpret(parts,input,'rx'),/equipment/);
 const review=roundsReview(parts,input,'rx');
 assert.equal(review.note,true);
 assert.equal(review.score,'3 + 16');
 assert.deepEqual(review.options.map(c=>c.label),['Circuit','Alternate circuit']);
 const chosen=review.options[1].label;
 const [row]=confirmRounds([...parts].reverse(),input,'rx',chosen);
 assert.equal(row.index,0);
 assert.equal(row.division,'Rx');
 assert.deepEqual(row.sets,[{primaryScore:3,secondaryScore:16}]);
 assert.ok(row.comment.endsWith(input));
 assert.throws(()=>confirmRounds([lift,amrap],input,'rx',chosen));
 assert.throws(()=>confirmRounds(parts,input,'rx','Deadlift'));
 assert.throws(()=>confirmRounds([amrap,amrap],input,'rx','Circuit'));
 const two=confirmRounds(parts,input.replace('2 35lb DB carries','5 × 95 lb'),'rx',chosen);
 assert.deepEqual(two.map(row=>row.index),[0,2]);
 assert.ok(two[0].comment.endsWith('5 × 95 lb'));
 assert.ok(two[1].comment.endsWith(notes));
 assert.throws(()=>confirmRounds(parts,input.replace('2 35lb DB carries','Deadlift 95 lb'),'rx',chosen));
 assert.throws(()=>confirmRounds(parts,input,'unknown',chosen));
});
test('explicit strength and rounds are two separate records even with mixed weights in notes',async t=>{
 t.mock.method(globalThis,'fetch',()=>assert.fail('unexpected model call'));
 const input='Strength: 5 × 95 lb\nMetcon Rounds + reps: 3 + 16\n'+notes;
 const parts=[amrap,lift];
 const result=scopedRows(await interpret(parts,input,'scaled'),parts,input);
 assert.deepEqual(result.map(x=>[x.index,x.sets[0].primaryScore,x.sets[0].secondaryScore]),[[1,5,95],[0,3,16]]);
 assert.ok(result[0].comment.endsWith('5 × 95 lb'));
 assert.ok(result[1].comment.endsWith(notes));
 assert.doesNotMatch(result[1].comment,/95 lb/);
});
