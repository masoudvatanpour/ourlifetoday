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
  assert.match(main, /\.\/index\.css[\s\S]*styles\/tokens\.css[\s\S]*styles\/primitives\.css/);
  for (const token of ['--ink', '--green', '--lime', '--control-h', '--press-depth', '--focus', '--font-body']) {
    assert.match(tokens, new RegExp(token));
  }
  assert.match(tokens, /--control-h: 44px/);
  assert.match(primitives, /:focus-visible/);
  assert.match(primitives, /translateY\(var\(--press-depth\)\)/);
  assert.match(primitives, /\.primary/);
  assert.match(primitives, /\.olt-quiet/);
  assert.match(primitives, /\.panel/);
});

test('static app pages opt into shared styles and reduced motion', () => {
  for (const page of ['workout', 'privacy', 'stories']) {
    const html = read(`public/${page}/index.html`);
    assert.match(html, /href="\/app-ui\.css"/, page);
    assert.match(bodyClass(html), /\bapp-static\b/, page);
  }
  assert.doesNotMatch(read('public/games/arcade.css'), /--press-depth/);
  const appUi = read('public/app-ui.css');
  assert.match(appUi, /--control-h: 44px/);
  assert.match(appUi, /\.app-static \{/);
  assert.match(reducedMotionBlock(appUi), /animation-delay:\s*0s\s*!important/);
});

test('apps load the shared back bar without a games stylesheet', () => {
  const workout = read('public/workout/index.html');
  const arcade = read('public/games/index.html');
  const bar = read('public/back-bar.css');
  assert.ok(workout.includes('<strong class="olt-app-title"><svg aria-hidden="true"'));
  assert.ok(workout.includes("</svg>Today's Workout</strong>"));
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
  const css = read('public/back-bar.css');
  assert.match(css, /\.olt-back-bar > \.olt-back \{[^}]*min-height:\s*44px/);
  for (const path of ['privacy', 'weekly-family-planner', 'workout', 'stories', 'games']) {
    const html = read('public/' + path + '/index.html');
    assert.ok(html.includes('href="/back-bar.css"'), path);
    assert.ok(html.includes('Back to All Apps</a><button type="button" class="olt-menu-toggle"'), path);
    assert.ok(html.includes('id="olt-app-menu" popover="auto"'), path);
    if (path !== 'privacy') assert.ok(html.includes('src="/src/app-menu.js"'), path);
    assert.match(html, /class="olt-app-title">(?:<svg aria-hidden="true"[^]*?<\/svg>)?[^<]+<\/strong>\s*<a class="olt-back" href="\/apps\/">← Back to All Apps<\/a>/, path);
  }
  assert.match(privacy, /Privacy &amp; help/);
  assert.match(privacy, /nav\[aria-label="On this page"\] a\{[^}]*min-height:\s*44px/);
});

test('shared app header keeps All apps and sign-out on utility pages', () => {
  const header = read('src/components/AppHeader.jsx');
  assert.match(header, /<Link className="olt-quiet apps-return" to="\/apps\/"[^>]*>\s*<ArrowLeft aria-hidden \/>Back to All Apps/);
  assert.ok(header.indexOf('<Brand ') < header.indexOf('apps-return'));
  assert.ok(header.indexOf('apps-return') < header.indexOf('<AppMenu '));
  assert.doesNotMatch(header, /SignOut|CalendarDays|\.email|app-tools/);
  const menu = read('src/components/DirectoryHeader.jsx').split('<nav id={menuId}')[1];
  for (const item of ['<SignOut />', 'user.email', '<NotificationBell', '/apps/#daybook', 'Sign in']) {
    assert.ok(menu.includes(item), item);
  }
  assert.ok(read('src/components/BackButton.jsx').includes('<AppHeader title="Family Goals"'));
  assert.doesNotMatch(read('src/pages/Rentals.jsx'), /supabaseUser\.email|<SignOut/);
  for (const page of ['Piano.jsx', 'Widgets.jsx', 'Connections.jsx', 'LibraryTracker.jsx', 'Counters.jsx', 'YearlyGoals.jsx', 'Benefits.jsx', 'Shopping.jsx', 'Reminders.jsx', 'Finglish.jsx', 'FamilyBooks.jsx', 'Rentals.jsx', 'Studio.jsx', 'Login.jsx', 'Mira.jsx', 'FamilyPlanner.jsx', 'DiceRoller.jsx', 'MessageBus.jsx', 'ExternalAccounts.jsx', 'UsageReports.jsx']) {
    assert.match(read('src/pages/' + page), /AppHeader/);
  }
});

test('Daybook remains on All Apps and its menu only', () => {
  const directory = read('src/pages/AllApps.jsx');
  assert.ok(directory.includes('Daybook · Plan & capture'));
  assert.ok(directory.includes('canUseDaybook={canUseDaybook} onDaybook='));
  const menu = read('src/components/DirectoryHeader.jsx');
  assert.ok(menu.includes('user && canUseDaybook && onDaybook &&'));
  assert.doesNotMatch(menu, /isStudioOwner/);
  for (const file of ['src/components/AppHeader.jsx', 'src/app-menu.js']) {
    assert.doesNotMatch(read(file), /daybook|isStudioOwner/i);
  }
});

test('Benefits Hub keeps all task controls together below the details', () => {
  const row = read('src/pages/Benefits.jsx').split('<ul className="benefit-tasks">')[1].split('</ul>')[0];
  const [content, actions] = row.split('className="benefit-task-actions"');
  assert.match(content, /benefit-task-meta[\s\S]*benefit-task-detail/);
  assert.doesNotMatch(content, /<button/);
  for (const action of ['toggleTask(t)', 'setEditingTask(t)', 'removeTask(t)']) assert.ok(actions.includes(action));
  assert.match(read('src/pages/Benefits.css'), /\.benefit-tasks li\{[^}]*flex-direction:column/);
});
