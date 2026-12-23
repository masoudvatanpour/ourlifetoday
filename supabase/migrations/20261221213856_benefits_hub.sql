-- Account-owned benefit plans and reminders. No employee-specific seed records.
create table public.benefit_years (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tax_year integer not null check (tax_year between 2000 and 2100),
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=100000),
  revision integer not null default 0 check (revision>=0),
  primary key (owner_id,tax_year)
);
alter table public.benefit_years enable row level security;
revoke all on public.benefit_years from public,anon,authenticated;
grant select(tax_year,data,revision),insert(tax_year,data),update(data,revision),delete on public.benefit_years to authenticated;
create policy benefit_years_owner on public.benefit_years for all to authenticated
  using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);

create table public.benefit_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tax_year integer not null check (tax_year between 2000 and 2100),
  title text not null check (char_length(btrim(title)) between 1 and 180),
  details text not null default '' check (char_length(details)<=1200),
  due_date date,
  priority text not null default 'normal' check (priority in ('normal','urgent')),
  done boolean not null default false
);
create index benefit_tasks_owner_due_idx on public.benefit_tasks(owner_id,due_date) where not done;
alter table public.benefit_tasks enable row level security;
revoke all on public.benefit_tasks from public,anon,authenticated;
grant select(id,tax_year,title,details,due_date,priority,done),insert(tax_year,title,details,due_date,priority),update(tax_year,title,details,due_date,priority,done),delete on public.benefit_tasks to authenticated;
create policy benefit_tasks_owner on public.benefit_tasks for all to authenticated
  using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
