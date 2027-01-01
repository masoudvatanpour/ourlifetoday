-- Shareable scorecard curation. Hiding a goal changes only the scorecard
-- presentation; the goal, logs, pace and widget projection stay untouched.
-- Additive and idempotent. Apply after 20261231233000_yearly_goals_daily_and_milestone.sql.
-- The web client keeps a device-local copy until this migration is applied,
-- so share/print curation works before and after the hosted update.

alter table public.yearly_goals
  add column if not exists scorecard_hidden boolean not null default false;

grant select (scorecard_hidden) on public.yearly_goals to authenticated;
grant update (scorecard_hidden) on public.yearly_goals to authenticated;
