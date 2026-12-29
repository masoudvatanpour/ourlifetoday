import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prioritizePersonalApps } from '../src/lib/directoryCatalog.js';
import { returnRoute } from '../src/lib/returnRoute.js';

test('Usage Reports is an independent Admin destination', () => {
  const report = { title:'Usage Reports', href:'/admin/usage' };
  const studio = [report, { href:'/admin/connections' }];
  const menu = prioritizePersonalApps({ studio, signedIn:true });
  assert.deepEqual(menu.adminApps, studio);
  for (const group of [menu.personalApps, menu.familyApps, menu.studioApps])
    assert.ok(!group.includes(report));
  assert.deepEqual(prioritizePersonalApps({ studio, signedIn:false }).adminApps, []);
  assert.equal(returnRoute(report.href), report.href);
  assert.equal(returnRoute(report.href + '/'), report.href);
  assert.equal(returnRoute(report.href + '?next=other'), '/apps/');
  assert.doesNotMatch(readFileSync('src/pages/Connections.jsx','utf8'), /WeeklyReports|weekly_usage/);
  assert.match(readFileSync('src/App.jsx','utf8'), /<OwnerOnly [^>]+><UsageReports \/><\/OwnerOnly>/);
  assert.match(readFileSync('src/pages/AllApps.jsx','utf8'), /catalog\.owner \? \[\{ title:'Usage Reports'/);
});

test('external accounts and bus operations are separate owner destinations',()=>{
  const admin=[{href:'/admin/external-accounts'},{href:'/admin/message-bus'}];
  const menu=prioritizePersonalApps({studio:admin,signedIn:true});
  assert.deepEqual(menu.adminApps,admin);
  assert.deepEqual(menu.studioApps,[]);
  assert.deepEqual(prioritizePersonalApps({studio:admin,signedIn:false}).adminApps,[]);
  for(const {href} of admin){
    assert.equal(returnRoute(href),href);
    assert.equal(returnRoute(href+'?next=other'),'/apps/');
  }
  const app=readFileSync('src/App.jsx','utf8');
  for(const name of ['ExternalAccounts','MessageBus'])
    assert.ok(app.includes('<OwnerOnly userId={supabaseUser.id}><'+name+' /></OwnerOnly>'));
  assert.doesNotMatch(readFileSync('src/pages/Connections.jsx','utf8'),/PushPressExecutor|BusHealth|ExternalAccounts/);
  assert.match(readFileSync('src/pages/ExternalAccounts.jsx','utf8'),/<PushPressExecutor/);
});
