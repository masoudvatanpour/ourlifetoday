import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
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
  assert.match(primitives, /:focus-visible/);
  assert.match(primitives, /translateY\(var\(--game-press-depth-sm\)\)/);
  assert.match(primitives, /\.collection-card/);
  assert.match(primitives, /\.exit-game/);
  assert.match(primitives, /min-width:\s*var\(--game-control-h\)/);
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

test('four droppers and game exits stay usable without floating privacy chips', () => {
  const primitives = read('public/games/primitives.css');
  const player = read('public/games/player.css');
  const parking = read('public/games/parking/parking.css');
  assert.match(primitives, /\.droppers button[\s\S]*transition:/);
  assert.match(read('public/games/four/index.html'), /class="droppers"/);
  for (const css of [player, parking, read('public/games/adventure.css'), read('public/games/play.css')]) {
    assert.doesNotMatch(css, /\.game-privacy/);
  }
  assert.doesNotMatch(read('public/games/play.css'), /52px \+ env\(safe-area-inset-bottom/);
  assert.match(player, /\.exit-game \{[^}]*width: 44px;[^}]*height: 44px;/);
  assert.match(player, /\.exit-game \{[\s\S]*background: var\(--game-gold\)/);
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
  assert.match(splendor, /#hint:empty/);
  assert.match(splendor, /\.roomcode:not\(:empty\) \{[\s\S]*position:\s*absolute/);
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
