import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function bodyClass(html) {
  return html.match(/<body\b([^>]*)>/i)?.[1] || '';
}

function reducedMotionBlock(css) {
  const start = css.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(start >= 0, 'missing reduced-motion block');
  return css.slice(start);
}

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

test('static app pages opt into app-static so shared rules and reduced motion apply', () => {
  for (const path of ['public/workout/index.html', 'public/privacy/index.html', 'public/stories/index.html']) {
    assert.match(bodyClass(read(path)), /\bapp-static\b/, path);
  }
  const appUi = read('public/app-ui.css');
  assert.match(appUi, /\.app-static \{/);
  assert.match(reducedMotionBlock(appUi), /animation-delay:\s*0s\s*!important/);
});

test('apps load the shared back bar without a games stylesheet', () => {
  const workout = read('public/workout/index.html');
  const arcade = read('public/games/index.html');
  const bar = read('public/back-bar.css');
  assert.match(workout, /href="\/back-bar\.css"/);
  assert.doesNotMatch(workout, /\/games\/[^"']+\.css/);
  assert.match(arcade, /href="\/back-bar\.css"/);
  assert.match(bar, /\.olt-back-bar/);
  assert.match(bar, /\.olt-back-bar > \.olt-back/);
});

test('reduced-motion resets cover leftover press transforms and confetti delay', () => {
  const primitives = reducedMotionBlock(read('src/styles/primitives.css'));
  assert.match(primitives, /animation-delay:\s*0s\s*!important/);
  for (const selector of ['.ask-box button', '.property-grid a', '.dice-choice', '.active\\:scale-90']) {
    assert.match(primitives, new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  const celebration = read('src/components/CelebrationModal.jsx');
  assert.match(celebration, /prefers-reduced-motion: reduce/);
  assert.match(celebration, /setPieces\(\[\]\)/);
});

test('parent and rental controls keep 44px mobile targets', () => {
  const goals = read('src/pages/ParentGoals.jsx');
  const kids = read('src/pages/ParentKids.jsx');
  const rentals = read('src/pages/Rentals.css');
  for (const source of [goals, kids]) {
    const iconButtons = [...source.matchAll(/<button[\s\S]*?<\/button>/g)]
      .map(([tag]) => tag)
      .filter(tag => /aria-label=.*(?:Edit|Delete)/.test(tag));
    assert.ok(iconButtons.length >= 2, 'expected edit and delete buttons');
    for (const tag of iconButtons) {
      assert.match(tag, /min-h-11/);
      assert.match(tag, /min-w-11/);
    }
  }
  assert.match(goals, /Pause goal[\s\S]{0,180}min-h-11/);
  assert.match(rentals, /\.rental-check \{[^}]*min-width:\s*44px/);
  assert.match(rentals, /\.rental-check \{[^}]*min-height:\s*44px/);
});

test('login privacy link and privacy header keep 44px shell targets', () => {
  const loginCss = read('src/index.css');
  const privacy = read('public/privacy/index.html');
  assert.match(loginCss, /\.sign-in-note a \{[^}]*min-height:\s*var\(--control-h/);
  assert.match(privacy, /class="app-shell-bar"/);
  assert.match(privacy, /class="app-brand"/);
  assert.match(privacy, /class="app-back"/);
  assert.match(privacy, /Our Life Today/);
  assert.match(privacy, /nav\[aria-label="On this page"\] a\{[^}]*min-height:\s*44px/);
});

test('shared app header keeps All apps and sign-out on utility pages', () => {
  const header = read('src/components/AppHeader.jsx');
  assert.match(header, /All apps/);
  assert.match(header, /<SignOut \/>/);
  for (const page of ['Piano.jsx', 'Widgets.jsx', 'Connections.jsx', 'LibraryTracker.jsx', 'Counters.jsx', 'Benefits.jsx', 'Shopping.jsx', 'Reminders.jsx', 'Finglish.jsx']) {
    assert.match(read('src/pages/' + page), /AppHeader/);
  }
});
