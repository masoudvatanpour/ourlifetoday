-- Private manual tracker. No library credentials, email bodies or live provider access.
create table public.library_tracker_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  account_label text not null check (char_length(btrim(account_label)) between 1 and 60),
  status text not null check (status in ('loan','waiting','ready')),
  deadline date check (deadline between date '1900-01-01' and date '9999-12-31'),
  pickup_branch text check (pickup_branch is null or char_length(btrim(pickup_branch)) between 1 and 100),
  check (status <> 'loan' or (deadline is not null and pickup_branch is null)),
  check (status <> 'waiting' or deadline is null)
);
create index library_tracker_owner_status_deadline_idx on public.library_tracker_items(owner_id,status,deadline);
alter table public.library_tracker_items enable row level security;
revoke all on public.library_tracker_items from public, anon, authenticated;
grant select(id,title,account_label,status,deadline,pickup_branch), insert(title,account_label,status,deadline,pickup_branch),
  update(title,account_label,status,deadline,pickup_branch), delete on public.library_tracker_items to authenticated;
create policy library_tracker_own_items on public.library_tracker_items for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
