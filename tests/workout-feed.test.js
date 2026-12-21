import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261219233000_workout_feed.sql', import.meta.url), 'utf8');
const agent = readFileSync(new URL('../src/workout-agent.js', import.meta.url), 'utf8');

test('workout feed is Studio-gated read, paired-worker write only', () => {
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on public\.workout_feed from public, anon, authenticated/);
  assert.match(migration, /grant select \(id, payload, updated_at\) on public\.workout_feed to authenticated/);
  assert.doesNotMatch(migration, /grant (insert|update|delete)[^;]*workout_feed/);
  assert.match(migration, /app = 'workout' and expires_at > now\(\)/);
  assert.match(migration, /raise exception 'unauthorized'/);
  assert.match(migration, /octet_length\(args::text\) > 262144/);
});

test('page reads Supabase feed first, bundled data.json as fallback', () => {
  const supa = agent.indexOf("from('workout_feed')");
  const bundled = agent.indexOf("fetch('/api/workout'");
  assert.ok(supa > -1 && bundled > supa, 'Supabase feed must be tried before the bundled fallback');
});
