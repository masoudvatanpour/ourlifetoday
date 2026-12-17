import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const apps = read('public/apps/index.html');
const arcade = read('public/games/index.html');
const routes = new Map(JSON.parse(read('vercel.json')).rewrites.map(r => [r.source, r.destination]));

test('the directory has one Arcade link and no individual game launches', () => {
  const links = [...apps.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links.filter(url => url.includes('/games')), ['/games/']);
  assert.equal(new Set(links.filter(url => url.startsWith('/apps/'))).size, 4);
  for (const host of ['family', 'rental', 'meals']) {
    assert.ok(links.includes('https://' + host + '.ourlifetoday.com'));
  }
  assert.ok(links.includes('/'));
  assert.ok(links.includes('/stories/'));
});

test('each game has one card, a return link and both URL forms', () => {
  const entries = readdirSync(new URL('../public/games/', import.meta.url), {withFileTypes: true});
  const folders = entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const links = [...arcade.matchAll(/<a [^>]*href="\.\/(\w+)\/"/g)].map(m => m[1]);
  assert.deepEqual(links.sort(), folders);
  const files = entries.map(entry => entry.name).filter(name => name.endsWith('.html') && name !== 'index.html');
  const pages = [...arcade.matchAll(/href="\.\/(\w+\.html)"/g)].map(m => m[1]);
  assert.deepEqual(pages.sort(), files.sort());
  for (const page of files) {
    assert.match(read('public/games/' + page), /class="olt-back" href="\.\/">← Back to Arcade<\/a>/);
  }
  // Memory Match is embedded with two modes, sharing one card.
  assert.equal(arcade.match(/class="collection-card\b/g).length, folders.length + files.length + 1);
  assert.match(arcade, /id="play"/);
  assert.match(arcade, /id="timed"/);
  for (const folder of folders) {
    const path = '/games/' + folder;
    assert.match(read('public' + path + '/index.html'), /class="olt-back" href="\.\.\/"[^>]*>← Back to Arcade<\/a>/, path);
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

test('all nine app cards use local artwork and the demos share the Little Wins theme', () => {
  const artwork = read('public/apps/app-art.svg');
  const illustrations = [...apps.matchAll(/app-art\.svg#([\w-]+)/g)].map(match => match[1]);
  assert.equal(new Set(illustrations).size, 9);
  for (const id of illustrations) assert.ok(artwork.includes('id="' + id + '"'), id);
  for (const demo of ['auto', 'clean', 'handyman', 'storekeeper']) {
    const html = read('public/apps/' + demo + '/index.html');
    assert.match(html, /href="\.\.\/little-wins\.css"/);
    assert.match(html, /class="olt-back" href="\/apps\/"/);
  }
});
