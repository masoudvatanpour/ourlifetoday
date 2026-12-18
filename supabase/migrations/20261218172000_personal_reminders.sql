-- Individual reminders have no worker sync, replace or delete operation.
create table public.personal_reminders (
  owner_id uuid not null default auth.uid() references auth.users,
  slug uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  due_date date,
  status text not null default 'active' check (status in ('active','completed')),
  updated_at timestamptz not null default now()
);
alter table public.personal_reminders enable row level security;
revoke all on public.personal_reminders from public,anon,authenticated;
grant select(slug,title,status,due_date,updated_at),insert(title,due_date),update(status,updated_at)
  on public.personal_reminders to authenticated;
create policy own_items on public.personal_reminders to authenticated
  using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
