import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { sections } from '../src/lib/apps.js';
import * as dice from '../src/lib/dice.js';
import {
  DEFAULT_COUNT, DEFAULT_SIDES, DIE_SIDES, FLICKER_AT, TOSS_MS, TOSS_STAGGER_MS, allDiceHeld,
  calloutsFor, clampCount, createDice, emptyTally, formatTally, randomInt,
  recordTally, releaseAll, resizeDice, rollDice, tallyAverage, toggleHold,
  tossMotion, totalOf,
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
  assert.equal(allDiceHeld(toggleHold(toggleHold(toggleHold(start, 0), 1), 2)), true);
  assert.equal(allDiceHeld(held), false);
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

test('session tally keeps a running average without a roll log', () => {
  const first = recordTally(emptyTally(), 2);
  const second = recordTally(first, 8);
  assert.deepEqual(second, { rolls: 2, sum: 10 });
  assert.equal(tallyAverage(second), 5);
  assert.equal(formatTally(second), 'Avg 5.0 · 2 rolls');
  assert.equal(formatTally(emptyTally()), '');
  const resized = resizeDice([{ value: 4, held: true }, { value: 4, held: false }], 1, 6);
  assert.equal(resized.length, 1);
  assert.equal(resized[0].held, false);
});

test('toss motion stays inside the short stagger and tilt range', () => {
  assert.equal(TOSS_MS, 480);
  assert.equal(TOSS_STAGGER_MS, 60);
  assert.deepEqual(FLICKER_AT, [60, 135, 235, 355]);
  assert.ok(FLICKER_AT.every(delay => delay < TOSS_MS + TOSS_STAGGER_MS));
  const motion = tossMotion(sequence([0, 0.99, 0.5]));
  assert.ok(motion.delay >= 0 && motion.delay <= TOSS_STAGGER_MS);
  assert.ok(motion.spin === 1 || motion.spin === -1);
  assert.ok(motion.tilt >= -2.5 && motion.tilt <= 2.5);
});

test('dice roller is a public directory app with local-only session state', () => {
  const publicApps = sections.find(section => section.title === 'Public').apps;
  assert.ok(publicApps.some(app => app.href === '/dice' && app.title === 'Dice Roller'));
  const app = read('src/App.jsx');
  const page = read('src/pages/DiceRoller.jsx');
  const lib = read('src/lib/dice.js');
  assert.match(app, /path="\/dice"/);
  assert.doesNotMatch(app, /path="\/dice\/"/);
  assert.doesNotMatch(app, /page="dice"/);
  assert.equal(typeof dice.historyEntry, 'undefined');
  assert.equal(typeof dice.pushHistory, 'undefined');
  assert.equal(typeof dice.sessionStats, 'undefined');
  assert.equal(formatTally({ rolls: 1, sum: 4 }), 'Avg 4.0 · 1 roll');
  assert.equal(allDiceHeld([{ held: true }, { held: true }]), true);
  assert.equal(allDiceHeld([{ held: true }, { held: false }]), false);
  assert.ok(page.includes('<AppHeader title="Dice Roller" />'));
  assert.ok(app.includes('<AuthProvider><DeferredPage><DiceRoller /></DeferredPage></AuthProvider>'));
  assert.match(page, /title="Dice Roller"/);
  assert.doesNotMatch(page, /localStorage|sessionStorage|indexedDB|supabase|fetch\(/);
  assert.doesNotMatch(lib, /localStorage|sessionStorage|Math\.random/);
  assert.doesNotMatch(page, /Math\.random/);
  assert.doesNotMatch(page, /historyEntry|pushHistory|sessionStats|Clear history|Recent rolls/);
});
