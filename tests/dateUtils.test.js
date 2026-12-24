import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, getLastNDates, getWeekDates, today } from '../src/lib/dateUtils.js';
import { counterToday } from '../src/lib/counters.js';
import { libraryToday } from '../src/lib/libraryTracker.js';

const eveningUtc = new Date('2026-12-17T01:00:00Z');
const morningUtc = new Date('2026-12-16T16:00:00Z');

test('Pacific dates follow the shared calendar in the evening', () => {
  process.env.TZ = 'America/Los_Angeles';
  assert.equal(today(eveningUtc), '2026-12-16');
  assert.deepEqual(getLastNDates(3, '2026-03-09'), ['2026-03-07', '2026-03-08', '2026-03-09']);
  assert.equal(getWeekDates('2026-03-08')[0], '2026-03-02');
});

test('week keys and day offsets remain stable east of UTC', () => {
  process.env.TZ = 'Pacific/Auckland';
  assert.equal(today(morningUtc), '2026-12-16');
  assert.equal(getWeekDates('2026-12-20')[0], '2026-12-14');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('Family Goals, Counters and Library agree on the Pacific calendar day', () => {
  for (const zone of ['America/Los_Angeles', 'Pacific/Auckland', 'UTC', 'America/New_York']) {
    process.env.TZ = zone;
    for (const instant of [eveningUtc, morningUtc, new Date('2026-12-22T02:00:00Z'), new Date('2026-12-22T09:00:00Z')]) {
      const expected = today(instant);
      assert.equal(counterToday(instant), expected, zone + ' counters');
      assert.equal(libraryToday(instant), expected, zone + ' library');
    }
  }
  process.env.TZ = 'Pacific/Auckland';
  assert.equal(today(eveningUtc), '2026-12-16');
  process.env.TZ = 'America/New_York';
  assert.equal(today(new Date('2026-12-17T04:30:00Z')), '2026-12-16');
});
