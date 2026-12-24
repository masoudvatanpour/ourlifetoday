import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const gamesRoot = new URL('../public/games/', import.meta.url);

function gamePages() {
  const pages = ['index.html', 'detective.html', 'dragon.html'];
  for (const entry of readdirSync(gamesRoot, { withFileTypes: true })) {
    if (entry.isDirectory()) pages.push(entry.name + '/index.html');
  }
  return pages;
}

test('game styling tokens and primitives are the shared source of truth', () => {
  const tokens = read('public/games/tokens.css');
  const primitives = read('public/games/primitives.css');
  const player = read('public/games/player.css');
  for (const token of [
    '--game-ink', '--game-gold', '--game-plum', '--game-control-h',
    '--game-press-depth', '--game-focus', '--game-font', '--game-ease-spring',
  ]) {
    assert.match(tokens, new RegExp(token));
  }
  assert.match(tokens, /--game-control-h: 44px/);
  assert.match(player, /@import url\("\.\/tokens\.css"\)/);
  assert.match(primitives, /prefers-reduced-motion: reduce/);
  assert.match(primitives, /:focus-visible/);
  assert.match(primitives, /translateY\(var\(--game-press-depth-sm\)\)/);
  assert.match(primitives, /\.collection-card/);
  assert.match(primitives, /\.exit-game/);
  assert.match(read('public/games/loop.js'), /oltHoldLoop/);
  assert.match(read('public/games/loop.js'), /document\.hidden/);
});

test('catalog and every game load the shared game UI stylesheets', () => {
  for (const page of gamePages()) {
    const html = read('public/games/' + page);
    const prefix = page.includes('/') ? '../' : './';
    assert.ok(html.includes(`href="${prefix}tokens.css"`), page + ' tokens');
    assert.ok(html.includes(`href="${prefix}primitives.css"`), page + ' primitives');
    assert.doesNotMatch(html, /app-ui\.css/);
    if (page !== 'index.html') {
      assert.ok(html.includes(`src="${prefix}loop.js"`), page + ' loop');
    }
  }
  assert.doesNotMatch(read('public/games/index.html'), /app-ui\.css/);
  assert.doesNotMatch(read('public/workout/index.html'), /games\/tokens\.css|games\/primitives\.css/);
});

test('unused generic mascot files are gone and referenced mascots remain', () => {
  for (const gone of ['mascot-biscuit.svg', 'mascot-cafe.svg', 'mascot-pebble.svg']) {
    assert.equal(existsSync(new URL('../public/games/' + gone, import.meta.url)), false, gone);
  }
  for (const kept of ['mascot-crew.svg', 'mascot-orbit.svg', 'mascot-spark.svg', 'mascot-bolt.svg', 'mascot-sprout.svg']) {
    assert.equal(existsSync(new URL('../public/games/' + kept, import.meta.url)), true, kept);
  }
});

test('animation loops stop while the page is hidden or a game is paused', () => {
  const sources = [
    'public/games/snake/index.html',
    'public/games/orbit/index.html',
    'public/games/lander/index.html',
    'public/games/cloud/index.html',
    'public/games/fishing/index.html',
    'public/games/bowling/index.html',
    'public/games/freekick/index.html',
    'public/games/firefly/index.html',
    'public/games/heroes/index.html',
    'public/games/prism/prism.js',
    'public/games/adventure.js',
    'public/games/parking/game.js',
    'public/games/play.js',
  ];
  for (const path of sources) {
    const source = read(path);
    assert.match(source, /document\.hidden/, path);
  }
  assert.match(read('public/games/snake/index.html'), /phase==='pause'/);
  assert.match(read('public/games/play.js'), /sheet\.open/);
  assert.match(read('public/games/parking/game.js'), /menu\.open/);
  assert.match(read('public/games/adventure.js'), /menu\.open \|\| document\.hidden/);
});
