begin;
-- Sandbox only. Activation requires an explicit row in an isolated test database.
create table public.plus_sandbox (
  user_id uuid primary key references auth.users on delete cascade,
  customer text unique not null,
  state text not null default 'none',
  valid_until timestamptz,
  cadence text check (cadence in ('monthly','annual')),
  revision bigint not null default 0,
  used_trial boolean not null default false
);
create table public.plus_household (
  member_id uuid primary key references auth.users on delete cascade,
  payer_id uuid not null references public.plus_sandbox(user_id) on delete cascade,
  check (member_id <> payer_id)
);
create table public.plus_preview (
  enabled boolean primary key check(enabled)
);
alter table public.plus_sandbox enable row level security;
alter table public.plus_household enable row level security;
alter table public.plus_preview enable row level security;
revoke all on public.plus_sandbox,public.plus_household,public.plus_preview from public,anon,authenticated;
grant select,insert,update on public.plus_sandbox to service_role;
grant select on public.plus_household,public.plus_preview to service_role;

create function public.plus_access() returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from public.plus_preview)
 or exists(select from public.studio_access where user_id=auth.uid() and studio_role='owner')
 or exists(select from public.plus_sandbox s where s.state in ('active','trialing')
   and s.valid_until>now() and s.cadence is not null
   and (s.user_id=auth.uid() or exists(select from public.plus_household h
     where h.member_id=auth.uid() and h.payer_id=s.user_id)))
$$;
revoke all on function public.plus_access() from public,anon;
grant execute on function public.plus_access() to authenticated;

-- Supplement owner isolation. Never substitute plan membership for data ownership.
create policy plus_rental_properties on public.rental_properties as restrictive for all to authenticated
 using ((select public.plus_access())) with check ((select public.plus_access()));
create policy plus_rental_entries on public.rental_entries as restrictive for all to authenticated
 using ((select public.plus_access())) with check ((select public.plus_access()));

create function public.plus_metrics() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'paid',count(*) filter(where state='active' and valid_until>now()),
   'trials',count(*) filter(where state='trialing' and valid_until>now()),
   'overdue',count(*) filter(where state='past_due'),
   'canceled',count(*) filter(where state='canceled'),
   'cents',coalesce(round(sum(case cadence when 'annual' then 3999.0/12 else 499 end)
      filter(where state='active' and valid_until>now())),0))
 from public.plus_sandbox
$$;
revoke all on function public.plus_metrics() from public,anon,authenticated;
grant execute on function public.plus_metrics() to service_role;
commit;
