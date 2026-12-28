import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';

const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'));
const pages = new Set(rewrites.map(route => route.destination));

for (const path of ['/index.html', '/games/index.html', '/stories/index.html']) {
  assert.ok(pages.has(path), `Missing Vercel rewrite to ${path}`);
}

function checkFile(path) {
  const file = statSync('dist' + path);
  assert.ok(file.isFile() && file.size > 0, `Invalid build output: ${path}`);
}

assert.equal(existsSync('dist/workout/data.json'),false);
for (const path of ['auto','clean','handyman','storekeeper']) assert.equal(existsSync('dist/apps/'+path),false);
checkFile('/src/workout-agent.js');
for (const asset of ['game.js', 'drive.js', 'map.js', 'view.js', 'parking.css', 'marina.jpg', 'three-license.txt']) {
  checkFile('/games/parking/' + asset);
}
for (const asset of ['game.js', 'physics.js', 'view.js', 'style.css', 'cover.jpg', 'cannon-es-license.txt']) {
  checkFile('/games/claw/' + asset);
}
for (const game of ['chess', 'checkers', 'sailing', 'basketball']) {
  checkFile('/games/' + game + '/cover.jpg');
}
for (const asset of ['play.js', 'splendor.css', 'three-license.txt']) {
  checkFile('/games/splendor/' + asset);
}
for (const asset of ['board.js', 'rules.js', 'play.js', 'play.css', 'table.js', 'invite.js',
  'chess/engine.js', 'chess/license.txt', 'basketball/game.js', 'basketball/physics.js',
  'basketball/view.js', 'sailing/game.js', 'sailing/course.js', 'sailing/view.js']) {
  checkFile('/games/' + asset);
}
for (const page of pages) checkFile(page);

const html = readFileSync('dist/index.html', 'utf8');
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
assert.ok(assets.some(asset => asset.endsWith('.js')), 'No bundled JavaScript in index.html');
for (const asset of assets) checkFile(asset);
checkFile('/back-bar.css');
for (const asset of ['adventure.js', 'adventure.css', 'quest.js', 'world.js', 'dino/scene.jpg', 'guinea/scene.jpg',
  'tokens.css', 'primitives.css', 'player.css', 'player.js']) {
  checkFile('/games/' + asset);
}
console.log(`Verified ${pages.size} rewrite targets and ${assets.length} app assets.`);
