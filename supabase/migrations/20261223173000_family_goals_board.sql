-- Family Goals board: claim/approve, weekday defaults, cartoon unlock.
-- Idempotent; existing data untouched. Legacy goal_logs rows keep counting
-- as approved via the status default.
begin;

alter table public.goals
  add column if not exists days_of_week int[],
  add column if not exists one_off_date date;

alter table public.goal_logs
  add column if not exists status text not null default 'approved';

-- Constraint added separately so re-running stays idempotent.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'goal_logs_status_check'
  ) then
    alter table public.goal_logs
      add constraint goal_logs_status_check
      check (status in ('claimed', 'approved', 'skipped'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'goals_days_of_week_check'
  ) then
    alter table public.goals
      add constraint goals_days_of_week_check
      check (days_of_week is null or days_of_week <@ array[0,1,2,3,4,5,6]);
  end if;
end $$;

-- Seed default goals (homework, math, reading, piano) for Ava and Amy.
-- Skips any title the kid already has, so re-running never duplicates and
-- a renamed/removed default is only re-added if this file is run again
-- after deletion with the exact title missing.
insert into public.goals (id, kid_id, title, icon, category, active, "order", days_of_week)
select
  'default:' || k.id || ':' || lower(d.title),
  k.id, d.title, d.icon, 'learning', true, d.ord, array[0,1,2,3,4,5,6]
from public.kids k
cross join (values
  ('Homework', '📚', 0),
  ('Math', '🔢', 1),
  ('Reading', '📖', 2),
  ('Piano', '🎹', 3)
) as d(title, icon, ord)
where lower(k.name) in ('ava', 'amy')
  and not exists (
    select 1 from public.goals g
    where g.kid_id = k.id and lower(g.title) = lower(d.title)
  )
on conflict (id) do nothing;

-- RLS policies goals_owner / goal_logs_owner already scope rows to the
-- family owner; new columns inherit them. Grants for the authenticated
-- role follow the existing table grants.
commit;
