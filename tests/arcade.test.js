import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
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
  assert.equal(new Set(links.filter(url => url.startsWith('/apps/'))).size, 4);
  for (const host of ['family', 'meals']) {
    assert.ok(links.includes('https://' + host + '.ourlifetoday.com'));
  }
  assert.ok(links.includes('/goals'));
  assert.equal(apps.find(app => app.title === 'Security Vulnerability TLDR')?.href,
    'https://pulse-security-digest-4k7.masoud-vatanpour.chatgpt.site');
  assert.ok(links.includes('/stories/'));
});

test('old directory URLs use the same session-aware entry as the home page', () => {
  for (const path of ['/apps', '/apps/', '/apps/index.html']) {
    assert.equal(routes.get(path), '/index.html');
  }
  assert.ok(!readdirSync(new URL('../public/apps/', import.meta.url)).includes('index.html'));
});

test('each game has one card, a full-screen player and an accessible exit', () => {
  const entries = readdirSync(new URL('../public/games/', import.meta.url), {withFileTypes: true});
  const folders = entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const links = [...arcade.matchAll(/<a [^>]*href="\.\/(\w+)\/"/g)].map(m => m[1]);
  assert.deepEqual(links.sort(), folders);
  const files = entries.map(entry => entry.name).filter(name => name.endsWith('.html') && name !== 'index.html');
  const pages = [...arcade.matchAll(/href="\.\/(\w+\.html)"/g)].map(m => m[1]);
  assert.deepEqual(pages.sort(), files.sort());
  function checkPlayer(html, prefix) {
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
  assert.equal(arcade.match(/class="collection-card\b/g).length, folders.length + files.length + 1);
  const count = folders.length + files.length + 1;
  assert.ok(arcade.includes(count + ' games to play'));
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

test('category shortcuts and card illustrations resolve', () => {
  const artwork = read('public/games/collection-art.svg');
  for (const [, id] of arcade.matchAll(/href="#([\w-]+)"/g)) {
    assert.ok(arcade.includes('id="' + id + '"'), id);
  }
  for (const [, id] of arcade.matchAll(/collection-art\.svg#([\w-]+)/g)) {
    assert.ok(artwork.includes('id="' + id + '"'), id);
  }
});

test('every movement game has one round, labelled pad per playfield', () => {
  for (const game of ['snake', 'maze', 'ice', 'orbit', 'lander', 'prism', 'heroes', 'dino']) {
    const html = read('public/games/' + game + '/index.html');
    assert.ok(html.includes('href="../dpad.css"'), game);
    const pads = [...html.matchAll(/<div class="dpad"[^>]*>([\s\S]*?)<\/div>/g)];
    assert.equal(pads.length, game === 'dino' ? 8 : 1, game);
    for (const [, pad] of pads) {
      const buttons = [...pad.matchAll(/<button [^>]*class="(\w+)"[^>]*aria-label="[^"]+"/g)];
      assert.deepEqual(buttons.map(match => match[1]).sort(), ['down', 'left', 'right', 'up'], game);
    }
  }
});

test('every canvas has a stats row above it, including each Dino level', () => {
  for (const game of ['snake', 'orbit', 'lander', 'prism', 'heroes', 'dino']) {
    const html = read('public/games/' + game + '/index.html');
    const rowsAndFields = [...html.matchAll(/<div class="(?:hud|readout)"|<canvas\b/g)];
    const expected = Array.from({length: game === 'dino' ? 8 : 1}, () => ['row', 'field']).flat();
    assert.deepEqual(rowsAndFields.map(m => m[0] === '<canvas' ? 'field' : 'row'), expected, game);
  }
});

test('four direct shortcuts precede the family and business groups', () => {
  assert.deepEqual(sections.map(section => section.title),
    ['Games', 'Storybooks', 'Health', 'Work', 'Family apps', 'Business demos']);
  assert.ok(sections.slice(0, 4).every(section => section.apps.length === 1));
});

test('the directory groups apps by purpose', () => {
  const category = path => sections.find(section => section.apps.some(app => app.href === path))?.title;
  assert.equal(category('/goals'), 'Family apps');
  assert.equal(category('/games/'), 'Games');
  assert.equal(category('/stories/'), 'Storybooks');
  assert.equal(category(apps.find(app => app.title === 'Security Vulnerability TLDR').href), 'Work');
  assert.equal(category('/apps/auto/'), 'Business demos');
});

test('the directory uses the same arrow for every destination', () => {
  const directory = read('src/pages/AllApps.jsx');
  assert.doesNotMatch(directory, /href\.startsWith/);
  assert.doesNotMatch(read('src/lib/apps.js'), /Use sample data\. Changes stay in this browser\./);
});

test('storybook audio uses local recordings without synthetic narration', () => {
  const shelf = read('public/stories/index.html');
  const narration = read('public/stories/narration.js');
  assert.doesNotMatch(shelf + narration, /speechSynthesis|SpeechSynthesisUtterance/);
  assert.match(narration, /new MediaRecorder/);
  assert.match(narration, /indexedDB\.open/);
  for (const name of ['moon','bread','train']) {
    assert.ok(shelf.includes("cover: './" + name + ".svg'"));
    assert.match(read('public/stories/' + name + '.svg'), /<svg/);
  }
});

test('public directory lists direct launches and restorable private destinations', () => {
  const visible = apps.filter(app => !app.signedInOnly);
  const local = visible.filter(app => app.href.startsWith('/'));
  const gated = local.filter(app => app.requiresSignIn);
  assert.deepEqual(gated.map(app => app.href), ['/goals', '/rentals', '/parent/reminders']);
  for (const app of gated) assert.equal(returnRoute(app.href), app.href);
  assert.equal(gated.find(app => app.href === '/rentals').ownerOnly, true);
  assert.deepEqual(local.filter(app => !app.requiresSignIn).map(app => app.href), [
    '/games/', '/stories/', '/workout/', '/apps/storekeeper/', '/apps/auto/', '/apps/clean/', '/apps/handyman/',
  ]);
});
