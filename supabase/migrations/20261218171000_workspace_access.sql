-- Access is provisioned separately. This table has no browser write grants.
create table public.studio_access (
  user_id uuid primary key references auth.users on delete cascade,
  package_key text not null check (package_key ~ '^[0-9a-f]{64}$')
);
alter table public.studio_access enable row level security;
revoke all on public.studio_access from public,anon,authenticated;
grant select on public.studio_access to authenticated;
create policy studio_owner on public.studio_access for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'provider')='google');

-- Any Google user can initialize their own empty portfolio. Existing
-- owner-only policies and compound property foreign keys stay in force.
grant insert(owner_id) on public.rental_owners to authenticated;
create policy initialize_portfolio on public.rental_owners for insert to authenticated
  with check (owner_id=(select auth.uid()) and (select auth.jwt()->'app_metadata'->>'provider')='google');

create table public.workout_settings (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  enabled boolean not null default true
);
create table public.workout_days (
  owner_id uuid default auth.uid() references auth.users on delete cascade,
  day date not null, title text not null check (length(btrim(title)) between 1 and 100),
  plan text not null check (length(btrim(plan)) between 1 and 4000),
  primary key(owner_id,day)
);
alter table public.workout_settings enable row level security;
alter table public.workout_days enable row level security;
revoke all on public.workout_settings,public.workout_days from public,anon,authenticated;
grant select,insert,update on public.workout_settings,public.workout_days to authenticated;
create policy my_settings on public.workout_settings to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy my_workouts on public.workout_days to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
