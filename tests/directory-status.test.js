import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyResource, resourceTransition, directoryStatus, countStatus } from '../src/lib/directoryStatus.js';

test('directory distinguishes first load, confirmed zero, and unavailable count',()=>{
  const loading=emptyResource();
  assert.match(countStatus(loading).text,/Checking/);
  const empty=resourceTransition(loading,'ready',0,1000);
  assert.equal(countStatus(empty),null);
  assert.match(countStatus(resourceTransition(loading,'error')).text,/unavailable/);
  const failed=resourceTransition(empty,'error');
  assert.equal(failed.checkedAt,1000);
  assert.match(countStatus(failed).text,/not current/);
});

test('directory does not display an old count as current when offline, loading or failed',()=>{
  const ready=resourceTransition(emptyResource(),'ready',3,1000);
  assert.equal(countStatus(ready).text,'3 items need attention');
  assert.equal(countStatus(ready).count,3);
  assert.equal(countStatus(ready,false).count,undefined);
  assert.match(countStatus(ready,false).text,/not current/);
  assert.match(countStatus(resourceTransition(ready,'loading')).text,/Checking/);
  assert.match(countStatus(resourceTransition(ready,'error')).text,/not current/);
  assert.equal(countStatus(null),null);
});

test('directory status aggregates checks and never claims fresh when stale or partial',()=>{
  const ready=resourceTransition(emptyResource(),'ready',true,1000);
  assert.equal(directoryStatus({one:ready},true,2000).tone,'ok');
  assert.equal(directoryStatus({one:ready},true,400000).tone,'warning');
  assert.match(directoryStatus({one:ready,two:emptyResource()},true,2000).text,/Checking/);
  assert.equal(directoryStatus({one:ready,two:resourceTransition(emptyResource(),'error')},true,2000).tone,'warning');
  assert.match(directoryStatus({one:ready},false,2000).text,/Offline/);
});

test('directory preserves account boundary and handles retry and pull without navigation',()=>{
  const page=readFileSync(new URL('../src/pages/AllApps.jsx',import.meta.url),'utf8');
  assert.match(page,/key=\{supabaseUser\?\.id \?\? 'guest'\}/);
  assert.match(page,/if \(!user \|\| !supabase\) return/);
  assert.match(page,/resources\.studio\.phase !== 'error' && online/);
  assert.match(page,/filter\(app => user \|\| !app\.privateOnly\)/);
  assert.match(page,/Object\.values\(pollers\)\.forEach\(p=>p\.stop\(\)\)/);
  assert.match(page,/event\.preventDefault\(\); refresh\(\)/);
  assert.match(page,/Refresh apps/);
});

test('directory prioritizes enabled workouts, shares tile sizing, and tucks healthy metadata below apps',()=>{
  const page=readFileSync(new URL('../src/pages/AllApps.jsx',import.meta.url),'utf8');
  const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');
  assert.match(page,/\.\.\.\(training \? \[workouts\] : \[\]\), \.\.\.\(finglish \? \[finglish\] : \[\]\)/);
  assert.match(page,/const finglish = studio\.find/);
  assert.match(page,/studio\.filter\(app => app\.href !== '\/studio\/finglish'\)/);
  assert.match(page,/className="app-badge"/);
  assert.doesNotMatch(page,/Hide Workouts/);
  assert.match(page,/user && summary\.tone === 'warning' && <div className="directory-status"/);
  assert.ok(page.indexOf('results.map') < page.indexOf('<details className="directory-status-details">'));
  assert.match(page,/<summary>App status &amp; refresh<\/summary>/);
  assert.doesNotMatch(page,/<details className="directory-status-details"[^>]*\bopen\b/);
  assert.match(css,/\.directory \.app-grid \{ grid-template-columns: repeat\(auto-fill,/);
  assert.match(css,/\.directory \.app-grid \{ grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.doesNotMatch(css,/\.directory \.public-apps \{ grid-template-columns|\.directory \.app-grid:not\(\.public-apps\)/);
});
