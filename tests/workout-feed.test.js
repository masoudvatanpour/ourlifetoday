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

import { gymFeedStatus, readGymFeed, STALE_AFTER_MS } from '../src/lib/workoutFreshness.js';

const now = Date.parse('2026-01-02T12:00:00Z');
const freshFeed = { days: [], updated: new Date(now - 3600000).toISOString() };
const failed = async () => { throw new Error('network unavailable'); };

test('successful but old gym feed is explicitly stale; import and check times differ', () => {
  const result = {source:'live', feed:{days:[], updated:new Date(now-STALE_AFTER_MS).toISOString()}, checkedAt:now};
  const status = gymFeedStatus(result, {now});
  assert.match(status.message,/Stale/);
  assert.equal(status.tone,'warning');
  assert.equal(status.checkedAt,now);
  assert.equal(status.importAt,now-STALE_AFTER_MS);
});

test('fallback is labeled stale even if its timestamp is recent; failed refresh retains previous feed', async () => {
  const fallback = await readGymFeed({live:failed,fallback:async()=>freshFeed});
  assert.equal(fallback.source,'fallback');
  assert.equal(fallback.checkedAt,null);
  assert.match(gymFeedStatus(fallback,{now}).message,/Stale.*fallback/);
  const previous = {source:'live',feed:freshFeed,checkedAt:now-1000};
  const retained = await readGymFeed({live:failed,fallback:async()=>assert.fail('do not replace loaded data'),previous});
  assert.equal(retained.feed,freshFeed);
  assert.equal(retained.checkedAt,previous.checkedAt);
  assert.match(gymFeedStatus(retained,{now}).message,/refresh failed/);
});

test('missing or malformed feed and unreachable fallback do not throw or fabricate workout', async () => {
  const result = await readGymFeed({live:async()=>({days:'not an array'}),fallback:failed});
  assert.equal(result.feed,null);
  assert.match(gymFeedStatus(result,{now}).message,/unavailable/);
});

test('only recent live imports are current; unknown timestamp, offline and updating have explicit status', async () => {
  const live = await readGymFeed({live:async()=>freshFeed,fallback:failed});
  assert.equal(gymFeedStatus(live,{now}).tone,'ok');
  assert.match(gymFeedStatus(live,{now,online:false}).message,/Offline/);
  assert.match(gymFeedStatus(live,{now,refreshing:true}).message,/Checking/);
  assert.match(gymFeedStatus({...live,feed:{days:[]}},{now}).message,/freshness unknown/);
  assert.match(gymFeedStatus({...live,feed:{days:[],updated:'invalid'}},{now}).message,/freshness unknown/);
  assert.match(gymFeedStatus({...live,feed:{days:[],updated:new Date(now+3600000).toISOString()}},{now}).message,/freshness unknown/);
});

test('workout shell has explicit accessible loading, retry and status controls',()=>{
  const html = readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  assert.match(html, /id="refresh-workout"/);
  assert.match(html, /aria-label="Workout sync status"/);
  assert.match(html, /class="card state" role="status"/);
  assert.match(agent, /id="retry-workout"/);
  assert.match(agent, /personal-warning/);
  assert.match(html, /prefers-reduced-motion/);
});

test('workout content precedes collapsed management; degraded source status remains prominent',()=>{
  const html = readFileSync(new URL('../public/workout/index.html',import.meta.url),'utf8');
  const main = html.indexOf('<main id="app">');
  const options = html.indexOf('<details class="card" id="workout-options" hidden>');
  assert.ok(main > html.indexOf('id="source-warning"') && options > main);
  assert.ok(html.indexOf('id="personal"', options) > options);
  assert.ok(html.indexOf('id="source"', options) > options);
  assert.match(html, /id="open-workout-options"[^>]*hidden/);
  assert.match(agent, /options\.open = true/);
  assert.match(agent, /sourceWarning\.hidden = !warning/);
  assert.match(agent, /summary\.tone === 'warning' \? summary\.message : ''/);
  assert.match(agent, /options\.hidden=false;\s*optionsButton\.hidden=false;/);
  assert.match(agent, /Open Options to add a workout\./);
});

test('personal workout date input stays constrained by a shrinkable form column', () => {
  const html = readFileSync(new URL('../public/workout/index.html', import.meta.url), 'utf8');
  assert.match(html, /#personal form\s*\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(html, /#personal form > label\s*\{[^}]*min-width:0/);
  const controls = html.match(/#personal input, #personal textarea, #personal button\s*\{([^}]+)\}/)?.[1];
  for (const rule of ['box-sizing:border-box', 'width:100%', 'min-width:0', 'max-width:100%']) assert.ok(controls?.includes(rule), rule);
  assert.match(html, /#personal input\[type="date"\]\s*\{[^}]*-webkit-appearance:none[^}]*min-height:48px/);
  assert.match(html, /<label>Date<input type="date" required name="day"><\/label>/);
});
