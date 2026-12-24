import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('app styling tokens and primitives are the shared source of truth', () => {
  const tokens = read('src/styles/tokens.css');
  const primitives = read('src/styles/primitives.css');
  const main = read('src/main.jsx');
  assert.ok(main.indexOf("./index.css") < main.indexOf("styles/tokens.css"));
  assert.ok(main.indexOf("styles/tokens.css") < main.indexOf("styles/primitives.css"));
  for (const token of ['--ink', '--green', '--lime', '--control-h', '--press-depth', '--focus', '--font-body']) {
    assert.match(tokens, new RegExp(token));
  }
  assert.match(tokens, /--control-h: 44px/);
  assert.match(primitives, /prefers-reduced-motion: reduce/);
  assert.match(primitives, /:focus-visible/);
  assert.match(primitives, /translateY\(var\(--press-depth\)\)/);
  assert.match(primitives, /\.primary/);
  assert.match(primitives, /\.olt-quiet/);
  assert.match(primitives, /\.panel/);
});

test('static app pages load the shared app stylesheet and games do not', () => {
  const workout = read('public/workout/index.html');
  const privacy = read('public/privacy/index.html');
  const stories = read('public/stories/index.html');
  const games = read('public/games/index.html');
  const arcade = read('public/games/arcade.css');
  assert.match(workout, /href="\/app-ui\.css"/);
  assert.match(privacy, /href="\/app-ui\.css"/);
  assert.match(stories, /href="\/app-ui\.css"/);
  assert.doesNotMatch(games, /app-ui\.css/);
  assert.doesNotMatch(arcade, /--press-depth/);
  assert.match(read('public/app-ui.css'), /--control-h: 44px/);
});

test('shared app header keeps All apps and sign-out on utility pages', () => {
  const header = read('src/components/AppHeader.jsx');
  assert.match(header, /All apps/);
  assert.match(header, /<SignOut \/>/);
  for (const page of ['Piano.jsx', 'Widgets.jsx', 'Connections.jsx', 'LibraryTracker.jsx', 'Counters.jsx', 'Benefits.jsx', 'Shopping.jsx', 'Reminders.jsx', 'Finglish.jsx']) {
    assert.match(read('src/pages/' + page), /AppHeader/);
  }
});
