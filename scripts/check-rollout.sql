-- Read-only preflight for the yearly, cookbook, widget and score releases.
-- Compare live contracts, since hosted migration timestamps can differ from Git.
-- False or null requires review before promotion. Never select user content.
with checks(name, ready) as (values
  ('yearly goal logs', to_regprocedure('public.log_yearly_goal(uuid,date,text)') is not null
    and to_regprocedure('public.undo_yearly_goal_log(uuid)') is not null),
  ('yearly milestones', to_regprocedure('public.set_yearly_goal_completed(uuid,boolean)') is not null),
  ('scorecard visibility', exists (
    select from information_schema.columns where table_schema = 'public'
      and table_name = 'yearly_goals' and column_name = 'scorecard_hidden'
      and is_nullable = 'NO' and data_type = 'boolean'
      and has_column_privilege('authenticated','public.yearly_goals',column_name,'SELECT')
      and has_column_privilege('authenticated','public.yearly_goals',column_name,'UPDATE'))),
  ('widget projection', pg_get_functiondef(to_regprocedure('public.olt_widget_read(text,text)'))
    like '%yearly_goals%completed_at%'),
  ('score gate binding', pg_get_functiondef(to_regprocedure('public.olt_score_gate(uuid,uuid,text,text,integer)'))
    like '%p.binding=olt_score_gate.fingerprint%'),
  ('cookbook chapter limit', exists (
    select from pg_constraint where conrelid = to_regclass('public.cookbook_notes')
      and conname = 'cookbook_notes_known_chapter'))
), private_tables(name) as (values ('yearly_goals'), ('yearly_goal_logs'), ('cookbook_notes'), ('workout_score_days'))
select name, ready from checks
union all
select name || ' access', exists (
  select from pg_class c where c.oid = to_regclass('public.' || name) and c.relrowsecurity
  and exists (select from pg_policy where polrelid = c.oid)
  and not has_any_column_privilege('anon', c.oid, 'SELECT')
  and has_any_column_privilege('authenticated', c.oid, 'SELECT'))
from private_tables order by name;
