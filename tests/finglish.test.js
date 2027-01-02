import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeWav, toBase64, MAX_SECONDS, SAMPLE_RATE } from '../src/lib/finglishAudio.js';
import { cleanPair, readDictionary, writeDictionary } from '../src/lib/finglishDictionary.js';
import { makeHandler, validate, decodeWav, MAX_WAV_BYTES, instructions } from '../supabase/functions/olt-finglish/handler.js';
import { returnRoute } from '../src/lib/returnRoute.js';

const sample=toBase64(encodeWav(new Float32Array(SAMPLE_RATE)));
const message={mode:'text',text:'من نمی‌دونم، بریم اونجا؟',dictionary:[{from:'اونجا',to:'oonja'}]};
function request(body=message,token='test',origin='https://ourlifetoday.com') {
  return new Request('https://example.com/finglish',{method:'POST',
    headers:{origin,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
    body:JSON.stringify(body)});
}
function mock({studio=true,quota=true,output='Man nemidoonam, berim oonja?'}={}) {
  let charged=0,transcriptions=0,conversions=0;
  const handler=makeHandler({
    authorize:async()=>({id:'test-owner',studio}),
    reserve:async()=>{charged++;return quota;},
    transcribe:async()=>{transcriptions++;return 'سلام';},
    convert:async(text,dict)=>{conversions++;assert.ok(text);assert.ok(Array.isArray(dict));return output;}
  });
  return {handler,counts:()=>({charged,transcriptions,conversions})};
}

test('strict WAV limits use actual PCM bytes, not claimed duration or MIME',()=>{
  const bytes=encodeWav(new Float32Array(SAMPLE_RATE*(MAX_SECONDS+2)));
  assert.equal(bytes.length,MAX_WAV_BYTES);
  assert.equal(decodeWav(toBase64(bytes)).length,MAX_WAV_BYTES);
  assert.equal(decodeWav(toBase64(new Uint8Array(MAX_WAV_BYTES+2))),null);
  bytes[24]=0;
  assert.equal(decodeWav(toBase64(bytes)),null);
  assert.equal(decodeWav('invalid!!'),null);
  assert.ok(decodeWav(sample));
});

test('explicit spelling pairs are account-specific, bounded and removable',()=>{
  assert.deepEqual(cleanPair(' اونجا ',' oonja '),{from:'اونجا',to:'oonja'});
  assert.equal(cleanPair('اونجا','اونجا'),null);
  assert.equal(cleanPair('x','a'.repeat(81)),null);
  const map=new Map(), storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  writeDictionary('owner-a',[cleanPair('اونجا','oonja')],storage);
  assert.equal(readDictionary('owner-a',storage).length,1);
  assert.deepEqual(readDictionary('owner-b',storage),[]);
  writeDictionary('owner-a',[],storage);
  assert.equal(map.size,0);
});
test('reject malformed, mixed-mode, overlong and oversized dictionary inputs',()=>{
  assert.ok(validate(message));
  assert.equal(validate({...message,text:'a'.repeat(1501)}),null);
  assert.equal(validate({...message,audio:sample}),null);
  assert.equal(validate({...message,dictionary:Array(41).fill({from:'x',to:'y'})}),null);
  assert.equal(validate({...message,dictionary:[{from:'x',to:'سلام'}]}),null);
  assert.equal(validate({mode:'audio',audio:'bad',dictionary:[]}),null);
});
test('auth, origin, membership and invalid input reject before reserving quota',async()=>{
  const m=mock();
  for (const [req,status] of [[request(message,null),401],[request(message,'token','https://example.com'),403],[request({...message,text:''}),400]]) {
    assert.equal((await m.handler(req)).status,status);
  }
  assert.deepEqual(m.counts(),{charged:0,transcriptions:0,conversions:0});
  const denied=mock({studio:false});
  assert.equal((await denied.handler(request())).status,403);
  assert.equal(denied.counts().charged,0);
  const quota=mock({quota:false});
  assert.equal((await quota.handler(request())).status,429);
  assert.equal(quota.counts().conversions,0);
});
test('text and voice conversion return output only after one shared quota reservation',async()=>{
  const m=mock();
  const typed=await m.handler(request());
  assert.equal(typed.headers.get('cache-control'),'no-store');
  assert.deepEqual(await typed.json(),{text:'Man nemidoonam, berim oonja?'});
  assert.deepEqual(m.counts(),{charged:1,transcriptions:0,conversions:1});
  const audio=await m.handler(request({mode:'audio',audio:sample,dictionary:[]}));
  assert.deepEqual(await audio.json(),{text:'Man nemidoonam, berim oonja?',transcript:'سلام'});
  assert.deepEqual(m.counts(),{charged:2,transcriptions:1,conversions:2});
  const bad=mock({output:'سلام'});
  assert.equal((await bad.handler(request())).status,502);
  assert.match(instructions,/not an English translation/);
});
test('guest route is allowlisted; recording needs user action',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.equal(returnRoute('/studio/finglish/'),'/studio/finglish');
  assert.equal(returnRoute('https://evil.example/studio/finglish'),'/apps/');
  assert.ok(read('src/App.jsx').includes('<DeferredPage><Finglish />'));
  assert.match(read('src/App.jsx'),/studio\\\/\(piano\|widgets\|finglish\)/);
  const page=read('src/pages/Finglish.jsx');
  assert.match(page,/onClick=\{startRecording\}/);
  assert.match(page,/if \(item.send\) await convert/);
  assert.match(page,/getTracks\(\)\.forEach\(track=>track.stop\(\)\)/);
  assert.match(page,/navigator\.clipboard\.writeText\(output\)/);
  assert.doesNotMatch(read('supabase/functions/olt-finglish/index.ts'),/\.insert\(|storage\.from/);
});

import { romanize } from '../src/lib/guestFinglish.js';
import { prioritizePersonalApps } from '../src/lib/directoryCatalog.js';
test('local Persian text and public directory',()=>{
  assert.equal(romanize('سلام، خوبی؟ Hi'), 'salam, khubi? Hi');
  assert.equal(romanize('چشم'), 'chshm');
  for (const signedIn of [true,false]) {
    const paths=['/studio/piano','/studio/finglish'];
    const groups=prioritizePersonalApps({signedIn,studio:paths.map(href=>({href}))});
    const apps=Object.values(groups).flat();
    for (const path of paths) assert.equal(apps.filter(a=>a.href===path && a.guest).length,1);
    assert.ok(!apps.find(a=>a.href==='/counters').guest);
  }
});
