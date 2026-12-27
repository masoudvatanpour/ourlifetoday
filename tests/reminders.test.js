import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupReminders, orderReminders, dueLabel } from '../src/lib/reminders.js';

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
  assert.match(read('src/pages/AllApps.jsx'), /\/admin\/connections/);
  assert.doesNotMatch(read('src/pages/AllApps.jsx'), /Admin \/ Advanced/);
  assert.match(read('src/App.jsx'), /path="\/admin\/connections"/);
});

test('single list: active first, completed grayed at bottom, subtasks under parent', () => {
  const { active, completed, children } = orderReminders([
    { slug: 'done', title: 'Done', status: 'completed', updated_at: '2026-12-26' },
    { slug: 'b', title: 'B', status: 'active', sort_order: 2000 },
    { slug: 'a', title: 'A', status: 'active', sort_order: 1000 },
    { slug: 'sub', title: 'Sub', status: 'active', parent_slug: 'a', sort_order: 1000 },
  ]);
  assert.deepEqual(active.map(i => i.slug), ['a', 'b']);
  assert.deepEqual(completed.map(i => i.slug), ['done']);
  assert.deepEqual(children.get('a').map(i => i.slug), ['sub']);
});

test('reminders page: no section titles or refresh status, add form below list', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /studio_access|Manage AI connections|\/admin\/connections/);
  assert.doesNotMatch(page, /Upcoming|Recently completed|Waiting on you|Refresh status|Last checked/);
  assert.match(page, /aria-label="Refresh reminders"/);
  assert.match(page, /whiteSpace: 'nowrap'/);
  assert.ok(page.indexOf('data-reminder-list') < page.indexOf('reminder-add-form'));
  assert.match(page, /role="alert"/);
});

test('shared top bar is sticky and solid so content does not fade under it', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(css, /\.entry-bar \{[^}]*position: sticky;[^}]*background: white;/s);
});

test('phone rows: description full width on top, controls underneath', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  // Description renders before the controls row; grip/check/subtask inside it.
  assert.ok(page.indexOf('reminder-desc') < page.indexOf('reminder-controls'));
  assert.match(page, /reminder-grip/);
  assert.match(page, /reminder-add-subtask/);
  assert.match(css, /@media\(max-width:640px\) \{[^}]*\.reminder-row \{ flex-direction:column/s);
  assert.match(css, /\.reminder-desc \{ order:0; flex:none; width:100%; \}/);
  assert.match(css, /\.reminder-controls \.reminder-add-subtask \{ margin-left:auto; \}/);
});

test('drag lifts, scopes by section+parent, cancels cleanly, persists changed rows only', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(page, /data-drag-scope=\{section \+ ':' \+ \(item\.parent_slug \|\| 'top'\)\}/);
  assert.doesNotMatch(page, /data-sibling-of/);
  assert.match(page, /scale\(1\.02\)/); // lifted row follows pointer
  assert.match(css, /\.reminder-row\.reminder-dragging \{[^}]*box-shadow/s);
  assert.match(page, /pointercancel/);
  assert.match(page, /changed = order/); // only changed rows written
  assert.match(page, /Couldn.t save the new order/); // persistence errors surface + revert
  assert.match(page, /setItems\(prevItems\)/);
  assert.match(page, /ArrowUp/); // keyboard reorder alternative
});

test('pre-migration fallback only on missing-column errors', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  assert.match(page, /error\.code === '42703' \|\| error\.code === 'PGRST204'/);
  assert.equal((page.match(/isMissingColumn\(error\)/g) || []).length, 2);
  assert.doesNotMatch(page, /if \(error && extended\.current\)/);
});
