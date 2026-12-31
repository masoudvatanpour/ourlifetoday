create table public.workout_score_days(
 owner_id uuid not null references auth.users(id) on delete cascade,
 session_date date not null,
 scores jsonb not null check(jsonb_typeof(scores)='array'),
 checked_at timestamptz not null default now(),
 primary key(owner_id,session_date)
);
alter table public.workout_score_days enable row level security;
revoke all on public.workout_score_days from anon,authenticated,public;
grant select on public.workout_score_days to authenticated;
grant select,insert,update,delete on public.workout_score_days to service_role;
create policy read_own_workout_scores on public.workout_score_days for select to authenticated using (
 owner_id=(select auth.uid()) and exists(select 1 from public.studio_access where user_id=(select auth.uid()) and studio_role='owner')
 and exists(select 1 from public.workout_settings where owner_id=(select auth.uid()) and enabled)
);