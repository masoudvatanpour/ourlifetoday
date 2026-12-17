import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, getLastNDates, getWeekDates, today } from '../src/lib/dateUtils.js';

test('Pacific dates follow the local calendar in the evening', () => {
  process.env.TZ = 'America/Los_Angeles';
  assert.equal(today(new Date('2026-12-17T01:00:00Z')), '2026-12-16');
  assert.deepEqual(getLastNDates(3, '2026-03-09'), ['2026-03-07', '2026-03-08', '2026-03-09']);
  assert.equal(getWeekDates('2026-03-08')[0], '2026-03-02');
});

test('week keys and day offsets remain local east of UTC', () => {
  process.env.TZ = 'Pacific/Auckland';
  assert.equal(today(new Date('2026-12-16T16:00:00Z')), '2026-12-17');
  assert.equal(getWeekDates('2026-12-20')[0], '2026-12-14');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
