import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyResource, resourceTransition, directoryStatus, countStatus } from '../src/lib/directoryStatus.js';
import { groupLabels, prioritizePersonalApps } from '../src/lib/directoryCatalog.js';

const page=readFileSync(new URL('../src/pages/AllApps.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');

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
  assert.match(page,/key=\{supabaseUser\?\.id \?\? 'guest'\}/);
  assert.match(page,/if \(!user \|\| !supabase\) return/);
  assert.match(page,/resources\.studio\.phase !== 'error' && online/);
  assert.match(page,/prioritizePersonalApps\(\{ training, studio, signedIn: !!user \}\)/);
  assert.match(page,/Object\.values\(pollers\)\.forEach\(p=>p\.stop\(\)\)/);
  assert.match(page,/event\.preventDefault\(\); refresh\(\)/);
  assert.match(page,/refreshRef\.current\?\.\(\)\}>Try again/);
});

test('directory shares tile sizing, shows warnings and offers to enable disabled workouts',()=>{
  assert.match(page,/apps: personalApps/);
  assert.match(page,/apps: studioApps/);
  assert.match(page,/user && summary\.tone === 'warning' && <div className="directory-status"/);
  const buttons = page.match(/<button\b.*?<\/button>/gs)?.filter(button => button.includes('onClick={toggleTraining}'));
  assert.equal(buttons?.length, 1);
  assert.match(page,/user && training === false && [\s\S]*?onClick=\{toggleTraining\}/);
  assert.match(buttons[0], /Enable Workouts/);
  assert.doesNotMatch(buttons[0], /Disable Workouts|Hide Workouts/);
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
  const reminders=member.personalApps.find(a=>a.href==='/parent/reminders');
  assert.equal(reminders.icon,'Bell');
  const disabled=prioritizePersonalApps({training:false,studio,signedIn:true});
  assert.equal(disabled.personalApps[0].href,'/parent/reminders');
  assert.ok(!disabled.personalApps.some(a=>a.href==='/workout/'));
  const nonmember=prioritizePersonalApps({training:true,studio:[],signedIn:true});
  assert.ok(!nonmember.personalApps.some(a=>['/studio/finglish','/studio/piano'].includes(a.href)));
  assert.deepEqual(nonmember.adminApps,[]);
  const guest=prioritizePersonalApps({training:true,studio,signedIn:false});
  assert.ok(!guest.personalApps.some(a=>['/workout/','/studio/finglish','/studio/piano','/studio/meal-planner','/studio/family-os','/benefits'].includes(a.href)));
  assert.ok(!guest.familyApps.some(a=>['/studio/piano','/studio/meal-planner','/studio/family-os'].includes(a.href)));
  assert.equal(groupLabels['My apps'], 'Family Apps');
  for (const directory of [guest, member, nonmember, disabled]) {
    assert.ok(directory.personalApps.some(app => app.href === '/2027-goals'), 'Yearly Goals in Family Apps');
    assert.deepEqual(directory.familyApps.slice(0, 2).map(a => a.href), ['/games/', '/dice']);
    assert.equal(Object.values(directory).flat().filter(app => app.href === '/2027-goals').length, 1);
  }
  assert.deepEqual(guest.studioApps,[]);
  assert.deepEqual(guest.adminApps,[]);
});

test('directory icons keep distinct colors in each group across sign-in', () => {
  const guest = prioritizePersonalApps({signedIn:false});
  const member = prioritizePersonalApps({signedIn:true, training:true});
  for (const group of ['personalApps', 'familyApps']) {
    const colors = member[group].map(app => app.color);
    assert.equal(new Set(colors).size, colors.length);
    for (const app of guest[group]) {
      assert.equal(member[group].find(item => item.href === app.href)?.color, app.color);
    }
  }
});

test('mobile cards have compact two-column reflow, accessible fresh-count badges',()=>{
  assert.match(css,/max\(9rem,calc\(50% - 5px\)\)/);
  assert.match(page,/attention\?\.count > 0 && <span className="app-badge">/);
  assert.match(page,/<span className="sr-only">\{attention\.text\}<\/span>/);
  assert.match(page,/attention && !attention.count && <span className="app-lock"/);
});
