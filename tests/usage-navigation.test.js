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
