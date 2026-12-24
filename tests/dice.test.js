import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { sections } from '../src/lib/apps.js';
import {
  DEFAULT_COUNT, DEFAULT_SIDES, DIE_SIDES, calloutsFor, clampCount, createDice,
  historyEntry, pushHistory, randomInt, releaseAll, resizeDice, rollDice,
  sessionStats, toggleHold, totalOf,
} from '../src/lib/dice.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function sequence(values) {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

test('dice defaults include a first-class single die and the usual polyhedral set', () => {
  assert.equal(DEFAULT_COUNT, 1);
  assert.equal(DEFAULT_SIDES, 6);
  assert.deepEqual(DIE_SIDES, [4, 6, 8, 10, 12, 20, 100]);
  assert.equal(clampCount(1), 1);
  assert.equal(clampCount(6), 6);
  assert.equal(clampCount(0), 1);
  assert.equal(clampCount(9), 6);
});

test('rolls stay inside each die range and held dice keep their faces', () => {
  for (const sides of DIE_SIDES) {
    for (let i = 0; i < 40; i++) {
      const face = randomInt(1, sides);
      assert.ok(face >= 1 && face <= sides);
    }
  }
  const rng = sequence([0, 0.2, 0.4, 0.6, 0.8, 0.99]);
  const start = createDice(3, 6, rng);
  assert.equal(start.length, 3);
  const held = toggleHold(start, 1);
  const rolled = rollDice(held, 6, sequence([0.99]));
  assert.equal(rolled[1].value, held[1].value);
  assert.equal(rolled[1].held, true);
  assert.equal(rolled[0].held, false);
  assert.equal(releaseAll(rolled).every(die => !die.held), true);
  assert.equal(totalOf([{ value: 2 }, { value: 5 }]), 7);
});

test('single-die and multi-dice callouts cover the requested table moments', () => {
  assert.deepEqual(calloutsFor(20, [20]), ['Natural 20']);
  assert.deepEqual(calloutsFor(20, [1]), ['Natural 1']);
  assert.deepEqual(calloutsFor(6, [1, 1]), ['Snake eyes']);
  assert.deepEqual(calloutsFor(6, [6, 6]), ['Boxcars']);
  assert.deepEqual(calloutsFor(6, [4, 4]), ['Doubles']);
  assert.deepEqual(calloutsFor(8, [3, 3, 3]), ['All match']);
  assert.deepEqual(calloutsFor(6, [2, 5]), []);
});

test('session history keeps newest rolls, stats and a bounded list', () => {
  const first = historyEntry({ sides: 6, dice: [{ value: 2, held: false }], id: 'a', at: 1 });
  const second = historyEntry({ sides: 6, dice: [{ value: 4, held: false }, { value: 4, held: true }], id: 'b', at: 2 });
  const history = pushHistory(pushHistory([], first), second);
  assert.equal(history[0].id, 'b');
  assert.deepEqual(sessionStats(history), { rolls: 2, average: 5, highest: 8, lowest: 2 });
  assert.equal(pushHistory(history, first, 1).length, 1);
  const resized = resizeDice(second.values.map((value, index) => ({ value, held: second.held[index] })), 1, 6);
  assert.equal(resized.length, 1);
  assert.equal(resized[0].held, false);
});

test('dice roller is a public directory app with local-only session state', () => {
  const publicApps = sections.find(section => section.title === 'Public').apps;
  assert.ok(publicApps.some(app => app.href === '/dice' && app.title === 'Dice Roller'));
  const app = read('src/App.jsx');
  const page = read('src/pages/DiceRoller.jsx');
  assert.match(app, /path="\/dice"/);
  assert.doesNotMatch(app, /path="\/dice\/"/);
  assert.doesNotMatch(app, /page="dice"/);
  assert.match(read('src/pages/DiceRoller.css'), /\.pip \{[^}]*display:\s*block/);
  assert.match(page, /1 die/);
  assert.match(page, /Release all/);
  assert.match(page, /Clear history/);
  assert.ok(page.indexOf('Roll dice') < page.indexOf('How many dice'));
  assert.ok(page.indexOf('dice-tray') < page.indexOf('How many dice'));
  assert.match(page, /dice-roll/);
  assert.match(read('src/lib/dice.js'), /DEFAULT_COUNT = 1/);
  assert.match(read('src/lib/dice.js'), /DEFAULT_SIDES = 6/);
  assert.match(page, /event\.code !== 'Space'/);
  assert.match(page, /signOut=\{false\}/);
  assert.doesNotMatch(page, /localStorage|sessionStorage|indexedDB|supabase|fetch\(/);
  assert.doesNotMatch(read('src/lib/dice.js'), /localStorage|sessionStorage|Math\.random/);
});
