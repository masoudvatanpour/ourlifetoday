import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { sections, workouts } from '../src/lib/apps.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const review = read('docs/public-app-review.md');
const directory = sections.flatMap(section => section.apps);
const skill = '.agents/skills/public-app-review/';
const rows = text => text.split('\n').filter(line => /^\|\s*\d+\s*\|/.test(line))
  .map(line => line.split('|').slice(1,-1).map(cell => cell.trim()));

test('public review covers all 20 questions for every public app', () => {
  const guide = read(skill+'SKILL.md');
  const questions = Array.from(guide.matchAll(/^(\d+)\. \*\*([^*]+)\*\*/gm), m => [m[1], m[2]]);
  assert.deepEqual(questions.map(([n]) => Number(n)), Array.from({length:20}, (_,i) => i+1));
  assert.ok(read('AGENTS.md').includes(skill+'SKILL.md'));
  for (const doc of [read(skill+'review-template.md'), review]) {
    assert.deepEqual(rows(doc).map(row => row.slice(0,2)), questions);
  }
  const header = review.split('\n').find(line => line.startsWith('| # | Check |'));
  const surfaces = header.split('|').slice(3,-1).map(cell => cell.trim());
  const publicApps = sections.find(s=>s.title==='Public').apps;
  for (const name of ['All Apps','Google sign-in',...publicApps.map(app=>app.title)]) {
    assert.ok(surfaces.includes(name), 'Add a public review column for '+name);
  }
  for (const [number, , ...cells] of rows(review)) {
    assert.equal(cells.length, surfaces.length);
    cells.forEach((value,i)=>assert.match(value,/^(Observed|Action|Verify|N\/A) · .+/,
      'Record evidence for '+surfaces[i]+', check '+number));
  }
});

test('catalog additions have a named review entry', () => {
  for (const {title} of [...directory,workouts]) {
    assert.ok(review.includes(title), 'Review the entry point for '+title);
  }
  const arcade = read('public/games/index.html');
  const paths = Array.from(arcade.matchAll(/<a [^>]*href="\.\/(\w+\/|\w+\.html)"/g), m => m[1]);
  for (const path of [...paths,'?mode=free']) {
    assert.ok(review.includes('| `'+path+'` |'), 'Add an Arcade review for '+path);
  }
  const shelf = read('public/stories/index.html');
  assert.doesNotMatch(shelf,/const BOOKS|CHAR_ART|data:image/);
  assert.ok(review.includes('six archived classic stories'));
});

test('public entry points expose help and recordings remain local and removable', () => {
  const notice = read('public/privacy/index.html');
  assert.doesNotMatch(notice, /<script|<iframe|https?:\/\//i);
  for (const section of ['privacy','families','storage','terms','help']) {
    assert.ok(notice.includes('id="'+section+'"'));
  }
  const directory = read('src/pages/AllApps.jsx');
  assert.equal(directory.split('href="/privacy/').length - 1, 1);
  assert.ok(directory.includes('href="/privacy/">Privacy &amp; help</a>'));
  assert.ok(read('src/pages/Login.jsx').includes('href="/privacy/#sign-in"'));
  assert.ok(notice.includes('id="sign-in"'));
  for (const file of ['public/games/index.html', 'public/stories/index.html', 'src/components/AppHeader.jsx']) {
    assert.ok(read(file).includes('/apps/'), file);
  }
  for (const file of ['src/components/DirectoryHeader.jsx','public/games/index.html',
    'public/stories/index.html','public/games/player.js', ...['Connections','Widgets','Finglish',
      'LibraryTracker','FamilyBooks','DiceRoller'].map(name => 'src/pages/' + name + '.jsx')]) {
    assert.doesNotMatch(read(file), /Privacy &(?:amp;)? help|href="\/privacy\/"/i, file);
  }
  assert.ok(read('src/pages/Finglish.jsx').includes('go to OpenAI'));
  assert.ok(read('src/pages/LibraryTracker.jsx').includes('Do not enter card numbers'));
  assert.ok(read('src/pages/Widgets.jsx').includes('Revocation stops future authorized reads'));
  const recordings = read('public/studio-assets/narration.js');
  assert.doesNotMatch(recordings,/fetch\(|XMLHttpRequest|sendBeacon/);
  assert.match(recordings,/eraseAll\.onclick[\s\S]*?confirm\([\s\S]*?storeClip\(null, 'clear'\)/);
});

test('game entry points allow zoom and avoid externally hosted fonts', () => {
  const arcade = read('public/games/index.html');
  for (const [,path] of arcade.matchAll(/<a [^>]*href="\.\/(\w+\/|\w+\.html)"/g)) {
    const html = read('public/games/'+path+(path.endsWith('/')?'index.html':''));
    assert.doesNotMatch(html, /Privacy &(?:amp;)? help|href="\/privacy\/"/i, path);
    assert.doesNotMatch(html, /user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1\b|fonts\.g(?:oogleapis|static)\.com/i, path);
  }
});
