import test from 'node:test';
import assert from 'node:assert/strict';
import { readGoalYear } from '../src/lib/yearlyGoalData.js';
import { readCard } from '../src/pages/home/data.js';

function fixture({ visibilityError, failPage } = {}) {
  const calls = [];
  const goals = ['included', 'local', 'private'].map(id => ({
    id, title: id, year: 2027, area: 'Work', cadence: 'daily', period_target: 1,
    scorecard_hidden: id === 'private',
  }));
  const logs = Array.from({ length: 1001 }, (_, id) => ({
    id, goal_id: 'included', logged_on: '2027-01-01',
  }));
  const db = { from(table) {
    let rows = table === 'yearly_goals' ? goals : logs;
    const query = { table, orders: [] };
    calls.push(query);
    return {
      select(fields) { query.fields = fields; return this; },
      order(field) { query.orders.push(field); return this; },
      eq(field, value) { rows = rows.filter(row => row[field] === value); return this; },
      is() { return this; },
      in(field, ids) { query.ids = ids; return this; },
      gte(field, date) { assert.equal(date, '2027-01-01'); return this; },
      lte(field, date) { assert.equal(date, '2027-12-31'); return this; },
      range(start, end) { query.start = start; rows = rows.slice(start, end + 1); return this; },
      abortSignal() {
        if (visibilityError && query.fields.includes('scorecard_hidden')) return { error: visibilityError };
        if (failPage && query.start === failPage) return { error: Error('offline') };
        return { data: rows.map(row => Object.fromEntries(query.fields.split(',').map(k => [k, row[k]]))) };
      },
    };
  }};
  return { db, calls };
}

test('annual history includes entries beyond the first 1,000, with stable ties and no partial totals', async () => {
  const { db, calls } = fixture();
  const result = await readGoalYear(db, 2027);
  assert.equal(result.logs.length, 1001);
  assert.equal(result.logs.at(-1).id, 1000);
  assert.deepEqual([...result.hidden], ['private']);
  const reads = calls.filter(q => q.table === 'yearly_goal_logs');
  assert.deepEqual(reads.map(q => q.start), [0, 500, 1000]);
  assert.deepEqual(reads[0].orders, ['logged_on', 'created_at', 'id']);
  await assert.rejects(readGoalYear(fixture({ failPage: 500 }).db, 2027), /offline/);
  await assert.rejects(readGoalYear(db, 2027, AbortSignal.abort()), { name: 'AbortError' });
});

test('only missing visibility columns permit local fallback', async () => {
  const withError = code => readGoalYear(fixture({ visibilityError: { code } }).db, 2027);
  assert.equal((await withError('42703')).localOnly, true);
  await assert.rejects(withError('42501'), { code: '42501' });
});

test('the dashboard and scorecard both respect older device-only exclusions', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => '["local"]' } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const { db, calls } = fixture();
  const card = await readCard('goals', { db, day: '2027-12-31' });
  assert.deepEqual(card.rows.map(r => r.title), ['included']);
  assert.deepEqual(calls.find(q => q.table === 'yearly_goal_logs').ids, ['included']);
  assert.deepEqual([...(await readGoalYear(db, 2027)).hidden], ['local', 'private']);
});
