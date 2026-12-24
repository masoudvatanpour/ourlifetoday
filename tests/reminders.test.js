import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupReminders, dueLabel } from '../src/lib/reminders.js';

test('groups waiting, upcoming, completed', () => {
  const g = groupReminders([
    { slug: 'a', title: 'A', status: 'active', attention: 'waiting', sort_order: 2 },
    { slug: 'b', title: 'B', status: 'active', attention: 'upcoming', sort_order: 1 },
    { slug: 'c', title: 'C', status: 'completed', attention: 'done', updated_at: '2026-12-17' },
    { slug: 'd', title: 'D', status: 'active', attention: 'waiting', sort_order: 1 },
  ]);
  assert.deepEqual(g.waiting.map((i) => i.slug), ['d', 'a']);
  assert.deepEqual(g.upcoming.map((i) => i.slug), ['b']);
  assert.deepEqual(g.completed.map((i) => i.slug), ['c']);
  assert.deepEqual(groupReminders([]), { waiting: [], upcoming: [], completed: [] });
});

test('due labels', () => {
  const today = new Date('2026-12-18T09:00:00');
  assert.equal(dueLabel(null, today), null);
  assert.match(dueLabel('2026-12-18', today), /today/);
  assert.match(dueLabel('2026-12-19', today), /tomorrow/);
  assert.match(dueLabel('2026-12-17', today), /overdue/);
});


test('connection management remains in My Studio, not the Reminders screen', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const page = read('src/pages/Reminders.jsx');
  assert.doesNotMatch(page, /studio_access|Manage AI connections|\/admin\/connections/);
  assert.match(page, /AppHeader/);
  assert.match(read('src/components/AppHeader.jsx'), /href=\{backHref\}/);
  assert.match(read('src/components/AppHeader.jsx'), /backHref = '\/apps\/'/);
  assert.match(page, /from\('personal_reminders'\)/);
  assert.match(read('src/pages/AllApps.jsx'), /href:'\/admin\/connections'/);
  assert.doesNotMatch(read('src/pages/AllApps.jsx'), /Admin \/ Advanced/);
  assert.match(read('src/App.jsx'), /path="\/admin\/connections"/);
});

test('reminders show the list before optional sync details and leave connection management in My Studio', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /studio_access|Manage AI connections|\/admin\/connections/);
  assert.ok(page.indexOf("section('Recently completed'") < page.indexOf('Refresh status'));
  assert.match(page, /role="alert"/);
  assert.match(page, /Last checked:/);
});
