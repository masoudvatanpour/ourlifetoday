import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupReminders, orderReminders, dueLabel, reminderDropIndex } from '../src/lib/reminders.js';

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

test('completed subtasks follow active siblings even with a lower saved position', () => {
  const { children } = orderReminders([
    {slug:'p'}, {slug:'done',parent_slug:'p',status:'completed',sort_order:1},
    {slug:'b',parent_slug:'p',sort_order:3}, {slug:'a',parent_slug:'p',sort_order:2},
  ]);
  assert.deepEqual(children.get('p').map(row => row.slug), ['a','b','done']);
});

test('first and last slots stay reachable for tall groups and long lists', () => {
  for (const heights of [[420, 60, 90], [60, 90, 420], Array(60).fill(105)]) {
    let top = 80;
    const rects = heights.map(height => ({ top, height, bottom: (top += height) }));
    rects.forEach((rect, i) => {
      assert.equal(reminderDropIndex(rects, i, 0), i);
      assert.equal(reminderDropIndex(rects, i, rects[0].top - rect.top), 0);
      assert.equal(reminderDropIndex(rects, i, top - rect.bottom), heights.length - 1);
    });
  }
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

test('separate active and completed lists keep subtasks with their parent', () => {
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

test('compact add form ends the active panel before the completed list', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /studio_access|Manage AI connections|\/admin\/connections/);
  assert.doesNotMatch(page, /Upcoming|Recently completed|Waiting on you|Refresh status|Last checked/);
  assert.match(page, /aria-label="Refresh reminders"/);
  assert.match(page, /whiteSpace: 'nowrap'/);
  assert.ok(page.indexOf('data-reminder-list') < page.indexOf('reminder-add-form'));
  assert.match(page, /data-reminder-list[\s\S]*?reminder-add-form[\s\S]*?<\/section>[\s\S]*?Completed reminders/);
  assert.match(page, /section === 'active' && !done && siblings.length > 1/);
  assert.match(page, /movable && <span[\s\S]*?reminder-grip/);
  assert.match(page, /role="alert"/);
});

test('shared top bar is sticky and solid so content does not fade under it', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(css, /\.entry-bar \{[^}]*position: sticky;[^}]*background: white;/s);
});

test('phone rows: drag handle beside the first title line, actions underneath', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  const heading = page.slice(page.indexOf('className="reminder-heading"'), page.indexOf('className="reminder-controls"'));
  assert.match(heading, /reminder-grip[\s\S]*?reminder-desc/);
  assert.match(heading, /minWidth: 44, minHeight: 44/);
  assert.doesNotMatch(heading, /<button/);
  assert.match(page, /reminder-controls[\s\S]*?reminder-toggle[\s\S]*?reminder-delete[\s\S]*?reminder-add-subtask/);
  assert.match(css, /@media\(max-width:640px\) \{[^}]*\.reminder-row \{ flex-direction:column/s);
  assert.match(css, /\.reminder-heading \{ display:flex; align-items:flex-start;/);
  assert.match(css, /\.reminder-desc \{ min-width:0; flex:1;/);
  assert.match(css, /\.reminder-desc \{ overflow-wrap:anywhere;/);
  assert.match(css, /\.reminder-controls \.reminder-add-subtask \{ margin-left:auto; \}/);
});

test('drag lifts, scopes by section+parent, cancels cleanly, persists changed rows only', () => {
  const page = readFileSync(new URL('../src/pages/Reminders.jsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(page, /data-drag-scope=\{section \+ ':' \+ \(item\.parent_slug \|\| 'top'\)\}/);
  assert.doesNotMatch(page, /data-sibling-of/);
  assert.match(page, /scale\(1\.02\)/); // lifted row follows pointer
  assert.match(css, /\.reminder-branch\.reminder-dragging \{[^}]*box-shadow/s);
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
