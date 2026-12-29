import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prioritizePersonalApps } from '../src/lib/directoryCatalog.js';
import { returnRoute } from '../src/lib/returnRoute.js';

test('owner destinations appear only in Admin and support safe sign-in returns', () => {
  const studio = ['usage', 'external-accounts', 'message-bus', 'connections']
    .map(name => ({ href: '/admin/' + name }));
  const menu = prioritizePersonalApps({ studio, signedIn:true });
  assert.deepEqual(menu.adminApps, studio);
  for (const group of [menu.personalApps, menu.familyApps, menu.studioApps])
    assert.ok(!group.some(app => studio.some(item => item.href === app.href)));
  assert.deepEqual(prioritizePersonalApps({ studio, signedIn:false }).adminApps, []);
  for (const {href} of studio) {
    assert.equal(returnRoute(href), href);
    assert.equal(returnRoute(href + '/'), href);
    assert.equal(returnRoute(href + '?next=other'), '/apps/');
  }
});

test('reports, external accounts and bus operations are owner-only and separate from Connections', () => {
  const app = readFileSync('src/App.jsx','utf8');
  const directory = readFileSync('src/pages/AllApps.jsx','utf8');
  const ownerCards = [...directory.matchAll(/catalog\.owner\s*\?\s*\[([^\]]*)\]/g)].map(m => m[1]).join('\n');
  for (const [slug, name] of [['usage','UsageReports'], ['external-accounts','ExternalAccounts'], ['message-bus','MessageBus']]) {
    assert.ok(ownerCards.includes('/admin/' + slug), slug);
    assert.ok(app.includes('<OwnerOnly userId={supabaseUser.id}><'+name+' /></OwnerOnly>'), name);
  }
  assert.doesNotMatch(readFileSync('src/pages/Connections.jsx','utf8'), /WeeklyReports|weekly_usage|PushPressExecutor|BusHealth|ExternalAccounts/);
  assert.match(readFileSync('src/pages/ExternalAccounts.jsx','utf8'), /<PushPressExecutor/);
});
