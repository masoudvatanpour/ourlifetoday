-- Private account-owned daily counters. No personal labels in this migration.
create table public.daily_counters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null check (day between date '1900-01-01' and date '9999-12-31'),
  person text not null default '' check (person = btrim(person) and char_length(person) <= 60),
  label text not null check (label = btrim(label) and char_length(label) between 1 and 120),
  total integer not null default 0 check (total between 0 and 1000000000)
);
create unique index daily_counters_identity_idx on public.daily_counters(owner_id, day, lower(person), lower(label));
alter table public.daily_counters enable row level security;
revoke all on public.daily_counters from public, anon, authenticated;
grant select(id,day,person,label,total), insert(day,person,label), update(total), delete on public.daily_counters to authenticated;
create policy daily_counters_owner on public.daily_counters for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- Security invoker uses row-level security and atomic arithmetic, never a read/overwrite pair.
create function public.adjust_daily_counter(p_id uuid, p_delta integer)
returns integer language plpgsql security invoker set search_path = '' as $$
declare result integer;
begin
  if p_delta is null or p_delta not in (-1, 1) then
    raise exception 'Delta must be +1 or -1' using errcode = '22023';
  end if;
  update public.daily_counters
    set total = greatest(0, least(1000000000, total + p_delta))
    where id = p_id
    returning total into result;
  if not found then
    raise exception 'Counter unavailable' using errcode = 'P0002';
  end if;
  return result;
end;
$$;
revoke all on function public.adjust_daily_counter(uuid, integer) from public, anon, authenticated;
grant execute on function public.adjust_daily_counter(uuid, integer) to authenticated;
