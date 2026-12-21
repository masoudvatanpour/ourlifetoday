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
