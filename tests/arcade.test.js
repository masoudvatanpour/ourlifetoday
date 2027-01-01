import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { returnRoute } from '../src/lib/returnRoute.js';
import { sections } from '../src/lib/apps.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

const apps = sections.flatMap(section => section.apps);
const arcade = read('public/games/index.html');
const routes = new Map(JSON.parse(read('vercel.json')).rewrites.map(r => [r.source, r.destination]));

test('the directory has one Arcade link and no individual game launches', () => {
  const links = apps.map(app => app.href);
  assert.ok(!links.some(url => url.includes('rental.ourlifetoday.com')));
  assert.equal(new Set(links).size, links.length);
  assert.deepEqual(links.filter(url => url.includes('/games')), ['/games/']);
  assert.ok(!links.some(url => url.startsWith('/apps/')));
  assert.ok(links.includes('/goals'));
  assert.ok(!links.includes('/stories/'));
});

test('old directory URLs use the same session-aware entry as the home page', () => {
  for (const path of ['/apps', '/apps/', '/apps/index.html']) {
    assert.equal(routes.get(path), '/index.html');
  }
  for (const demo of ['auto','handyman','clean','storekeeper']) {
    assert.equal(existsSync('public/apps/'+demo),false);
  }
});

test('each game has one card, a full-screen player and an accessible exit', () => {
  const entries = readdirSync(new URL('../public/games/', import.meta.url), {withFileTypes: true});
  const folders = entries.filter(entry => entry.isDirectory() && entry.name !== 'covers').map(entry => entry.name).sort();
  // Hidden for now (cards commented out, folders/direct URLs kept).
  const hiddenFolders = ['animal','bowling','fishing','freekick','mosaic','river','splendor','spy','story'];
  const hiddenFiles = ['detective.html','dragon.html'];
  const visibleArcade = arcade.replace(/<!--[\s\S]*?-->/g, '');
  const links = [...visibleArcade.matchAll(/<a [^>]*href="\.\/(\w+)\/"/g)].map(m => m[1]);
  assert.deepEqual(links.sort(), folders.filter(folder => !hiddenFolders.includes(folder)));
  const files = entries.map(entry => entry.name).filter(name => name.endsWith('.html') && name !== 'index.html');
  const pages = [...visibleArcade.matchAll(/href="\.\/(\w+\.html)"/g)].map(m => m[1]);
  assert.deepEqual(pages.sort(), files.filter(file => !hiddenFiles.includes(file)).sort());
  function checkStyles(html, prefix) {
    for (const sheet of ['tokens.css', 'primitives.css']) {
      assert.ok(html.includes(`href="${prefix}${sheet}"`), sheet);
    }
    assert.doesNotMatch(html, /app-ui\.css/);
  }
  checkStyles(arcade, './');
  function checkPlayer(html, prefix) {
    checkStyles(html, prefix);
    assert.ok(html.includes('href="' + prefix + 'player.css"'));
    assert.ok(html.includes('src="' + prefix + 'player.js"'));
    assert.equal(html.match(/<a class="exit-game"/g)?.length, 1);
    assert.ok(html.includes('class="exit-game" href="' + prefix + '" aria-label="Exit game and return to Arcade"'));
    assert.match(html, /<html data-game="/);
  }
  assert.match(arcade, /<dialog id="player"[^>]*>\s*<button class="exit-game"/);
  assert.match(arcade, /<button class="exit-game" id="menu"/);
  for (const page of files) {
    checkPlayer(read('public/games/' + page), './');
  }
  // Memory Match is embedded with two modes, sharing one card.
  const count = folders.length + files.length + 1 - hiddenFolders.length - hiddenFiles.length;
  assert.equal(visibleArcade.match(/class="collection-card\b/g).length, count);
  assert.doesNotMatch(visibleArcade, /class="intro"|Cloud Hopper/);
  assert.doesNotMatch(visibleArcade.split('<section id="game"')[0], /Untimed|5 min/);
  assert.match(apps.find(app => app.href === '/games/').detail, new RegExp('^' + count + ' games'));

  assert.match(arcade, /id="play"/);
  assert.match(arcade, /id="timed"/);
  for (const folder of folders) {
    const path = '/games/' + folder;
    checkPlayer(read('public' + path + '/index.html'), '../');
    for (const variant of [path, path + '/']) {
      assert.equal(routes.get(variant), path + '/index.html', variant);
    }
  }
});

test('Arcade opens on games, with optional category shortcuts and no redundant card tags', () => {
  assert.match(arcade, /<title>Arcade<\/title>/);
  assert.match(arcade, /<h1 id="title">Arcade<\/h1>/);
  assert.doesNotMatch(arcade, /Pick a game!|without signing in|class="masthead"|class="collection-caption"><span>/i);
  assert.match(arcade, /<details class="category-jump">\s*<summary>Browse categories<\/summary>\s*<nav class="collection-nav"/);
  const backBar = arcade.match(/<div class="olt-back-bar">([\s\S]*?)<\/div>/)?.[1];
  assert.match(backBar, /Little Wins Arcade<\/strong>\s*<a class="olt-back" href="\/apps\/">← Back to All Apps<\/a>/);
  assert.doesNotMatch(backBar, /privacy/i);
  assert.doesNotMatch(arcade, /catalog-footer|\/privacy\//);
  assert.doesNotMatch(read('public/games/player.js'), /game-privacy|\/privacy\//);
});

test('category shortcuts and card illustrations resolve', () => {

  for (const [, id] of arcade.matchAll(/href="#([\w-]+)"/g)) {
    assert.ok(arcade.includes('id="' + id + '"'), id);
  }
  const covers = [...arcade.matchAll(/<img class="collection-art" src="\.\/(covers\/[a-z]+\.webp)" alt=""/g)];
  assert.equal(new Set(covers.map(m => m[1])).size, arcade.match(/class="collection-card\b/g).length);
  for (const [, path] of covers) {
    assert.equal(readFileSync(new URL('../public/games/' + path, import.meta.url)).toString('ascii', 8, 12), 'WEBP', path);
  }
});

test('every movement game has one round, labelled pad per playfield', () => {
  for (const game of ['snake', 'maze', 'ice', 'orbit', 'lander', 'prism', 'heroes', 'dino', 'guinea']) {
    const html = read('public/games/' + game + '/index.html');
    assert.ok(html.includes('href="../dpad.css"'), game);
    const pads = [...html.matchAll(/<div class="dpad"[^>]*>([\s\S]*?)<\/div>/g)];
    assert.equal(pads.length, 1, game);
    for (const [, pad] of pads) {
      const buttons = [...pad.matchAll(/<button [^>]*class="(\w+)"[^>]*aria-label="[^"]+"/g)];
      assert.deepEqual(buttons.map(match => match[1]).sort(), ['down', 'left', 'right', 'up'], game);
    }
  }
});

test('every canvas has a stats row above it, including shared level canvases', () => {
  for (const game of ['snake', 'orbit', 'lander', 'prism', 'heroes', 'dino', 'guinea']) {
    const html = read('public/games/' + game + '/index.html');
    const rowsAndFields = [...html.matchAll(/<div class="(?:hud|readout)"|<canvas\b/g)];
    const expected = ['row', 'field'];
    assert.deepEqual(rowsAndFields.map(m => m[0] === '<canvas' ? 'field' : 'row'), expected, game);
  }
});

test('the directory uses the same arrow for every destination', () => {
  const directory = read('src/pages/AllApps.jsx');
  assert.doesNotMatch(directory, /href\.startsWith/);
  assert.doesNotMatch(read('src/lib/apps.js'), /Use sample data\. Changes stay in this browser\./);
});

test('storybook audio uses local recordings without synthetic narration', () => {
  const shelf = read('public/stories/index.html');
  const narration = read('public/studio-assets/narration.js');
  assert.doesNotMatch(shelf + narration, /speechSynthesis|SpeechSynthesisUtterance/);
  assert.match(narration, /new MediaRecorder/);
  assert.match(narration, /indexedDB\.open/);
  assert.doesNotMatch(shelf, /const BOOKS|CHAR_ART|data:image|<iframe/);
  assert.ok(existsSync('public/packages/classic-stories.bin'));
});

test('public directory lists direct launches and restorable private destinations', () => {
  assert.deepEqual(sections.map(s=>s.title),['Public','My apps']);
  assert.deepEqual(sections[0].apps.map(app=>app.href),['/games/','/2027-goals','/dice']);
  assert.deepEqual(sections[1].apps.map(app=>app.href),['/goals','/rentals','/library','/counters','/parent/reminders']);
  for (const app of apps.filter(app=>app.href!=='/games/'&&app.href!=='/dice')) assert.equal(returnRoute(app.href),app.href);
  assert.ok(apps.every(app=>app.href.startsWith('/')));
});

test('Story Builder excludes the sentence from native form submission if JavaScript fails', () => {
  const html = read('public/games/story/index.html');
  const field = html.match(/<input\b[^>]*\bid="sentence"[^>]*>/i)?.[0];
  assert.ok(field, 'Expected the story sentence input');
  // The script uses the element ID. A name would send this text in a fallback GET.
  assert.doesNotMatch(field, /\sname\s*=/i);
});

test('public arcade uses only generic local mascot artwork and has no public family-story entry', () => {
  assert.doesNotMatch(arcade, /href="[^"]*(?:stories\/|family-books|classic-stories)/);
  const gameFiles = [...arcade.replace(/<!--[\s\S]*?-->/g, '').matchAll(/href="\.\/(\w+\/|\w+\.html)"/g)].map(m=>m[1]);
  for (const path of gameFiles) {
    const html=read('public/games/'+path+(path.endsWith('/')?'index.html':''));
    assert.doesNotMatch(html,/data:image\/|<img[^>]+(?:https?:|blob:)/i,path);
    for(const [,asset] of html.matchAll(/(?:\.\.\/)(mascot-[a-z-]+\.svg)/g)) {
      const image=read('public/games/'+asset);
      assert.match(image,/<svg/);
      assert.doesNotMatch(image,/<image|data:image|<script/i);
    }
  }
  assert.deepEqual(readdirSync(new URL('../public/stories/',import.meta.url)),['index.html']);
});

test('Pinball offers both tables on one card and keeps scores separate even with an unknown table URL', () => {
  assert.equal(arcade.match(/href="\.\/pinball\/"/g).length, 1);
  const html = read('public/games/pinball/index.html');
  assert.deepEqual([...html.matchAll(/href="\?table=(\w+)"/g)].map(m => m[1]), ['solar', 'lunar']);
  const elements = { solarBest: { textContent: '0' }, lunarBest: { textContent: '0' } };
  const saved = { solarBest: 350, lunarBest: 900 };
  let show;
  runInNewContext(read('public/games/pinball/tables.js'), {
    URLSearchParams, location: { search: '?table=unknown' },
    document: { getElementById: id => elements[id] },
    window: { addEventListener(event, fn) { if (event === 'pageshow') show = fn; } },
    localStorage: { getItem(key) { return saved[key]; } },
  });
  assert.equal(elements.solarBest.textContent, '350');
  assert.equal(elements.lunarBest.textContent, '900');
  saved.solarBest = 500;
  show();
  assert.equal(elements.solarBest.textContent, '500');
  assert.equal(elements.lunarBest.textContent, '900');
});

test('both pinball tables keep navigation above play and only flippers in the footer', () => {
  const page = read('public/games/pinball/index.html');
  assert.match(page, /<header>[\s\S]*id="tables"[\s\S]*<\/header>/);
  const footer = page.match(/<footer>([\s\S]*?)<\/footer>/)[1];
  assert.deepEqual([...footer.matchAll(/id="(.*?)"/g)].map(m => m[1]), ['left','right']);
});

test('the shared score pill excludes the rectangular Prism Break canvas', () => {
  assert.match(read('public/games/primitives.css'), /#stage:not\(canvas\)/);
  assert.match(read('public/games/prism/prism.css'), /\.stage\{[^}]*border-radius:0/);
});
