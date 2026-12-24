import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { sections } from '../src/lib/apps.js';
import { returnRoute } from '../src/lib/returnRoute.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('School Week board and its client helpers are gone', () => {
  for (const path of ['src/pages/SchoolWeek.jsx', 'src/lib/schoolWeek.js', 'tests/schoolWeek.test.js']) {
    assert.equal(existsSync(path), false, path);
  }
  const app = read('src/App.jsx');
  assert.doesNotMatch(app, /SchoolWeek|\/parent\/school/);
  assert.doesNotMatch(read('src/lib/db.js'), /school_items|saveSchoolItem|deleteSchoolItem/);
  assert.doesNotMatch(read('src/lib/storage.js'), /SCHOOL_ITEMS|getSchoolItems|saveSchoolItem/);
  assert.equal(returnRoute('/parent/school'), '/apps/');
});

test('Reminders and School navigation links are removed from directory and Family Goals', () => {
  assert.equal(sections.flatMap(section => section.apps).some(app => app.href === '/parent/reminders' || /Reminders/i.test(app.title)), false);
  const nav = read('src/components/NavBar.jsx');
  assert.doesNotMatch(nav, /\/parent\/school|\/parent\/reminders|'School'|'Reminders'/);
  assert.doesNotMatch(read('src/pages/KidPicker.jsx'), /\/parent\/school|School week/);
  assert.match(read('src/App.jsx'), /path="\/parent\/reminders"/);
  assert.equal(returnRoute('/parent/reminders'), '/parent/reminders');
});
