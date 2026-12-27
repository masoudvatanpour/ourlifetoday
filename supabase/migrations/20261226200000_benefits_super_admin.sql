begin;
-- Supplement the existing per-account policies on reads and writes.
create policy benefit_years_super_admin on public.benefit_years as restrictive for all to authenticated
  using(exists(select from public.studio_access where user_id=auth.uid() and studio_role='owner'));
create policy benefit_tasks_super_admin on public.benefit_tasks as restrictive for all to authenticated
  using(exists(select from public.studio_access where user_id=auth.uid() and studio_role='owner'));
commit;
