import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate} from '../supabase/functions/olt-score/score.js';
const parts=['Weight','Time','Rounds + Reps','Reps'].map(scoreType=>({scoreType,unit:'IMPERIAL',divisions:['Rx','Scaled']}));
const run=(input,index,sets,modified=false)=>validate({unclear:false,modified,rows:[{index,sets}]},parts,input,'rx')[0];
test('preserves mixed loads and modifications',()=>{
 assert.equal(run('3 x 70 lb, 2 x 80 lb',0,[[3,70],[2,80]],true).division,'Scaled');
 assert.equal(run('fitness 8:05',1,[[8,5]]).division,'Scaled');
 assert.equal(run('5 + 3',2,[[5,3]]).sets[0].secondaryScore,3);
 assert.equal(run('21 reps',3,[[21,null]]).sets[0].primaryScore,21);
});
test('rejects invented scores and invalid times',()=>{
 assert.throws(()=>run('80 lb',0,[[1,80]]));
 assert.throws(()=>run('8:60',1,[[8,60]]));
 assert.throws(()=>run('3 reps',3,[[5,null]]));
 assert.throws(()=>run('3 x 50 kg',0,[[3,50]]));
});
test('interpretation strips provider references and prior scores',async t=>{
 const {interpret}=await import('../supabase/functions/olt-score/score.js');
 t.mock.method(globalThis,'fetch',async (_,options)=>{
  assert.doesNotMatch(options.body,/private-marker/);
  return Response.json({choices:[{message:{content:JSON.stringify({missing:'none',modified:false,rows:[{index:0,sets:[{minutes:7,seconds:15}]}]})}}]});
 });
 const [row]=await interpret([{...parts[1],ref:'private-marker',scores:['private-marker']}],'7:15','scaled','private-marker');
 assert.equal(row.division,'Scaled');
});
