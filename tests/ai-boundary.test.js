import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';

// Review tripwire, not a network filter. Removals are always allowed.
const approved = new Map([
  ['supabase/functions/olt-score/index.js', ['OPENAI_API_KEY']],
  ['supabase/functions/olt-score/score.js', ['https://api.openai.com/v1/chat/completions']],
  ['src/pages/Mira.jsx', ['@nuancelabs/js-sdk']],
  ['supabase/functions/olt-mira/index.ts', ['NUANCE_API_KEY','https://api.nuancelabs.ai/session-tokens']],
  ['supabase/functions/olt-ask/index.ts', ['OPENAI_API_KEY','https://api.openai.com/v1/responses']],
  ['supabase/functions/studio-list/index.ts', ['OPENAI_API_KEY','https://api.openai.com/v1/responses']],
  ['supabase/functions/olt-finglish/index.ts', ['OPENAI_API_KEY','https://api.openai.com/v1/']],
]);

function additions(path, source) {
  const remaining = [...(approved.get(path) ?? [])];
  const markers = source.match(/\b[A-Z0-9_]+_API_KEY\b|https:\/\/api\.(?:openai\.com|nuancelabs\.ai|anthropic\.com|x\.ai)\/[\w./-]*|@nuancelabs\/js-sdk/g) ?? [];
  return markers.filter(marker=>{
    const index=remaining.indexOf(marker);
    if(index<0) return true;
    remaining.splice(index,1);
    return false;
  });
}

test('new model calls or provider credentials require an AI boundary review',()=>{
  const paths=globSync('{src,api,supabase/functions,scripts}/**/*.{js,ts,jsx,tsx,mjs}',{exclude:['**/node_modules/**']});
  assert.ok(paths.includes('supabase/functions/olt-mcp/oauth.js'));
  const changed=paths.filter(path=>additions(path,readFileSync(path,'utf8')).length);
  assert.deepEqual(changed,[],'Review docs/ai-boundaries.md before expanding AI access in '+changed.join(', '));
});

test('the review check allows removal and catches copied or additional provider calls',()=>{
  const path='supabase/functions/olt-ask/index.ts';
  const call='fetch("https://api.openai.com/v1/responses")';
  assert.equal(additions(path,'').length,0);
  assert.equal(additions(path,call+call).length,1);
  assert.equal(additions('api/other.js',call).length,1);
  assert.equal(additions(path,'env.get("OTHER_API_KEY")').length,1);
});
