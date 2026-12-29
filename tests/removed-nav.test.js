import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { returnRoute } from '../src/lib/returnRoute.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Family Goals keeps Reminders navigation and drops School Week links', () => {
  assert.equal(returnRoute('/parent/school'), '/apps/');
  assert.equal(returnRoute('/parent/school/'), '/apps/');
  const app = read('src/App.jsx');
  const nav = read('src/components/NavBar.jsx');
  const board = read('src/pages/KidPicker.jsx');
  assert.match(app, /path="\/parent\/reminders"/);
  assert.doesNotMatch(app, /path="\/parent\/school"/);
  assert.match(nav, /\/parent\/reminders/);
  assert.doesNotMatch(nav, /\/parent\/school/);
  assert.doesNotMatch(board, /\/parent\/school/);
});
