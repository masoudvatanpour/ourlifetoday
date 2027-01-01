import test from 'node:test';
import assert from 'node:assert/strict';
import {interpret,scopedRows,roundsReview,confirmRounds} from '../supabase/functions/olt-score/score.js';

const part=(scoreType,title)=>({scoreType,title,divisions:['Rx','Scaled'],unit:'IMPERIAL'});
const amrap=part('FOR_ROUNDS_REPS','Circuit');
const lift=part('FOR_WEIGHT','Deadlift');
const notes='One round with 60 lb, then 2 rounds with 35 lb';
function model(rows,missing='none'){
 return Response.json({choices:[{message:{content:JSON.stringify({missing,modified:false,rows})}}]});
}
function useParsedHints(t){
 t.mock.method(globalThis,'fetch',async (_,request)=>{
  const {parsed,context}=JSON.parse(JSON.parse(request.body).messages[1].content);
  const rows=context.flatMap(({index,fields})=>{
   const pairs=fields.includes('weight')?parsed.weight:fields.includes('rounds')?parsed.rounds:null;
   return pairs?[{index,sets:pairs.map(([a,b])=>({[fields[0]]:a,[fields[1]]:b}))}]:[];
  });
  return model(rows.sort((a,b)=>Number('weight' in b.sets[0])-Number('weight' in a.sets[0])));
 });
}
function mockPlan(t,rows) {
 t.mock.method(globalThis,'fetch',async()=>model(rows));
}
test('spoken and compact AMRAPs take both numbers only from the score field',async t=>{
 useParsedHints(t);
 for(const score of ['3 rounds and 16 reps','3 rounds + 16 reps','3 + 16','3 rounds, 16 reps','3 rounds 16 reps']){
  for(const type of ['FOR_ROUNDS_REPS','Rounds + Reps','Rounds and reps']){
   const input='Metcon Rounds + reps: '+score+'\n'+notes;
   const [row]=await interpret([lift,part(type,'Circuit')],input,'scaled');
   assert.deepEqual(row,{index:1,division:'Scaled',sets:[{primaryScore:3,secondaryScore:16}]});
  }
 }
});
test('never reconstruct a missing or invalid AMRAP value from a note',async t=>{
 mockPlan(t,[{index:0,sets:[{rounds:3,reps:35}]}]);
 for(const score of ['3 rounds and','3 + -2','3 + 10000','3.5 + 2','3 + 2 or 3 + 1']){
  await assert.rejects(interpret([amrap],'Metcon Rounds + reps: '+score+'\n'+notes,'scaled'),/rounds|clarify/);
 }
});
test('model may choose an option but cannot substitute note weights or change a typed set',async t=>{
 mockPlan(t,[{index:2,sets:[{rounds:2,reps:60}]},{index:1,sets:[{reps:2,weight:35}]}]);
 const parts=[amrap,lift,part('FOR_ROUNDS_REPS','Alternate circuit')];
 const input='Strength: Deadlift 5 x 95 lb\nMetcon Rounds + reps: 3 rounds and 16 reps\n'+notes;
 const rows=scopedRows(await interpret(parts,input,'rx'),parts,input);
 assert.deepEqual(rows.map(r=>[r.index,r.sets]),[[2,[{primaryScore:3,secondaryScore:16}]],[1,[{primaryScore:5,secondaryScore:95}]]]);
 assert.ok(rows[0].comment.endsWith('3 rounds and 16 reps\n'+notes));
 assert.doesNotMatch(rows[0].comment,/Deadlift/);
 assert.ok(rows[1].comment.endsWith('Deadlift 5 x 95 lb'));
});
test('equipment quantity in strength prompts for confirmation, never a fabricated lift',async t=>{
 t.mock.method(globalThis,'fetch',async()=>model([],'weight'));
 const parts=[lift,amrap,part('FOR_ROUNDS_REPS','Alternate circuit')];
 const input='Strength: 2 35lb DB carries\nMetcon Rounds + reps: 3 rounds and 16 reps\n'+notes;
 await assert.rejects(interpret(parts,input,'rx'),/equipment|weight/);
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
 const ambiguous=confirmRounds(parts,input.replace('2 35lb DB carries','Deadlift 95 lb'),'rx',chosen);
 assert.equal(ambiguous.length,1);
 assert.equal(ambiguous[0].strengthInNotes,true);
 assert.match(ambiguous[0].comment,/Deadlift 95 lb/);
 assert.throws(()=>confirmRounds(parts,input,'unknown',chosen));
});
test('explicit strength and rounds are two separate records even with mixed weights in notes',async t=>{
 useParsedHints(t);
 const input='Strength: 5 × 95 lb\nMetcon Rounds + reps: 3 + 16\n'+notes;
 const parts=[amrap,lift];
 const result=scopedRows(await interpret(parts,input,'scaled'),parts,input);
 assert.deepEqual(result.map(x=>[x.index,x.sets[0].primaryScore,x.sets[0].secondaryScore]),[[1,5,95],[0,3,16]]);
 assert.ok(result[0].comment.endsWith('5 × 95 lb'));
 assert.ok(result[1].comment.endsWith(notes));
 assert.doesNotMatch(result[1].comment,/95 lb/);
});

const carry={...part('FOR_WEIGHT','Strength'),description:'Front rack carry for distance',sets:3};
test('live strength row count and per-hand weight drive a separate carry score',async t=>{
 useParsedHints(t);
 const parts=[part('FOR_COMMENT','Briefing'),carry,amrap,part('FOR_COMPLETION','Stretch')];
 for(const mode of ['Auto','Rounds + reps']){
  for(const strength of ['2 35lb DB front racks','two dumbbells of 35 pounds for carries','2 x 35lb KB carries']){
   const input='Strength: '+strength+'\nMetcon '+mode+': 3 rounds and 16 reps\n'+notes;
   const rows=scopedRows(await interpret(parts,input,'rx'),parts,input);
   assert.deepEqual(rows.map(r=>r.index),[1,2]);
   assert.deepEqual(rows[0].sets,Array(3).fill({primaryScore:1,secondaryScore:35}));
   assert.equal(rows[0].division,'Rx');
   assert.ok(rows[0].comment.endsWith(strength));
   assert.deepEqual(rows[1].sets,[{primaryScore:3,secondaryScore:16}]);
   assert.ok(rows[1].comment.endsWith(notes));
   assert.doesNotMatch(rows[1].comment,/Strength|Auto/);
  }
 }
 const rows=await interpret([{...carry,sets:'2'}],'Strength: 2 35 lb DB carries','rx');
 assert.equal(rows[0].sets.length,2);
});
test('a clear prescription supplies omitted reps, explicit sets win, unknown defaults stay in notes',async t=>{
 useParsedHints(t);
 const parts=[{...lift,sets:2,description:'2 sets of 5 reps'},amrap];
 const input='Strength: Deadlift 95 lb\nMetcon Auto: 3 + 16';
 const [prescribed]=await interpret(parts,input,'scaled');
 assert.deepEqual(prescribed.sets,Array(2).fill({primaryScore:5,secondaryScore:95}));
 const [explicit]=await interpret(parts,input.replace('95 lb','4 x 95 lb'),'scaled');
 assert.deepEqual(explicit.sets,[{primaryScore:4,secondaryScore:95}]);
 const unclear=[{...lift,sets:2,description:'Work up to a heavy set'},amrap];
 const rows=scopedRows(await interpret(unclear,input,'scaled'),unclear,input);
 assert.equal(rows.length,1);
 assert.equal(rows[0].index,1);
 assert.equal(rows[0].strengthInNotes,true);
 assert.match(rows[0].comment,/Deadlift 95 lb/);
});
test('AI sees the live numeric fields and index mapping without private provider identifiers',async t=>{
 const parts=[part('FOR_COMMENT','Prep'),carry,amrap,part('FOR_ROUNDS_REPS','Other')];
 const input='Strength: 2 35lb DB carries\nMetcon Auto: 3 + 16\n'+notes;
 t.mock.method(globalThis,'fetch',async(_,request)=>{
  const {context,parsed}=JSON.parse(JSON.parse(request.body).messages[1].content);
  assert.deepEqual(context.map(x=>[x.index,x.fields]),[[1,['reps','weight']],[2,['rounds','reps']],[3,['rounds','reps']]]);
  assert.equal(context[0].sets,3);
  assert.equal(parsed.prescribedIndex,1);
  assert.deepEqual(parsed.weight,[[1,35],[1,35],[1,35]]);
  assert.deepEqual(parsed.rounds,[[3,16]]);
  return Response.json({choices:[{message:{content:JSON.stringify({modified:false,missing:"none",rows:[{index:1,sets:[{reps:2,weight:70}]},{index:3,sets:[{rounds:2,reps:60}]}]})}}]});
 });
 const rows=await interpret(parts,input,'rx');
 assert.equal(rows[0].sets.length,3);
 assert.equal(rows[0].sets[0].secondaryScore,35);
 assert.equal(rows[1].index,3);
 assert.equal(rows[1].sets[0].secondaryScore,16);
});
