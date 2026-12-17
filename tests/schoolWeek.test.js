import test from 'node:test';
import assert from 'node:assert/strict';
import { itemOccursOn, itemsForDate, upcomingItems, nextOccurrence } from '../src/lib/schoolWeek.js';

const item = (overrides) => ({
  id: 'x', kidId: null, date: '2026-12-17', kind: 'form',
  title: 'Book exchange', detail: '', repeatsWeekly: false, done: false,
  ...overrides,
});

test('one-off items occur only on their date', () => {
  assert.equal(itemOccursOn(item(), '2026-12-17'), true);
  assert.equal(itemOccursOn(item(), '2026-12-18'), false);
  assert.equal(itemOccursOn(item(), '2026-12-24'), false);
});

test('weekly items repeat on their weekday from the start date', () => {
  // 2026-12-14 is a Monday; piano every Monday from then on.
  const piano = item({ date: '2026-12-14', repeatsWeekly: true, title: 'Piano 5:30' });
  assert.equal(itemOccursOn(piano, '2026-12-14'), true);
  assert.equal(itemOccursOn(piano, '2026-12-21'), true);
  assert.equal(itemOccursOn(piano, '2026-12-15'), false);
  assert.equal(itemOccursOn(piano, '2026-12-07'), false); // before it started
});

test('itemsForDate sorts open items before done ones', () => {
  const items = [
    item({ id: 'a', title: 'Done thing', done: true }),
    item({ id: 'b', title: 'Open thing' }),
  ];
  assert.deepEqual(itemsForDate(items, '2026-12-17').map((i) => i.id), ['b', 'a']);
});

test('upcomingItems flags overdue, skips done and weekly, soonest first', () => {
  const items = [
    item({ id: 'overdue', date: '2026-12-15' }),
    item({ id: 'today', date: '2026-12-16' }),
    item({ id: 'later', date: '2026-12-18' }),
    item({ id: 'done', date: '2026-12-14', done: true }),
    item({ id: 'weekly', date: '2026-12-14', repeatsWeekly: true }),
  ];
  const result = upcomingItems(items, '2026-12-16');
  assert.deepEqual(result.map((i) => i.id), ['overdue', 'today', 'later']);
  assert.equal(result[0].overdue, true);
  assert.equal(result[1].overdue, false);
});

test('nextOccurrence finds the next weekly slot', () => {
  const skating = item({ date: '2026-12-18', repeatsWeekly: true, title: 'Skating' }); // Friday
  assert.equal(nextOccurrence(skating, '2026-12-16'), '2026-12-18');
  assert.equal(nextOccurrence(skating, '2026-12-19'), '2026-12-25');
  assert.equal(nextOccurrence(item(), '2026-12-16'), '2026-12-17');
});
