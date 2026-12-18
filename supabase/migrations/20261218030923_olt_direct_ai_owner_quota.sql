-- Grant access separately as a database administrator; do not grant to all users.
create table agent_private.ai_access (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 day date not null default ((now() at time zone 'UTC')::date),
 calls integer not null default 0 check (calls between 0 and 30)
);
alter table agent_private.ai_access enable row level security;
revoke all on agent_private.ai_access from public, anon, authenticated;
grant usage on schema agent_private to service_role;
grant select, update on agent_private.ai_access to service_role;
create function public.olt_ai_reserve(uid uuid) returns boolean
language sql security invoker set search_path = '' as $$
 with reserved as (
 update agent_private.ai_access set
 calls = case when day = (now() at time zone 'UTC')::date then calls + 1 else 1 end,
 day = (now() at time zone 'UTC')::date
 where owner_id = uid and (day <> (now() at time zone 'UTC')::date or calls < 30)
 returning 1
 ) select exists(select 1 from reserved);
$$;
revoke all on function public.olt_ai_reserve(uuid) from public, anon, authenticated;
grant execute on function public.olt_ai_reserve(uuid) to service_role;
