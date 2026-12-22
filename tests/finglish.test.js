import assert from 'node:assert/strict';
import test from 'node:test';
import { audioFormat, recordingOptions, dictionaryRows, readDictionary, saveDictionary } from '../src/lib/finglish.js';
import { validRequest, instructions } from '../supabase/functions/olt-finglish/policy.js';
import { returnRoute } from '../src/lib/returnRoute.js';
import { sections } from '../src/lib/apps.js';

test('Finglish is signed-in only and OAuth returns only to its known path',()=>{
  assert.equal(sections[1].apps.find(app=>app.href==='/finglish').privateOnly,true);
  assert.equal(returnRoute('/finglish/'),'/finglish');
  assert.equal(returnRoute('https://evil.test/finglish'),'/apps/');
});
test('recording selects an Apple-compatible format when offered',()=>{
  assert.equal(recordingOptions({isTypeSupported:t=>t==='audio/mp4'}).mimeType,'audio/mp4');
  assert.equal(audioFormat('audio/webm;codecs=opus'),'webm');
  assert.equal(audioFormat('audio/mp4'),'mp4');
  assert.equal(audioFormat('text/html'),null);
});
test('dictionary is explicitly stored per account, bounded and removable',()=>{
  const map = new Map(), storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  assert.equal(dictionaryRows(Array(100).fill({source:'خوب',spelling:'khoob'})).length,30);
  assert.equal(saveDictionary('one',[{source:'خوب',spelling:'khoob'}],storage),true);
  assert.deepEqual(readDictionary('one',storage),[{source:'خوب',spelling:'khoob'}]);
  assert.deepEqual(readDictionary('two',storage),[]);
  saveDictionary('one',[],storage);
  assert.equal(map.size,0);
});
test('server validates bounded text, audio, dictionary and exclusive input',()=>{
  assert.ok(validRequest({text:'سلام',dictionary:[]}));
  assert.ok(validRequest({audio:'YQ==',format:'mp4',dictionary:[]}));
  assert.ok(!validRequest({audio:'YQ==',format:'html',dictionary:[]}));
  assert.ok(!validRequest({text:'سلام',audio:'YQ==',format:'mp4',dictionary:[]}));
  assert.ok(!validRequest({text:'x'.repeat(1501),dictionary:[]}));
  assert.ok(!validRequest({text:'سلام',dictionary:Array(31).fill({source:'خوب',spelling:'khob'})}));
  assert.match(instructions,/Never translate Persian into English/);
});
