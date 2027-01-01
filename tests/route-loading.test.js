import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync('src/App.jsx','utf8');
test('standalone private pages load as split routes only after account auth',()=>{
  const login = app.indexOf('if (!supabaseUser) return <Navigate to="/login"');
  assert.ok(login >= 0, 'missing signed-out redirect');
  for(const [page,component] of [
    ['home','HomeDashboard'],['benefits','Benefits'],['counters','Counters'],['yearly-goals','YearlyGoals'],['library','LibraryTracker'],
    ['family-books','FamilyBooks'],['finglish','Finglish'],['piano','Piano'],['widgets','Widgets'],
    ['connections','Connections'],['usage','UsageReports'],['mira','Mira'],
    ['external-accounts','ExternalAccounts'],['message-bus','MessageBus'],
    ['shopping','Shopping'],['studio','Studio'],['reminders','Reminders'],['rentals','Rentals']
  ]){
    assert.ok(app.includes("const "+component+" = lazy(() => import('./pages/"+component+"'));"),component);
    const route = app.indexOf(`if (page === '${page}')`);
    assert.ok(route > login, page);
    assert.ok(app.startsWith(`if (page === '${page}') return <DeferredPage key={supabaseUser.id + page}>`, route), page);
  }
});
test('shared route loading state is accessible; failed route has retry and escape',()=>{
  assert.match(app,/className="route-loading" role="status"/);
  assert.match(app,/getDerivedStateFromError/);
  assert.match(app,/window\.location\.reload\(\).*Try again/);
  assert.match(app,/href="\/apps\/">All apps/);
  assert.match(app,/feedback: \{ vibrate: \(\) => false, tick\(\) \{\}, dispose\(\) \{\} \}/);
});
