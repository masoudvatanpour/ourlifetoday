import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyResource, resourceTransition, directoryStatus, countStatus } from '../src/lib/directoryStatus.js';
import { prioritizePersonalApps } from '../src/lib/directoryCatalog.js';

test('directory distinguishes first load, confirmed zero, and unavailable count',()=>{
  const loading=emptyResource();
  assert.match(countStatus(loading).text,/Checking/);
  const empty=resourceTransition(loading,'ready',0,1000);
  assert.equal(countStatus(empty,true,2000),null);
  assert.match(countStatus(resourceTransition(loading,'error')).text,/unavailable/);
  const failed=resourceTransition(empty,'error');
  assert.equal(failed.checkedAt,1000);
  assert.match(countStatus(failed).text,/not current/);
});

test('directory does not display an old count as current when offline, loading or failed',()=>{
  const ready=resourceTransition(emptyResource(),'ready',3,1000);
  assert.deepEqual(countStatus(ready,true,2000),{text:'3 items need attention',count:3,tone:'warning'});
  const stale=countStatus(ready,true,301001);
  assert.match(stale.text,/not current/);
  assert.equal(stale.count,undefined);
  assert.equal(countStatus(ready,false,2000).count,undefined);
  assert.equal(countStatus(resourceTransition(ready,'error'),true,2000).count,undefined);
  assert.equal(countStatus(resourceTransition(ready,'loading'),true,2000).count,undefined);
  assert.match(countStatus(ready,false).text,/not current/);
  assert.match(countStatus(resourceTransition(ready,'loading')).text,/Checking/);
  assert.match(countStatus(resourceTransition(ready,'error')).text,/not current/);
  assert.equal(countStatus(null),null);
  assert.deepEqual(countStatus(resourceTransition(emptyResource(),'ready',1,1000),true,2000),{text:'1 item needs attention',count:1,tone:'warning'});
  assert.equal(countStatus({phase:'ready',value:3,checkedAt:null},true,2000).count,undefined);
  assert.equal(countStatus({phase:'ready',value:3,checkedAt:3000},true,2000).count,undefined);
  assert.equal(countStatus(resourceTransition(emptyResource(),'ready',-1,1000),true,2000).count,undefined);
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
  assert.match(page,/prioritizePersonalApps\(\{ training, studio, signedIn: !!user \}\)/);
  assert.match(page,/Object\.values\(pollers\)\.forEach\(p=>p\.stop\(\)\)/);
  assert.match(page,/event\.preventDefault\(\); refresh\(\)/);
  assert.match(page,/Refresh apps/);
});

test('directory prioritizes enabled workouts, shares tile sizing, and shows no healthy-status or disable cards',()=>{
  const page=readFileSync(new URL('../src/pages/AllApps.jsx',import.meta.url),'utf8');
  const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');
  assert.match(page,/apps: personalApps/);
  assert.match(page,/apps: studioApps/);
  assert.match(page,/user && summary\.tone === 'warning' && <div className="directory-status"/);
  assert.doesNotMatch(page,/App settings &amp; status|directory-status-details/);
  assert.doesNotMatch(page,/training \? 'Disable Workouts'/);
  assert.match(page,/training === false/);
  assert.match(page,/Enable Workouts/);
  assert.match(css,/\.directory \.app-grid \{ grid-template-columns: repeat\(auto-fill,/);
  assert.doesNotMatch(css,/\.directory \.public-apps \{ grid-template-columns|\.directory \.app-grid:not\(\.public-apps\)/);
});

test('My apps daily, Kids & family, Studio experiments, Admin panel grouping',()=>{
  const studio=[
    {title:'Finglish',href:'/studio/finglish'},
    {title:'Piano Coach',href:'/studio/piano'},
    {title:'Kids and Family Meal Planner',href:'/studio/meal-planner'},
    {title:'Family OS',href:'/studio/family-os'},
    {title:'Family Storybooks',href:'/studio/family-books'},
    {title:'Shopping list',href:'/studio/list'},
    {title:'iPhone widgets',href:'/studio/widgets'},
    {title:'Connection Center',href:'/admin/connections'},
  ];
  const member=prioritizePersonalApps({training:true,studio,signedIn:true});
  assert.deepEqual(member.personalApps.slice(0,3).map(a=>a.href),['/workout/','/parent/reminders','/studio/finglish']);
  for (const href of ['/games/','/dice','/goals','/studio/piano','/studio/meal-planner','/studio/family-os','/studio/family-books'])
    assert.ok(member.familyApps.some(a=>a.href===href), href+' in Kids & family');
  assert.ok(!member.personalApps.some(a=>a.href==='/goals'));
  assert.deepEqual(member.adminApps.map(a=>a.href),['/studio/widgets','/admin/connections']);
  assert.deepEqual(member.studioApps.map(a=>a.href),['/studio/list']);
  // Reminders bell color is distinct from the workout icon color.
  const reminders=member.personalApps.find(a=>a.href==='/parent/reminders');
  assert.notEqual(reminders.color, member.personalApps[0].color);
  const disabled=prioritizePersonalApps({training:false,studio,signedIn:true});
  assert.equal(disabled.personalApps[0].href,'/parent/reminders');
  assert.ok(!disabled.personalApps.some(a=>a.href==='/workout/'));
  const nonmember=prioritizePersonalApps({training:true,studio:[],signedIn:true});
  assert.ok(!nonmember.personalApps.some(a=>['/studio/finglish','/studio/piano'].includes(a.href)));
  assert.deepEqual(nonmember.adminApps,[]);
  const guest=prioritizePersonalApps({training:true,studio,signedIn:false});
  assert.ok(!guest.personalApps.some(a=>['/workout/','/studio/finglish','/studio/piano','/studio/meal-planner','/studio/family-os','/benefits'].includes(a.href)));
  assert.ok(!guest.familyApps.some(a=>['/studio/piano','/studio/meal-planner','/studio/family-os'].includes(a.href)));
  assert.deepEqual(guest.studioApps,[]);
  assert.deepEqual(guest.adminApps,[]);
});

test('mobile cards have compact two-column reflow, accessible fresh-count badges and settings-only workout control',()=>{
  const page=readFileSync(new URL('../src/pages/AllApps.jsx',import.meta.url),'utf8');
  const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');
  assert.match(css,/max\(9rem,calc\(50% - 5px\)\)/);
  assert.match(page,/attention\?\.count > 0 && <span className="app-badge">/);
  assert.match(page,/<span className="sr-only">\{attention\.text\}<\/span>/);
  assert.match(page,/attention && !attention.count && <span className="app-lock"/);
  const settings=page.indexOf('<details className="directory-status-details">');
  assert.ok(settings < page.indexOf('onClick={toggleTraining}'));
  assert.match(page,/training && !window\.confirm\('Disable Workouts\?/);
  assert.doesNotMatch(page,/Hide Workouts/);
});
