import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { sections } from '../src/lib/apps.js';
import { returnRoute } from '../src/lib/returnRoute.js';

const fromRoot = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(fromRoot(path), 'utf8');

test('School Week board files and client helpers are gone', () => {
  for (const path of ['src/pages/SchoolWeek.jsx', 'src/lib/schoolWeek.js', 'tests/schoolWeek.test.js']) {
    assert.equal(existsSync(fromRoot(path)), false, path);
  }
});

test('retired School Week path is not a restorable sign-in return', () => {
  assert.equal(returnRoute('/parent/school'), '/apps/');
  assert.equal(returnRoute('/parent/school/'), '/apps/');
});

test('Reminders remains a directory destination and restorable route', () => {
  const reminders = sections.flatMap(section => section.apps)
    .find(app => app.href === '/parent/reminders');
  assert.ok(reminders, 'All Apps should keep the Reminders card');
  assert.equal(reminders.icon, 'Bell');
  assert.equal(returnRoute('/parent/reminders'), '/parent/reminders');
});

test('Family Goals keeps Reminders navigation and drops School Week links', () => {
  const app = read('src/App.jsx');
  const nav = read('src/components/NavBar.jsx');
  const board = read('src/pages/KidPicker.jsx');
  assert.match(app, /path="\/parent\/reminders"/);
  assert.doesNotMatch(app, /path="\/parent\/school"/);
  assert.match(nav, /\/parent\/reminders/);
  assert.doesNotMatch(nav, /\/parent\/school/);
  assert.doesNotMatch(board, /\/parent\/school/);
});
