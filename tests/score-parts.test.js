import test from 'node:test';
import assert from 'node:assert/strict';
import {scopedRows} from '../supabase/functions/olt-score/score.js';
const parts=[{scoreType:'Weight',title:'Strength'},{scoreType:'Time',title:'Sprint'}];
const lift={index:0,sets:[{primaryScore:2,secondaryScore:60}]}, timed={index:1,sets:[{primaryScore:7,secondaryScore:5}]};
const input='Strength: Clean 2 × 60 lb\nMetcon Time: 7:05\n40 lb front racks';
test('each part receives its own notes regardless of row order',()=>{
 const [m,s]=scopedRows([timed,lift],parts,input);
 assert.equal(m.comment,"[Masoud's Muse] Metcon Time: 7:05\n40 lb front racks");
 assert.equal(s.comment,"[Masoud's Muse] Strength: Clean 2 × 60 lb");
 assert.throws(()=>scopedRows([timed],parts,input));
});
test('one Metcon needs no strength entry',()=>{
 const only='Metcon Time: 7:05\n40 lb front racks';
 assert.equal(scopedRows([{...timed,index:0}],[parts[1]],only)[0].comment,"[Masoud's Muse] "+only);
});
test('multi-part dictation never duplicates combined text',()=>{
 const rows=scopedRows([lift,timed],parts,'clean and sprint');
 assert.equal(rows[1].comment,"[Masoud's Muse] Sprint: 7:05");
});