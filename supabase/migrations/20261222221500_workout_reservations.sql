-- Workout Reserve: CrossFit-only class reservation requests.
-- The app never holds PushPress credentials. A paired Muse worker
-- (app='workout', allow_reservations) captures the CrossFit schedule,
-- generates rolling default enrollments (weekday 11:30 AM, Saturday
-- 8:30 AM America/Los_Angeles), claims requests, books in PushPress,
-- and reports booked/waitlisted/failed back here.
-- Running this migration is the owner's consent step: it enables
-- allow_reservations only for the existing Muse workout pairing.
-- Idempotent: safe to re-run.

begin;

alter table agent_private.connections
  add column if not exists allow_reservations boolean not null default false;
update agent_private.connections set allow_reservations = true
  where app = 'workout' and agent = 'muse';

create table if not exists public.workout_schedule (
  id integer primary key check (id = 1),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.workout_schedule enable row level security;
revoke all on public.workout_schedule from public, anon, authenticated;
grant select (id, payload, updated_at) on public.workout_schedule to authenticated;
drop policy if exists studio_workout_schedule on public.workout_schedule;
create policy studio_workout_schedule on public.workout_schedule for select to authenticated
  using (exists (select 1 from public.studio_access s where s.user_id = (select auth.uid())));

create table if not exists public.workout_reservations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  client_request_id text not null,
  session_start timestamptz not null,
  session_end timestamptz not null,
  session_date date not null,
  class_type text not null default 'CrossFit' check (class_type = 'CrossFit'),
  coach text,
  source text not null check (source in ('default','user')),
  join_waitlist boolean not null default true,
  status text not null default 'requested' check (status in
    ('requested','booking','booked','waitlisted','full','failed',
     'cancel_requested','cancelled','expired','verifying')),
  detail text check (detail is null or length(detail) <= 500),
  lease uuid,
  leased_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, client_request_id)
);
-- One active enrollment per owner per day: changing a day replaces it.
create unique index if not exists workout_reservations_one_active_day
  on public.workout_reservations (owner_id, session_date)
  where status in ('requested','booking','booked','waitlisted','cancel_requested','verifying');
create index if not exists workout_reservations_queue
  on public.workout_reservations (status, session_start);
alter table public.workout_reservations enable row level security;
revoke all on public.workout_reservations from public, anon, authenticated;
grant select (id, owner_id, client_request_id, session_start, session_end, session_date,
              class_type, coach, source, join_waitlist, status, detail, created_at, updated_at)
  on public.workout_reservations to authenticated;
drop policy if exists own_workout_reservations on public.workout_reservations;
create policy own_workout_reservations on public.workout_reservations for select to authenticated
  using (owner_id = (select auth.uid())
         and exists (select 1 from public.studio_access s where s.user_id = (select auth.uid())));

-- Authenticated user requests/changes/cancels. Session must exist in the
-- captured CrossFit-only schedule snapshot and be in the future.
create or replace function agent_private.request_reservation(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sess jsonb;
  existing public.workout_reservations;
  rid uuid;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
     or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'sign in required';
  end if;
  select value into sess from public.workout_schedule w,
    jsonb_array_elements(w.payload->'sessions') value
    where w.id = 1 and value->>'starts_at' = args->>'starts_at'
      and value->>'class_type' = 'CrossFit' limit 1;
  if sess is null or (sess->>'starts_at')::timestamptz <= now() then
    raise exception 'invalid or stale operation';
  end if;
  if (select count(*) from public.workout_reservations
      where owner_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'daily limit reached';
  end if;
  select * into existing from public.workout_reservations
    where owner_id = uid and session_date = (sess->>'date')::date
      and status in ('requested','booking','booked','waitlisted','cancel_requested','verifying')
    for update;
  if existing.id is not null and existing.session_start = (sess->>'starts_at')::timestamptz then
    return jsonb_build_object('id', existing.id, 'status', existing.status, 'deduped', true);
  end if;
  if existing.id is not null then
    update public.workout_reservations set
      status = case when existing.status in ('booked','waitlisted','booking','verifying')
                    then 'cancel_requested' else 'cancelled' end,
      detail = 'Replaced by a different time chosen in the app', updated_at = now()
      where id = existing.id;
  end if;
  insert into public.workout_reservations
    (owner_id, client_request_id, session_start, session_end, session_date, class_type, coach, source, join_waitlist)
  values (uid, coalesce(nullif(args->>'client_request_id',''), gen_random_uuid()::text),
    (sess->>'starts_at')::timestamptz, (sess->>'ends_at')::timestamptz,
    (sess->>'date')::date, 'CrossFit', sess->>'coach', 'user',
    coalesce((args->>'join_waitlist')::boolean, true))
  on conflict (owner_id, client_request_id) do update set updated_at = now()
  returning id into rid;
  return jsonb_build_object('id', rid, 'status', 'requested');
end $$;
revoke all on function agent_private.request_reservation(jsonb) from public, anon, authenticated;
grant execute on function agent_private.request_reservation(jsonb) to authenticated;
create or replace function public.request_reservation(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.request_reservation(args) $$;
revoke all on function public.request_reservation(jsonb) from public, anon, authenticated;
grant execute on function public.request_reservation(jsonb) to authenticated;

create or replace function agent_private.cancel_reservation(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.workout_reservations;
begin
  if uid is null or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'sign in required';
  end if;
  select * into r from public.workout_reservations
    where id = (args->>'id')::uuid and owner_id = uid for update;
  if r.id is null then raise exception 'invalid or stale operation'; end if;
  if r.status in ('requested','full','failed') then
    update public.workout_reservations set status='cancelled', updated_at=now() where id=r.id;
    return jsonb_build_object('id',r.id,'status','cancelled');
  elsif r.status in ('booked','waitlisted','booking','verifying') then
    update public.workout_reservations set status='cancel_requested', updated_at=now() where id=r.id;
    return jsonb_build_object('id',r.id,'status','cancel_requested');
  end if;
  return jsonb_build_object('id',r.id,'status',r.status);
end $$;
revoke all on function agent_private.cancel_reservation(jsonb) from public, anon, authenticated;
grant execute on function agent_private.cancel_reservation(jsonb) to authenticated;
create or replace function public.cancel_reservation(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.cancel_reservation(args) $$;
revoke all on function public.cancel_reservation(jsonb) from public, anon, authenticated;
grant execute on function public.cancel_reservation(jsonb) to authenticated;

-- Worker: schedule capture + rolling defaults + claim/complete.
create or replace function agent_private.workout_reserve_worker(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  r public.workout_reservations;
  sess jsonb;
  created integer := 0;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex')
      and app = 'workout' and allow_reservations and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;

  if op = 'schedule_sync' then
    if jsonb_typeof(args->'sessions') <> 'array'
       or jsonb_array_length(args->'sessions') > 200
       or octet_length(args::text) > 131072 then
      raise exception 'invalid or stale operation';
    end if;
    -- CrossFit only, enforced server-side regardless of client filtering.
    select jsonb_agg(s) into sess from jsonb_array_elements(args->'sessions') s
      where s->>'class_type' = 'CrossFit';
    insert into public.workout_schedule (id, payload, updated_at)
    values (1, jsonb_build_object('sessions', coalesce(sess,'[]'::jsonb),
      'checked_at', coalesce(args->>'checked_at', now()::text)), now())
    on conflict (id) do update set payload = excluded.payload, updated_at = now();
    -- Rolling defaults: weekday 11:30, Saturday 8:30 (session local_time
    -- is America/Los_Angeles wall time captured by the worker). Only when
    -- that exact class exists; never substitute. Skip dates the owner
    -- already touched (any row that date) so changes/cancels stick.
    for sess in select value from jsonb_array_elements(coalesce(
        (select payload->'sessions' from public.workout_schedule where id=1),'[]'::jsonb))
    loop
      if (sess->>'starts_at')::timestamptz > now()
         and (sess->>'starts_at')::timestamptz < now() + interval '8 days'
         and ((extract(isodow from (sess->>'date')::date) between 1 and 5
               and sess->>'local_time' = '11:30')
           or (extract(isodow from (sess->>'date')::date) = 6
               and sess->>'local_time' = '08:30'))
         and not exists (select 1 from public.workout_reservations
             where owner_id = c.owner_id and session_date = (sess->>'date')::date)
      then
        insert into public.workout_reservations
          (owner_id, client_request_id, session_start, session_end, session_date, class_type, coach, source, join_waitlist)
        values (c.owner_id, 'default-' || (sess->>'date'), (sess->>'starts_at')::timestamptz,
          (sess->>'ends_at')::timestamptz, (sess->>'date')::date, 'CrossFit', sess->>'coach', 'default', true)
        on conflict do nothing;
        created := created + 1;
      end if;
    end loop;
    return jsonb_build_object('synced', 1, 'defaults_created', created);
  end if;

  if op = 'claim' then
    update public.workout_reservations set status='expired', updated_at=now()
      where owner_id = c.owner_id and status in ('requested','booking')
        and session_start <= now();
    update public.workout_reservations set lease = gen_random_uuid(),
      leased_until = now() + interval '15 minutes',
      status = case when status='requested' then 'booking' else status end,
      updated_at = now()
    where id = (select id from public.workout_reservations
      where owner_id = c.owner_id
        and status in ('requested','cancel_requested')
        and (leased_until is null or leased_until <= now())
      order by session_start limit 1 for update skip locked)
    returning * into r;
    if not found then return 'null'::jsonb; end if;
    return jsonb_build_object('id',r.id,'lease',r.lease,'status',r.status,
      'session_start',r.session_start,'session_end',r.session_end,
      'session_date',r.session_date,'coach',r.coach,'source',r.source,
      'join_waitlist',r.join_waitlist,'class_type',r.class_type);
  end if;

  if op = 'complete' and args->>'status' in
      ('booked','waitlisted','full','failed','cancelled','verifying') then
    update public.workout_reservations set status = args->>'status',
      detail = left(args->>'detail', 500), lease = null, leased_until = null,
      updated_at = now()
    where id = (args->>'id')::uuid and owner_id = c.owner_id
      and lease = (args->>'lease')::uuid and leased_until > now();
    if found then return jsonb_build_object('ok', true); end if;
    raise exception 'invalid or stale operation';
  end if;

  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.workout_reserve_worker(text,jsonb) from public, anon, authenticated;
grant execute on function agent_private.workout_reserve_worker(text,jsonb) to anon;
create or replace function public.workout_reserve_worker(op text, args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_reserve_worker(op, args) $$;
revoke all on function public.workout_reserve_worker(text,jsonb) from public, anon, authenticated;
grant execute on function public.workout_reserve_worker(text,jsonb) to anon;

commit;
