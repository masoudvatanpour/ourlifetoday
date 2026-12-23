import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { counterToday, counterDayOffset, previewCount, MAX_COUNT, copyCounters, displayCounters } from '../src/lib/counters.js';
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
  assert.deepEqual(displayCounters(previous).map(row => [row.id, row.displayLabel, row.total]), [
    ['c','Read',7], ['a','Snack (Person 1)',5], ['b','Snack (Person 2)',3],
  ]);
  assert.equal(previous[0].label, 'Snack');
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

test('legacy identities remain independently visible, even when a literal label matches a combined label', () => {
  const rows = [
    { id: '1', label: 'Snack', person: 'Kid', total: 4 },
    { id: '2', label: 'Snack (Kid)', person: '', total: 10 },
    { id: '3', label: 'Snack (Kid) (2)', person: '', total: 2 },
    { id: '4', label: 'Snack', person: '', total: 1 },
  ];
  const displayed = displayCounters(rows);
  assert.equal(displayed.length, rows.length);
  assert.equal(new Set(displayed.map(row => row.displayLabel.toLowerCase())).size, rows.length);
  const byId = Object.fromEntries(displayed.map(row => [row.id, row]));
  assert.equal(byId['1'].displayLabel, 'Snack (Kid) (3)');
  assert.equal(byId['2'].displayLabel, 'Snack (Kid)');
  assert.equal(byId['3'].displayLabel, 'Snack (Kid) (2)');
  assert.equal(byId['4'].displayLabel, 'Snack');
  assert.deepEqual(displayed.map(({id,total}) => ({id,total})).sort((a,b)=>a.id.localeCompare(b.id)),
    rows.map(({id,total}) => ({id,total})));
  assert.equal(rows[0].person, 'Kid');
});

test('label-only add form leads with the selected-day navigator immediately below', () => {
  const page = read('src/pages/Counters.jsx');
  assert.ok(page.indexOf('onSubmit={add}') < page.indexOf('aria-label="Select a day"'));
  assert.ok(page.indexOf('aria-label="Select a day"') < page.indexOf('aria-label="Counters for the selected day"'));
  assert.doesNotMatch(page, /Person \(optional\)|counter-people|Unassigned|groupCounters/);
  assert.match(page, /insert\(\[\{ day, label: cleaned, person: '' \}\], false\)/);
  assert.match(page, /copyCounters\(rows, previous, day\)/);
  assert.match(page, /aria-label="Refresh counters"/);
  assert.match(page, /row\.displayLabel/);
});

test('counter day controls share a centered 44px row without repeated privacy information', () => {
  const page = read('src/pages/Counters.jsx');
  assert.match(page, /htmlFor="counter-date"/);
  assert.match(page, /grid items-center gap-2" style=\{\{ gridTemplateColumns:'44px minmax\(0, 1fr\) 44px'/);
  assert.match(page, /id="counter-date"[^\n]*\n\s*style=\{\{ height:44/);
  assert.match(page, /Copy yesterday \(\{missing.length\}\)/);
  assert.doesNotMatch(page, /href="\/privacy\/"/);
});
