import test from 'node:test';
import assert from 'node:assert/strict';
import { agenda, drafts, writeSpec, saveDraft } from '../src/lib/daybook.js';

test('one capture becomes three editable actions with a required property', () => {
  const [task, food, repair] = drafts(
    'Remind me to call the plumber on Monday, add eggs to the shopping list, and record a $350 repair at the rental property.',
    '2026-12-27',
  );
  assert.deepEqual(writeSpec(task), [
    'personal_reminders',
    { title: 'call the plumber', due_date: '2026-12-28' },
  ]);
  assert.deepEqual(writeSpec(food), ['studio_list', { title: 'eggs' }]);
  assert.throws(() => writeSpec(repair));
  const [table, item] = writeSpec({ ...repair, property_id: 'sample' });
  assert.equal(table, 'rental_entries');
  assert.equal(item.amount, 350);
  assert.equal(item.kind, 'Maintenance');
  assert.equal(item.date, '2026-12-27');
});
test('date rollover, shopping lists and unknown instructions retain text', () => {
  const rows = drafts('Buy tea, rice and eggs. Call tomorrow\nLook into that idea', '2026-12-31');
  assert.deepEqual(
    rows.map((i) => i.title),
    ['tea', 'rice', 'eggs', 'Call', 'Look into that idea'],
  );
  assert.equal(rows[3].date, '2027-01-01');
  assert.equal(rows[4].target, 'Reminders');
});
test('agenda separates overdue, undated, library pickups, plans and leases', () => {
  const g = agenda(
    {
      Reminders: [
        { title: 'Old', updated_at: '2026-12-01' },
        { title: 'Late', due_date: '2026-12-25' },
      ],
      Library: [{ title: 'Example', status: 'ready', deadline: null }],
      Properties: [{ address: 'Example', lease_end: '2027-01-01' }],
      Workout: [{ title: 'Row', date: '2026-12-27' }],
      Benefits: [{ title: 'Review', priority: 'urgent' }],
    },
    '2026-12-27',
  );
  assert.equal(g['Needs attention'].length, 3);
  assert.equal(g['Follow up'][0].stale, true);
  assert.equal(g.Today[0].title, 'Row');
  assert.equal(g['Next 7 days'][0].href, '/rentals');
});
test('duplicate check is fail closed and never writes on a match', async () => {
  const db = {
    from() {
      return this;
    },
    select() {
      return this;
    },
    ilike() {
      return this;
    },
    eq() {
      return this;
    },
    limit() {
      return this;
    },
    abortSignal() {
      return this.result;
    },
    insert() {
      assert.fail('unexpected insert');
    },
  };
  const [row] = drafts('Buy tea');
  db.result = { data: [{ title: 'Tea' }] };
  assert.equal(await saveDraft(db, row), 'Already listed');
  db.result = { error: {} };
  await assert.rejects(saveDraft(db, row), /Unavailable/);
});
test('explicit waiting titles are flagged without inventing a confirmation status', () => {
  const g = agenda(
    { Reminders: [{ title: 'Waiting for approval' }, { title: 'Call office' }] },
    '2026-12-27',
  );
  assert.deepEqual(
    g['Follow up'].map((i) => i.waiting),
    [true, false],
  );
});
