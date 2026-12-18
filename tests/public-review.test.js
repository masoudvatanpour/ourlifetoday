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
  const titles = Array.from(shelf.matchAll(/\bid: '[^']+', title: '([^']+)', blurb:/g), m => m[1]);
  assert.ok(titles.length, 'Check the story inventory format');
  for (const title of titles) assert.ok(review.includes('- '+title+'\n'), 'Review artwork and narration for '+title);
});
