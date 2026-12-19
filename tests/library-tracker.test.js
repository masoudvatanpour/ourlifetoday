import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {libraryToday,dayOffset,daysUntil,needsAttention,libraryDeadlineLabel,libraryCountFilter,sortLibrary} from '../src/lib/libraryTracker.js';
import {returnRoute} from '../src/lib/returnRoute.js';
import {sections} from '../src/lib/apps.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Pacific calendar dates across midnight and year boundaries',()=>{
  assert.equal(libraryToday(new Date('2026-12-20T03:00Z')),'2026-12-19');
  assert.equal(daysUntil('2027-01-01','2026-12-31'),1);
  assert.equal(dayOffset('2026-12-30',3),'2027-01-02');
});
test('ready holds, overdue and due soon loans need attention; waiting holds do not',()=>{
  const today='2026-12-19';
  assert.equal(needsAttention({status:'ready',deadline:null},today),true);
  assert.equal(needsAttention({status:'loan',deadline:'2026-12-18'},today),true);
  assert.equal(needsAttention({status:'loan',deadline:'2026-12-22'},today),true);
  assert.equal(needsAttention({status:'loan',deadline:'2026-12-23'},today),false);
  assert.equal(needsAttention({status:'waiting'},today),false);
  assert.equal(libraryDeadlineLabel({status:'ready'},today),'Check pickup deadline in KCLS');
  assert.equal(libraryDeadlineLabel({status:'ready',deadline:'2026-12-18'},today),'Recorded pickup deadline passed');
  assert.equal(libraryCountFilter(today),'status.eq.ready,and(status.eq.loan,deadline.lte.2026-12-22)');
  assert.deepEqual(sortLibrary([{title:'A'},{title:'B',deadline:'2026-12-20'}]).map(i=>i.title),['B','A']);
});
test('private route, safe OAuth return, no client credential storage',()=>{
  assert.equal(returnRoute('/library'),'/library');
  assert.equal(returnRoute('/library/'),'/library');
  assert.equal(returnRoute('/library/../other'),'/apps/');
  assert.ok(sections.find(s=>s.title==='My apps').apps.some(a=>a.href==='/library'));
  const app=read('src/App.jsx');
  assert.ok(app.indexOf('if (!supabaseUser)')<app.indexOf("if (page === 'library')"));
  assert.match(app,/<LibraryTracker key=\{supabaseUser.id\}/);
  assert.doesNotMatch(read('src/pages/LibraryTracker.jsx'),/localStorage|sessionStorage|indexedDB|dangerouslySetInnerHTML/);
  const sql=read('supabase/migrations/20261219200000_library_tracker.sql');
  assert.match(sql,/enable row level security/);
  assert.match(sql,/revoke all .* from public, anon, authenticated/);
  assert.match(sql,/using \(\(select auth.uid\(\)\) = owner_id\) with check \(\(select auth.uid\(\)\) = owner_id\)/);
});
