-- Keep agent_private outside the Data API's exposed schemas.
create schema agent_private;
revoke all on schema agent_private from public, anon, authenticated;
grant usage on schema agent_private to anon, authenticated;

create table agent_private.connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  app text not null check (app in ('directory','workout')),
  agent text not null check (agent in ('codex','muse')),
  fingerprint text unique not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  allow_actions boolean not null,
  expires_at timestamptz not null default now() + interval '30 days',
  unique (owner_id, app, agent)
);
alter table agent_private.connections enable row level security;
revoke all on agent_private.connections from public, anon, authenticated;

create table public.agent_requests (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references agent_private.connections on delete cascade,
  owner_id uuid not null references auth.users on delete cascade,
  app text not null,
  agent text not null,
  created_at timestamptz not null default now(),
  question text check (length(question) <= 1000 and btrim(question) <> ''),
  context text check (octet_length(context) <= 4096),
  lease uuid,
  leased_until timestamptz,
  answer text check (length(answer) <= 4000 and btrim(answer) <> ''),
  action text,
  decision text check (decision in ('accepted','declined')),
  check (question is not null or (answer is not null and action is not null))
);
create index agent_inbox on public.agent_requests (owner_id, app, agent, created_at desc);
create index agent_queue on public.agent_requests (connection_id, created_at);
alter table public.agent_requests enable row level security;
revoke all on public.agent_requests from public, anon, authenticated;
grant select (id, app, agent, created_at, question, answer, action, decision)
  on public.agent_requests to authenticated;
create policy own_inbox on public.agent_requests for select to authenticated
  using (owner_id = (select auth.uid()) and created_at > now() - interval '30 days');

-- Survive disconnect/reconnect. The upsert serializes the quota check per
-- Supabase account, across apps, agents and both directions of traffic.
create table agent_private.usage (
  owner_id uuid primary key references auth.users on delete cascade,
  day date not null,
  submissions integer not null
);
alter table agent_private.usage enable row level security;
revoke all on agent_private.usage from public, anon, authenticated;

create function agent_private.budget(uid uuid) returns void
language plpgsql set search_path = '' as $$
begin
  insert into agent_private.usage as u values (uid, (now() at time zone 'UTC')::date, 1)
  on conflict (owner_id) do update set
    day = excluded.day, submissions = case when u.day = excluded.day then u.submissions + 1 else 1 end
  where u.day <> excluded.day or u.submissions < 30;
  if not found then raise exception 'daily limit reached'; end if;
  delete from public.agent_requests where owner_id = uid and created_at <= now() - interval '30 days';
end $$;
revoke all on function agent_private.budget from public, anon, authenticated;

create function agent_private.account(op text, target text, assistant text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c agent_private.connections;
  rid uuid;
begin
  if uid is null or uid is distinct from (args->>'account')::uuid
     or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    raise exception 'sign in required';
  end if;
  if op = 'connect' then
    if args->>'fingerprint' is null or args->>'fingerprint' !~ '^[a-f0-9]{64}$' then
      raise exception 'invalid fingerprint';
    end if;
    insert into agent_private.connections(owner_id, app, agent, fingerprint, allow_actions)
      values (uid, target, assistant, args->>'fingerprint', coalesce((args->>'actions')::boolean,false));
    return 'true';
  end if;

  select * into c from agent_private.connections
    where owner_id = uid and app = target and agent = assistant for share;
  if op = 'status' then
    return jsonb_build_object('id', c.id, 'expires', c.expires_at, 'actions', c.allow_actions,
      'active', coalesce(c.expires_at > now(),false));
  end if;
  if c.id is null or c.id is distinct from (args->>'connection')::uuid then
    raise exception 'connection changed';
  end if;
  if op = 'disconnect' then
    delete from agent_private.connections where id = c.id;
    return 'true';
  end if;
  if c.expires_at <= now() then raise exception 'expired'; end if;
  if op = 'ask' and args->>'question' is not null then
    perform agent_private.budget(uid);
    insert into public.agent_requests(connection_id, owner_id, app, agent, question, context)
      values (c.id, uid, target, assistant, args->>'question', args->>'context') returning id into rid;
    return to_jsonb(rid);
  elsif op = 'decide' and args->>'decision' in ('accepted','declined') then
    update public.agent_requests set decision = args->>'decision'
      where id = (args->>'id')::uuid and connection_id = c.id and action is not null
        and decision is null and created_at > now() - interval '24 hours';
    if found then return 'true'; end if;
  end if;
  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.account from public, anon, authenticated;
grant execute on function agent_private.account to authenticated;

create function public.agent_account(op text, target text, assistant text, args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.account(op, target, assistant, args)
$$;
revoke all on function public.agent_account from public, anon, authenticated;
grant execute on function public.agent_account to authenticated;

-- A worker never supplies an owner, app or recipient. The header is a bearer
-- credential. Only its SHA-256 fingerprint is registered.
create function agent_private.worker(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := current_setting('request.headers',true)::jsonb->>'x-agent-token';
  c agent_private.connections;
  job public.agent_requests;
  capability text := args->>'action';
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;

  if op = 'claim' then
    update public.agent_requests set lease = gen_random_uuid(), leased_until = now() + interval '5 minutes'
    where id = (select id from public.agent_requests
      where connection_id = c.id and answer is null and created_at > now() - interval '24 hours'
        and (leased_until is null or leased_until <= now())
      order by created_at limit 1 for update skip locked)
    returning * into job;
    if not found then return 'null'; end if;
    return jsonb_build_object('id',job.id,'lease',job.lease,'app',c.app,'agent',c.agent,
      'question',job.question,'context',job.context,'actions',c.allow_actions);
  end if;

  if capability is not null and not (c.allow_actions and (
      (c.app = 'directory' and capability in ('open_workout','open_goals')) or
      (c.app = 'workout' and capability in ('show_today','show_tomorrow','show_history'))
    )) then raise exception 'action denied'; end if;

  if op = 'reply' and args->>'answer' is not null then
    update public.agent_requests set answer = args->>'answer', action = capability,
      lease = null, leased_until = null
      where connection_id = c.id and id = (args->>'id')::uuid and lease = (args->>'lease')::uuid
        and leased_until > now() and answer is null and created_at > now() - interval '24 hours';
    if found then return 'true'; end if;
  elsif op = 'suggest' and capability is not null then
    perform agent_private.budget(c.owner_id);
    insert into public.agent_requests(connection_id, owner_id, app, agent, answer, action)
      values (c.id,c.owner_id,c.app,c.agent,args->>'answer',capability) returning * into job;
    return to_jsonb(job.id);
  elsif op = 'receipt' then
    select * into job from public.agent_requests where connection_id = c.id
      and id = (args->>'id')::uuid and action is not null;
    if found then return to_jsonb(coalesce(job.decision,
      case when job.created_at <= now() - interval '24 hours' then 'expired' else 'pending' end)); end if;
  end if;
  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.worker from public, anon, authenticated;
grant execute on function agent_private.worker to anon;

create function public.agent_worker(op text, args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.worker(op, args)
$$;
revoke all on function public.agent_worker from public, anon, authenticated;
grant execute on function public.agent_worker to anon;
