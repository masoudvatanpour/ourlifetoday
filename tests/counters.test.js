import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { counterToday, counterDayOffset, previewCount, MAX_COUNT, copyCounters, groupCounters } from '../src/lib/counters.js';
import { returnRoute } from '../src/lib/returnRoute.js';
import { sections } from '../src/lib/apps.js';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('daily counters use independent Pacific dates across midnight and year boundaries', () => {
  assert.equal(counterToday(new Date('2026-12-22T02:00:00Z')), '2026-12-21');
  assert.equal(counterToday(new Date('2026-12-22T09:00:00Z')), '2026-12-22');
  assert.equal(counterDayOffset('2026-12-31', 1), '2027-01-01');
  assert.equal(counterDayOffset('2027-01-01', -1), '2026-12-31');
});
test('rapid mixed taps apply in order and clamp at zero or the maximum', () => {
  assert.equal(previewCount(2, [1,1,-1,1]), 4);
  assert.equal(previewCount(0, [-1,1,1,-1]), 1);
  assert.equal(previewCount(MAX_COUNT, [1,1,-1]), MAX_COUNT - 1);
});
test('copy only missing label/person pairs, reset counts and leave original records unchanged', () => {
  const previous = [
    { id: 'a', day: '2026-12-20', label: 'Snack', person: 'Person 1', total: 5 },
    { id: 'b', day: '2026-12-20', label: 'Snack', person: 'Person 2', total: 3 },
    { id: 'c', day: '2026-12-20', label: 'Read', person: '', total: 7 },
  ];
  const today = [{ label: 'SNACK', person: 'Person 1', total: 2 }];
  assert.deepEqual(copyCounters(today, previous, '2026-12-21'), [
    { day: '2026-12-21', label: 'Snack', person: 'Person 2' },
    { day: '2026-12-21', label: 'Read', person: '' },
  ]);
  assert.equal(previous[0].total, 5);
  assert.deepEqual(groupCounters(previous).map(([person, rows]) => [person, rows.length]), [['',1],['Person 1',1],['Person 2',1]]);
});
test('counter data is not requested until signed in; deep link returns only to the allowed route', () => {
  assert.equal(returnRoute('/counters'), '/counters');
  assert.equal(returnRoute('/counters/'), '/counters');
  assert.equal(returnRoute('/counters/../other'), '/apps/');
  assert.ok(sections.find(section => section.title === 'My apps').apps.some(app => app.href === '/counters'));
  assert.ok(!sections.find(section => section.title === 'Public').apps.some(app => app.href === '/counters'));
  const app = read('src/App.jsx');
  assert.ok(app.indexOf('if (!supabaseUser)') < app.indexOf("if (page === 'counters')"));
  assert.match(app, /<Counters key=\{supabaseUser.id\}/);
  assert.match(read('src/pages/Login.jsx'), /Sign in to Counters/);
  const page = read('src/pages/Counters.jsx');
  assert.doesNotMatch(page, /localStorage|sessionStorage|indexedDB|dangerouslySetInnerHTML/);
  assert.match(page, /supabase.rpc\('adjust_daily_counter'/);
  assert.match(page, /window.confirm\(/);
});
