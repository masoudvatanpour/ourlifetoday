-- School Week board: forms due, outfit themes, lunch plans, pickups, classes.
-- One-off items use `date` as the day they happen and can be checked off.
-- Weekly items repeat on the weekday of `date` from that date onward.
create table if not exists public.school_items (
  id text primary key,
  family_id uuid references public.families(id) on delete cascade not null,
  kid_id text references public.kids(id) on delete cascade,
  date date not null,
  kind text not null default 'note',
  title text not null,
  detail text,
  repeats_weekly boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.school_items enable row level security;

drop policy if exists school_items_owner on public.school_items;
create policy school_items_owner on public.school_items to authenticated
  using (family_id in (select id from public.families where user_id=auth.uid()))
  with check (family_id in (select id from public.families where user_id=auth.uid())
    and (kid_id is null or exists (select 1 from public.kids k
      where k.id=school_items.kid_id and k.family_id=school_items.family_id)));
revoke all on public.school_items from anon,public;
grant select,insert,update,delete on public.school_items to authenticated;
