import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync('src/App.jsx','utf8');
test('standalone private pages load as split routes only after account auth',()=>{
  for(const [page,component] of [
    ['benefits','Benefits'],['counters','Counters'],['library','LibraryTracker'],
    ['family-books','FamilyBooks'],['piano','Piano'],['widgets','Widgets'],
    ['connections','Connections'],['token-generator','TokenGenerator'],
    ['shopping','Shopping'],['studio','Studio'],['reminders','Reminders'],['rentals','Rentals']
  ]){
    assert.ok(app.includes("const "+component+" = lazy(() => import('./pages/"+component+"'));"),component);
    assert.ok(app.indexOf('if (!supabaseUser)')<app.indexOf("if (page === '"+page+"')"),page);
    assert.ok(app.includes("if (page === '"+page+"') return <DeferredPage key={supabaseUser.id + page}>"),page);
  }
});
test('shared route loading state is accessible; failed route has retry and escape',()=>{
  assert.match(app,/className="route-loading" role="status"/);
  assert.match(app,/getDerivedStateFromError/);
  assert.match(app,/window\.location\.reload\(\).*Try again/);
  assert.match(app,/href="\/apps\/">All apps/);
  assert.match(app,/feedback: \{ vibrate: \(\) => false, tick\(\) \{\}, dispose\(\) \{\} \}/);
});
