-- Workout feed in Supabase: the twice-daily CrossFit pull publishes here
-- instead of pushing public/workout/data.json through Git (which surfaced
-- a manual approval card on every run). One jsonb document mirroring the
-- data.json shape ({gym, updated, days, history}).
-- Read: signed-in Studio account only, same gate as /api/workout today.
-- Write: paired worker only, via the security-definer RPC below,
-- authenticated by the agent-bridge fingerprint pairing (app = 'workout',
-- 30-day expiry). No public write path.
-- Run once in the Supabase SQL Editor, after 202612170001_agent_bridge.sql
-- and 20261218171000_workspace_access.sql. Until it runs (and until the
-- first sync), the page falls back to the bundled data.json feed, so
-- nothing blanks.

create table if not exists public.workout_feed (
  id integer primary key check (id = 1),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.workout_feed enable row level security;
revoke all on public.workout_feed from public, anon, authenticated;
grant select (id, payload, updated_at) on public.workout_feed to authenticated;
drop policy if exists studio_workout_feed on public.workout_feed;
create policy studio_workout_feed on public.workout_feed for select to authenticated
  using (exists (select 1 from public.studio_access s
                  where s.user_id = (select auth.uid())));

-- Full-replace sync: the worker sends the complete feed document. The
-- owner is never client-supplied; it is derived from the paired
-- connection matched by token fingerprint, scoped to app = 'workout'.
create or replace function agent_private.workout_sync(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := current_setting('request.headers', true)::jsonb->>'x-agent-token';
  c agent_private.connections;
  feed jsonb := args->'feed';
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token, 'UTF8')), 'hex')
      and app = 'workout' and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;
  if feed is null or jsonb_typeof(feed) <> 'object'
     or jsonb_typeof(feed->'days') <> 'array'
     or jsonb_array_length(feed->'days') > 4
     or (feed ? 'history' and (jsonb_typeof(feed->'history') <> 'array'
         or jsonb_array_length(feed->'history') > 400))
     or octet_length(args::text) > 262144 then
    raise exception 'invalid feed';
  end if;

  insert into public.workout_feed (id, payload, updated_at)
  values (1, feed, now())
  on conflict (id) do update set payload = excluded.payload, updated_at = now();
  return jsonb_build_object('synced', 1, 'owner', c.owner_id);
end $$;
revoke all on function agent_private.workout_sync(jsonb) from public, anon, authenticated;
grant execute on function agent_private.workout_sync(jsonb) to anon;

create or replace function public.workout_sync(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_sync(args)
$$;
revoke all on function public.workout_sync(jsonb) from public, anon, authenticated;
grant execute on function public.workout_sync(jsonb) to anon;
