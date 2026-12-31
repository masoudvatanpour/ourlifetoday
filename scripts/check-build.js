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
checkFile('/src/app-menu.js');
for (const asset of ['game.js', 'drive.js', 'map.js', 'view.js', 'parking.css', 'marina.jpg', 'three-license.txt']) {
  checkFile('/games/parking/' + asset);
}
for (const asset of ['game.js', 'physics.js', 'view.js', 'style.css', 'cover.jpg', 'cannon-es-license.txt']) {
  checkFile('/games/claw/' + asset);
}
for (const asset of ['tables.js', 'tables.css', 'solar.webp', 'lunar.webp', 'view.js', 'relay.css', 'physics.mjs']) {
  checkFile('/games/pinball/' + asset);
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
for (const page of pages) {
  if (page.startsWith('/api/')) assert.ok(statSync('.' + page + '.js').isFile(), 'Missing function ' + page);
  else checkFile(page);
}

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

const locations = [...readFileSync('dist/sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
const catalog = readFileSync('dist/games/index.html','utf8').replace(/<!--[\s\S]*?-->/g,'');
const expected = ['/', '/dice', '/weekly-family-planner/', '/games/',
  ...[...catalog.matchAll(/class="collection-card" href="([^"]+)"/g)].map(m=>new URL(m[1],'https://ourlifetoday.com/games/').pathname)];
assert.deepEqual(locations.map(loc=>loc.pathname),expected);
assert.ok(expected.length>=29);
for (const path of ['/','/dice','/weekly-family-planner','/games/','/robots.txt','/sitemap.xml','/rentals']) {
  const match=rewrites.find(r=>r.source===path || (r.source.startsWith('/((') && new RegExp('^'+r.source+'$').test(path)));
  assert.equal(match?.destination ?? path,({'/':'/index.html','/dice':'/dice.html','/weekly-family-planner':'/weekly-family-planner/index.html','/games/':'/games/index.html','/rentals':'/private.html'})[path] ?? path);
}
for(const {pathname,origin,href} of locations){
  assert.equal(origin,'https://ourlifetoday.com');
  const file=pathname.endsWith('/')?pathname+'index.html':pathname==='/dice'?'/dice.html':pathname;
  const page=readFileSync('dist'+file,'utf8');
  assert.equal(page.split('<link rel="canonical"').length,2,file);
  assert.ok(page.includes('rel="canonical" href="'+href+'"'),file);
  assert.equal(page.split('<meta name="description"').length,2,file);
  assert.equal(JSON.parse(page.match(/application\/ld\+json">([^<]+)/)[1]).url,href);
}
assert.match(readFileSync('dist/private.html','utf8'),/name="robots" content="noindex"/);
assert.ok(readFileSync('dist/robots.txt','utf8').includes('Sitemap: https://ourlifetoday.com/sitemap.xml'));
console.log('Verified search metadata for',locations.length,'public URLs');
