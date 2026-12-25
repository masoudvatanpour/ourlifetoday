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

function reducedMotionBlock(css) {
  const start = css.search(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/);
  assert.ok(start >= 0, 'missing reduced-motion block');
  return css.slice(start);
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
  assert.match(primitives, /min-width:\s*var\(--game-control-h\)/);
});

test('catalog and every game load the shared game UI stylesheets', () => {
  for (const page of gamePages()) {
    const html = read('public/games/' + page);
    const prefix = page.includes('/') ? '../' : './';
    assert.ok(html.includes(`href="${prefix}tokens.css"`), page + ' tokens');
    assert.ok(html.includes(`href="${prefix}primitives.css"`), page + ' primitives');
    assert.doesNotMatch(html, /app-ui\.css/);
    assert.doesNotMatch(html, /loop\.js/);
  }
  assert.doesNotMatch(read('public/games/index.html'), /app-ui\.css/);
  assert.doesNotMatch(read('public/workout/index.html'), /games\/tokens\.css|games\/primitives\.css/);
});

test('unused loop helper is gone because each game already pauses its own frames', () => {
  assert.equal(existsSync(new URL('../public/games/loop.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../public/games/back.css', import.meta.url)), false);
  assert.equal(existsSync(new URL('../public/back-bar.css', import.meta.url)), true);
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

test('decorative canvas motion and adventure preference stay live under reduced motion', () => {
  for (const path of ['public/games/snake/index.html', 'public/games/orbit/index.html', 'public/games/lander/index.html']) {
    const html = read(path);
    assert.match(html, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/, path);
    assert.match(html, /function reducedMotion\(\)/, path);
    assert.match(html, /reducedMotion\(\)/, path);
  }
  const adventure = read('public/games/adventure.js');
  assert.match(adventure, /motionQuery = matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
  assert.match(adventure, /function reducedMotion\(\)/);
  assert.match(adventure, /reduced: reducedMotion\(\)/);
  assert.match(adventure, /mapMode\(reducedMotion\(\)\)/);
  assert.doesNotMatch(adventure, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
  const math = read('public/games/math/index.html');
  const scrolls = [...math.matchAll(/scrollIntoView\(\{\s*behavior:\s*([^}]+)\}\)/g)];
  assert.ok(scrolls.length >= 2);
  for (const [, behavior] of scrolls) {
    assert.match(behavior, /prefers-reduced-motion: reduce/);
    assert.match(behavior, /'auto'/);
  }
});

test('four droppers, privacy chips and parking exit use shared chrome', () => {
  const primitives = read('public/games/primitives.css');
  const player = read('public/games/player.css');
  const parking = read('public/games/parking/parking.css');
  assert.match(primitives, /\.droppers button/);
  assert.match(primitives, /\.droppers button[\s\S]*transition:/);
  assert.match(read('public/games/four/index.html'), /class="droppers"/);
  assert.match(player, /\.game-privacy \{[\s\S]*min-height:\s*44px/);
  assert.match(read('public/games/adventure.css'), /\.game-privacy \{[\s\S]*min-height:\s*44px/);
  assert.match(parking, /\.game-privacy \{[\s\S]*min-height:\s*44px/);
  assert.match(read('public/games/play.css'), /html\[data-game='basketball'\]:not\(\.embedded\) #shoot/);
  assert.match(read('public/games/play.css'), /html:is\(\[data-game='chess'\], \[data-game='checkers'\]\):not\(\.embedded\) #bar/);
  assert.match(read('public/games/play.css'), /52px \+ env\(safe-area-inset-bottom/);
  assert.doesNotMatch(parking, /html\[data-game='parking'\] \.exit-game,\s*html\[data-game='parking'\] \.game-privacy/);
  assert.match(read('public/games/player.css'), /\.exit-game \{[\s\S]*background: var\(--game-gold\)/);
});

test('Splendor dock and online setup controls use shared press physics', () => {
  const primitives = read('public/games/primitives.css');
  const splendor = read('public/games/splendor/splendor.css');
  const player = read('public/games/player.js');
  for (const token of ['#host', '#confirm', '.gems button']) {
    assert.match(primitives, new RegExp(token.replace('.', '\\.')));
  }
  assert.match(primitives, /html\[data-game='splendor'\] #clear/);
  assert.match(primitives, /#host, #join, #confirm, \.gems button, \.dock-actions button/);
  assert.doesNotMatch(primitives, /#confirm, #clear/);
  assert.match(reducedMotionBlock(primitives), /transform: none !important/);
  assert.match(splendor, /min-height:\s*44px/);
  assert.match(splendor, /\.mine \{[\s\S]*white-space:\s*normal/);
  assert.match(player, /dataset\.game === 'splendor'/);
  assert.match(player, /#setup/);
});

test('adventure reduced-motion map mode is labeled', () => {
  for (const path of ['public/games/dino/index.html', 'public/games/guinea/index.html']) {
    assert.match(read(path), /id="motion-note"/);
    assert.match(read(path), /flat 2D map/);
  }
  assert.match(read('public/games/adventure.js'), /motionNote\.hidden = !\(plan && reducedMotion\(\)\)/);
});

test('hero focus rings stay visible and catalog hover lift needs a hover pointer', () => {
  for (const path of ['public/games/heroes/index.html', 'public/games/math/index.html']) {
    const html = read(path);
    assert.doesNotMatch(html, /:focus-visible[^{]*\{[^}]*outline:\s*none/);
    assert.match(html, /\.hero-card:focus-visible/);
  }
  const collection = read('public/games/collection.css');
  const hoverBlock = collection.match(/@media \(hover: hover\) \{[\s\S]*?\}/);
  assert.ok(hoverBlock, 'collection hover lift should sit in a hover media query');
  assert.match(hoverBlock[0], /collection-card:hover/);
  assert.match(reducedMotionBlock(read('public/games/primitives.css')), /transform: none !important/);
});
