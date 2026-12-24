// Local dice math for the public Dice Roller. No storage, network or account data.

export const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100];
export const MIN_DICE = 1;
export const MAX_DICE = 6;
export const DEFAULT_SIDES = 6;
export const DEFAULT_COUNT = 1;
export const TOSS_MS = 480;
export const FLICKER_AT = [60, 135, 235, 355];
export const TOSS_STAGGER_MS = 60;

export function isDieSides(sides) {
  return DIE_SIDES.includes(sides);
}

export function clampCount(count) {
  const value = Number(count);
  if (!Number.isInteger(value)) return DEFAULT_COUNT;
  return Math.min(MAX_DICE, Math.max(MIN_DICE, value));
}

function cryptoUnit() {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] / 0x100000000;
}

export function randomInt(min, max, random = cryptoUnit) {
  const range = max - min + 1;
  if (!Number.isInteger(min) || !Number.isInteger(max) || range <= 0) {
    throw new Error('Invalid dice range');
  }
  const limit = Math.floor(0x100000000 / range) * range;
  let sample;
  do {
    sample = Math.floor(random() * 0x100000000);
  } while (sample >= limit);
  return min + (sample % range);
}

export function rollFace(sides, random) {
  if (!isDieSides(sides)) throw new Error('Unsupported die');
  return randomInt(1, sides, random);
}

export function createDice(count, sides, random) {
  return Array.from({ length: clampCount(count) }, () => ({
    value: rollFace(sides, random),
    held: false,
  }));
}

export function rollDice(dice, sides, random) {
  return dice.map(die => die.held ? die : { value: rollFace(sides, random), held: false });
}

export function toggleHold(dice, index) {
  if (!Number.isInteger(index) || index < 0 || index >= dice.length) return dice;
  return dice.map((die, position) => position === index ? { ...die, held: !die.held } : die);
}

export function releaseAll(dice) {
  return dice.map(die => die.held ? { ...die, held: false } : die);
}

export function allDiceHeld(dice) {
  return dice.length > 0 && dice.every(die => die.held);
}

export function resizeDice(dice, count, sides, random) {
  const nextCount = clampCount(count);
  if (nextCount === dice.length) return dice.map(die => ({ ...die, held: false }));
  if (nextCount < dice.length) return dice.slice(0, nextCount).map(die => ({ ...die, held: false }));
  return [
    ...dice.map(die => ({ ...die, held: false })),
    ...createDice(nextCount - dice.length, sides, random),
  ];
}

export function totalOf(dice) {
  return dice.reduce((sum, die) => sum + die.value, 0);
}

export function calloutsFor(sides, values) {
  const notes = [];
  if (!values.length) return notes;
  if (sides === 20) {
    const twenties = values.filter(value => value === 20).length;
    const ones = values.filter(value => value === 1).length;
    if (twenties === 1) notes.push('Natural 20');
    else if (twenties > 1) notes.push(twenties + ' natural 20s');
    if (ones === 1) notes.push('Natural 1');
    else if (ones > 1) notes.push(ones + ' natural 1s');
  }
  const allMatch = values.length >= 2 && values.every(value => value === values[0]);
  if (allMatch && sides === 6 && values.length === 2 && values[0] === 1) notes.push('Snake eyes');
  else if (allMatch && sides === 6 && values.length === 2 && values[0] === 6) notes.push('Boxcars');
  else if (allMatch && values.length === 2) notes.push('Doubles');
  else if (allMatch) notes.push('All match');
  return notes;
}

export function emptyTally() {
  return { rolls: 0, sum: 0 };
}

export function recordTally(tally, total) {
  const rolls = Number(tally?.rolls) || 0;
  const sum = Number(tally?.sum) || 0;
  const value = Number(total);
  if (!Number.isFinite(value)) return { rolls, sum };
  return { rolls: rolls + 1, sum: sum + value };
}

export function tallyAverage(tally) {
  if (!tally?.rolls) return null;
  return Math.round((tally.sum / tally.rolls) * 10) / 10;
}

export function formatTally(tally) {
  const average = tallyAverage(tally);
  if (average == null) return '';
  const noun = tally.rolls === 1 ? 'roll' : 'rolls';
  return 'Avg ' + average.toFixed(1) + ' · ' + tally.rolls + ' ' + noun;
}

export function tossMotion(random) {
  return {
    delay: randomInt(0, TOSS_STAGGER_MS, random),
    spin: randomInt(0, 1, random) ? 1 : -1,
    tilt: randomInt(-25, 25, random) / 10,
  };
}
