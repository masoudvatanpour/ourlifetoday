import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const apps = read('public/apps/index.html');
const arcade = read('public/games/index.html');
const routes = new Map(JSON.parse(read('vercel.json')).rewrites.map(r => [r.source, r.destination]));

test('the directory has one Arcade link and no individual game launches', () => {
  const links = [...apps.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links.filter(url => url.includes('/games')), ['/games/']);
  assert.equal(new Set(links.filter(url => url.startsWith('/apps/'))).size, 4);
  for (const host of ['family', 'rental', 'meals']) {
    assert.ok(links.includes('https://' + host + '.ourlifetoday.com'));
  }
  assert.ok(links.includes('/'));
});

test('each game has one card, a return link and both URL forms', () => {
  const folders = readdirSync(new URL('../public/games/', import.meta.url), {withFileTypes: true})
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const links = [...arcade.matchAll(/<a [^>]*href="\.\/(\w+)\/"/g)].map(m => m[1]);
  assert.deepEqual(links.sort(), folders);
  // Memory Match is embedded with two modes, sharing one card.
  assert.equal(arcade.match(/class="collection-card\b/g).length, folders.length + 1);
  assert.match(arcade, /id="play"/);
  assert.match(arcade, /id="timed"/);
  for (const folder of folders) {
    const path = '/games/' + folder;
    assert.match(read('public' + path + '/index.html'), /href="\.\.\/"[^>]*>← All games<\/a>/, path);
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
