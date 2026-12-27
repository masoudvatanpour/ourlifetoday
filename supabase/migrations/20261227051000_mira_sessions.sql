-- At most six token requests per owner per UTC day, at least 20 seconds apart.
create table public.mira_budget (
  owner_id uuid primary key references auth.users on delete cascade,
  used integer not null, last_start timestamptz not null
);
alter table public.mira_budget enable row level security;
revoke all on public.mira_budget from public,anon,authenticated;

create function public.claim_mira_start() returns text language plpgsql
security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if not exists (select 1 from public.studio_access where user_id=uid and studio_role='owner')
    then return 'denied'; end if;
  insert into public.mira_budget as b values(uid,1,now())
  on conflict(owner_id) do update set
    used=case when b.last_start < date_trunc('day',now(),'UTC') then 1 else b.used+1 end,
    last_start=now()
  where b.last_start <= now()-interval '20 seconds'
    and (b.used<6 or b.last_start < date_trunc('day',now(),'UTC'));
  if found then return 'allowed'; end if;
  return 'limited';
end $$;
revoke execute on function public.claim_mira_start() from public,anon;
grant execute on function public.claim_mira_start() to authenticated;
