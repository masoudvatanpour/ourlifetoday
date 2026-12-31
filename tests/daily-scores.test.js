import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dailyScores} from '../src/lib/dailyScores.js';
test('provider snapshots replace stale logged entries and preserve pending work',()=>{
 const session_date='2026-01-01', old=[{session_date,status:'logged'},{session_date,status:'pending'}];
 const scores=['Weight','Time'].map((type,i)=>({type,division:'Scaled',unit:'IMPERIAL',sets:[{primaryScore:2,secondaryScore:i?5:40}]}));
 const rows=dailyScores([{session_date,scores,checked_at:0}],old);
 assert.equal(rows.length,3);
 assert.match(rows[0].result_text,/2 × 40 lb/);
 assert.match(rows[1].result_text,/2:05/);
 assert.deepEqual(dailyScores([{session_date,scores:[]}],old),[old[1]]);
 assert.deepEqual(dailyScores([],old),old);
});