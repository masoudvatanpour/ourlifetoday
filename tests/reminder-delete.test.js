import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('owner can delete just one reminder or subtask, keeping other rows private and intact', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role authenticated; create role anon;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as
        $$ select current_setting('test.uid')::uuid $$;
      grant usage on schema auth to authenticated;
      insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');`);
    for (const name of ['20261218172000_personal_reminders', '20261226160000_reminders_order_subtasks', '20261226193000_reminder_delete']) {
      await db.exec(readFileSync(new URL('../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8'));
    }
    await db.exec(`set role authenticated;
      set test.uid='00000000-0000-0000-0000-000000000001';
      insert into personal_reminders(title) values ('parent');
      insert into personal_reminders(title,parent_slug)
        select t,slug from personal_reminders cross join (values ('keep'),('remove')) v(t);`);
    const parent = (await db.query("select slug from personal_reminders where title='parent'")).rows[0].slug;
    await db.exec("set test.uid='00000000-0000-0000-0000-000000000002'");
    assert.equal((await db.query('delete from personal_reminders where slug=$1 returning slug',[parent])).rows.length, 0);
    await db.exec("set test.uid='00000000-0000-0000-0000-000000000001'");
    assert.equal((await db.query("delete from personal_reminders where title='remove' returning slug")).rows.length, 1);
    assert.equal((await db.query('delete from personal_reminders where slug=$1 returning slug',[parent])).rows.length, 1);
    assert.deepEqual((await db.query('select title,parent_slug from personal_reminders')).rows, [{title:'keep',parent_slug:null}]);
  } finally { await db.close(); }
});
