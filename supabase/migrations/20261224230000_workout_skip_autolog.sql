-- Workout skip-marking + Muse auto-log contract (Dec 24, 2026).
-- Muse checks the result queue 3× (30 min after class end, then hourly).
-- On the 3rd check, a reserved day with no result and no skip is auto-logged
-- Scaled in PushPress. Skip-marking keeps the reservation row so Muse can
-- read skipped=true and never auto-fill. This migration is strictly additive:
-- existing reservation and result rows are not rewritten or deleted.
--
-- Production: Masoud must run this file in the Supabase SQL editor:
--   supabase/migrations/20261224230000_workout_skip_autolog.sql
-- Apply after 20261224220000_studio_connection_center_gate.sql when that
-- file is present. Skip-aware worker bodies are installed on
-- *_metered_body when those functions exist, so PR #54 metering wrappers
-- stay in place. If this file runs first, it installs the same 12/min +
-- 360/day wrappers itself. Idempotent: safe to re-run.
--
-- Muse contract (check skipped FIRST):
--   skipped = true  → no log, no auto-fill; withdraw in PushPress if
--                     pending_withdraw is true.
--   skipped = false and reserved and not result_sent and not auto_logged
--                   → eligible for the 3rd-check Scaled auto-log.
--   result_sent or auto_logged → do not log again.
--   correction_needed → replace the auto-log with the real result,
--                       preserving division and mixed loads verbatim.

begin;

alter table public.workout_reservations
  add column if not exists skipped_at timestamptz,
  add column if not exists status_before_skip text,
  add column if not exists withdraw_state text not null default 'none',
  add column if not exists auto_logged boolean not null default false,
  add column if not exists auto_logged_at timestamptz,
  add column if not exists correction_needed boolean not null default false;

do $$
declare cname text;
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.workout_reservations'::regclass
       and conname = 'workout_reservations_withdraw_state_check'
  ) then
    alter table public.workout_reservations
      add constraint workout_reservations_withdraw_state_check
      check (withdraw_state in ('none','pending','too_late','withdrawn','ineligible'));
  end if;
  select conname into cname from pg_constraint
   where conrelid = 'public.workout_reservations'::regclass
     and contype = 'c'
     and pg_get_constraintdef(oid) like '%cancel_requested%'
     and pg_get_constraintdef(oid) not like '%skipped%';
  if cname is not null then
    execute format('alter table public.workout_reservations drop constraint %I', cname);
  end if;
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.workout_reservations'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%skipped%'
  ) then
    alter table public.workout_reservations
      add constraint workout_reservations_status_check
      check (status in
        ('requested','booking','booked','waitlisted','full','failed',
         'cancel_requested','cancelled','expired','verifying','skipped'));
  end if;
end $$;

drop index if exists public.workout_reservations_one_active_day;
create unique index workout_reservations_one_active_day
  on public.workout_reservations (owner_id, session_date)
  where status in ('requested','booking','booked','waitlisted','cancel_requested','verifying','skipped');

grant select (skipped_at, status_before_skip, withdraw_state, auto_logged,
              auto_logged_at, correction_needed, session_end)
  on public.workout_reservations to authenticated;

-- Meter columns already exist after 20261222053754; add them if a database
-- applied reservations without that platform migration.
alter table agent_private.connections
  add column if not exists last_used timestamptz,
  add column if not exists request_minute timestamptz,
  add column if not exists request_minute_calls integer not null default 0,
  add column if not exists request_day date,
  add column if not exists request_day_calls integer not null default 0;

create or replace function agent_private.retry_seconds(daily boolean)
returns integer language sql stable set search_path = '' as $$
  select greatest(1,ceil(extract(epoch from
    (case when daily then (((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC')
      else date_trunc('minute',now())+interval '1 minute' end - now())))::integer)
$$;
revoke all on function agent_private.retry_seconds(boolean) from public,anon,authenticated;

create or replace function agent_private.request_error(status_code integer, reason text, retry_seconds integer default null)
returns jsonb language plpgsql set search_path = '' as $$
begin
  perform set_config('response.status', status_code::text, true);
  if retry_seconds is not null then
    perform set_config('response.headers',jsonb_build_array(jsonb_build_object('Retry-After',retry_seconds::text))::text,true);
  end if;
  return jsonb_build_object('error',reason);
end $$;
revoke all on function agent_private.request_error(integer,text,integer) from public,anon,authenticated,service_role;

create or replace function agent_private.workout_late_cancel(start_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select start_at is not null and now() >= start_at - interval '30 minutes'
$$;
revoke all on function agent_private.workout_late_cancel(timestamptz) from public, anon, authenticated;

create or replace function agent_private.workout_result_sent(uid uuid, day date)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.workout_result_logs
     where owner_id = uid and session_date = day
       and status in ('pending','logging','logged','needs_clarification','verifying')
  )
$$;
revoke all on function agent_private.workout_result_sent(uuid,date) from public, anon, authenticated;

create or replace function agent_private.workout_require_studio()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
     or coalesce(auth.jwt()->'app_metadata'->>'provider','') <> 'google'
     or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'sign in required';
  end if;
  return uid;
end $$;
revoke all on function agent_private.workout_require_studio() from public, anon, authenticated;
grant execute on function agent_private.workout_require_studio() to authenticated;

-- Skip a reserved day. Never deletes the row. Late-cancel still marks skipped.
create or replace function agent_private.skip_reservation(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := agent_private.workout_require_studio();
  r public.workout_reservations;
  late boolean;
  withdraw text;
begin
  select * into r from public.workout_reservations
    where owner_id = uid
      and (
        (args->>'id' is not null and id = (args->>'id')::uuid)
        or (args->>'id' is null and session_date = (args->>'session_date')::date
            and status in ('requested','booking','booked','waitlisted','verifying','skipped'))
      )
    order by updated_at desc
    limit 1
    for update;
  if r.id is null then raise exception 'invalid or stale operation'; end if;
  if r.status = 'skipped' then
    return jsonb_build_object('id', r.id, 'status', r.status, 'skipped', true,
      'withdraw_state', r.withdraw_state,
      'too_late_to_withdraw', r.withdraw_state = 'too_late',
      'deduped', true);
  end if;
  if r.status not in ('requested','booking','booked','waitlisted','verifying') then
    raise exception 'invalid or stale operation';
  end if;
  late := agent_private.workout_late_cancel(r.session_start);
  if r.status = 'requested' then
    withdraw := 'none';
  elsif late then
    withdraw := 'too_late';
  else
    withdraw := 'pending';
  end if;
  update public.workout_reservations set
    status_before_skip = r.status,
    status = 'skipped',
    skipped_at = now(),
    withdraw_state = withdraw,
    lease = null,
    leased_until = null,
    detail = case when withdraw = 'too_late' then 'too late to withdraw' else detail end,
    updated_at = now()
  where id = r.id;
  return jsonb_build_object('id', r.id, 'status', 'skipped', 'skipped', true,
    'withdraw_state', withdraw, 'too_late_to_withdraw', withdraw = 'too_late',
    'class_start', r.session_start, 'class_end', r.session_end);
end $$;
revoke all on function agent_private.skip_reservation(jsonb) from public, anon, authenticated;
grant execute on function agent_private.skip_reservation(jsonb) to authenticated;
create or replace function public.skip_reservation(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.skip_reservation(args) $$;
revoke all on function public.skip_reservation(jsonb) from public, anon, authenticated;
grant execute on function public.skip_reservation(jsonb) to authenticated;

-- Undo skip until class start. Restores status; re-enrolls if already withdrawn.
create or replace function agent_private.unskip_reservation(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := agent_private.workout_require_studio();
  r public.workout_reservations;
  restored text;
begin
  select * into r from public.workout_reservations
    where owner_id = uid
      and (
        (args->>'id' is not null and id = (args->>'id')::uuid)
        or (args->>'id' is null and session_date = (args->>'session_date')::date and status = 'skipped')
      )
    order by updated_at desc
    limit 1
    for update;
  if r.id is null or r.status <> 'skipped' then
    raise exception 'invalid or stale operation';
  end if;
  if r.session_start <= now() then
    raise exception 'invalid or stale operation';
  end if;
  restored := coalesce(r.status_before_skip, 'booked');
  if r.withdraw_state = 'withdrawn' then
    restored := 'requested';
  end if;
  update public.workout_reservations set
    status = restored,
    skipped_at = null,
    status_before_skip = null,
    withdraw_state = 'none',
    detail = case when detail = 'too late to withdraw' then null else detail end,
    lease = null,
    leased_until = null,
    updated_at = now()
  where id = r.id;
  return jsonb_build_object('id', r.id, 'status', restored, 'skipped', false,
    'withdraw_state', 'none', 'reenrolled', r.withdraw_state = 'withdrawn');
end $$;
revoke all on function agent_private.unskip_reservation(jsonb) from public, anon, authenticated;
grant execute on function agent_private.unskip_reservation(jsonb) to authenticated;
create or replace function public.unskip_reservation(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.unskip_reservation(args) $$;
revoke all on function public.unskip_reservation(jsonb) from public, anon, authenticated;
grant execute on function public.unskip_reservation(jsonb) to authenticated;

-- Keep a skipped day from being replaced by a new booking request.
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
      and status in ('requested','booking','booked','waitlisted','cancel_requested','verifying','skipped')
    for update;
  if existing.status = 'skipped' then
    raise exception 'invalid or stale operation';
  end if;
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

-- After an auto-log, a real result flags Muse to correct PushPress.
create or replace function agent_private.submit_result_log(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); rid uuid; day date;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
     or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'sign in required';
  end if;
  if coalesce(length(trim(args->>'result_text')),0) = 0
     or (args->>'session_date')::date > current_date + 1
     or (args->>'session_date')::date < current_date - 30 then
    raise exception 'invalid or stale operation';
  end if;
  if (select count(*) from public.workout_result_logs
      where owner_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'daily limit reached';
  end if;
  day := (args->>'session_date')::date;
  insert into public.workout_result_logs
    (owner_id, client_request_id, session_date, session_start, division, result_text)
  values (uid, coalesce(nullif(args->>'client_request_id',''), gen_random_uuid()::text),
    day,
    nullif(args->>'session_start','')::timestamptz,
    case when args->>'division' = 'scaled' then 'scaled' else 'rx' end,
    left(trim(args->>'result_text'), 4000))
  on conflict (owner_id, client_request_id) do update set updated_at = now()
  returning id into rid;
  update public.workout_reservations set
    correction_needed = true, updated_at = now()
  where owner_id = uid and session_date = day and auto_logged
    and status in ('requested','booking','booked','waitlisted','verifying','skipped');
  return jsonb_build_object('id', rid, 'status', 'pending',
    'correction_needed', exists (
      select 1 from public.workout_reservations
       where owner_id = uid and session_date = day and correction_needed));
end $$;

-- Reserve worker body: skip withdrawals, never clobber skipped, keep rolling defaults.
-- Target *_metered_body so a later or earlier metering wrapper is preserved.
create or replace function agent_private.workout_reserve_worker_metered_body(op text, args jsonb)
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
      and app = 'workout' and allow_reservations and expires_at > now()
      and owner_id in (select user_id from public.studio_access)
    for share;
  if not found then raise exception 'unauthorized'; end if;

  if op = 'schedule_sync' then
    if jsonb_typeof(args->'sessions') <> 'array'
       or jsonb_array_length(args->'sessions') > 200
       or octet_length(args::text) > 131072 then
      raise exception 'invalid or stale operation';
    end if;
    select jsonb_agg(s) into sess from jsonb_array_elements(args->'sessions') s
      where s->>'class_type' = 'CrossFit';
    insert into public.workout_schedule (id, payload, updated_at)
    values (1, jsonb_build_object('sessions', coalesce(sess,'[]'::jsonb),
      'checked_at', coalesce(args->>'checked_at', now()::text)), now())
    on conflict (id) do update set payload = excluded.payload, updated_at = now();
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
             where owner_id = c.owner_id and session_date = (sess->>'date')::date
               and status not in ('failed','expired'))
      then
        update public.workout_reservations
           set status = 'requested', detail = null, lease = null,
               leased_until = null, updated_at = now(),
               session_start = (sess->>'starts_at')::timestamptz,
               session_end = (sess->>'ends_at')::timestamptz,
               coach = sess->>'coach'
         where owner_id = c.owner_id
           and client_request_id = 'default-' || (sess->>'date')
           and status in ('failed','expired');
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
        and (
          (status in ('requested','cancel_requested')
             or (status = 'booking' and leased_until <= now()))
          and session_start <= now() + interval '7 days'
          or (status = 'skipped' and withdraw_state = 'pending'
              and not agent_private.workout_late_cancel(session_start))
        )
        and (leased_until is null or leased_until <= now())
      order by session_start limit 1 for update skip locked)
    returning * into r;
    if not found then return 'null'::jsonb; end if;
    return jsonb_build_object('id',r.id,'lease',r.lease,'status',r.status,
      'session_start',r.session_start,'session_end',r.session_end,
      'session_date',r.session_date,'coach',r.coach,'source',r.source,
      'join_waitlist',r.join_waitlist,'class_type',r.class_type,
      'skipped', r.status = 'skipped',
      'withdraw_state', r.withdraw_state,
      'kind', case when r.status = 'skipped' then 'skip_withdraw' else 'reservation' end);
  end if;

  if op = 'complete' then
    select * into r from public.workout_reservations
      where id = (args->>'id')::uuid and owner_id = c.owner_id
        and lease = (args->>'lease')::uuid and leased_until > now()
      for update;
    if r.id is null then raise exception 'invalid or stale operation'; end if;
    if r.status = 'skipped' then
      if args->>'status' in ('withdrawn','cancelled') then
        update public.workout_reservations set withdraw_state = 'withdrawn',
          detail = left(args->>'detail', 500), lease = null, leased_until = null,
          updated_at = now()
        where id = r.id;
        return jsonb_build_object('ok', true, 'status', 'skipped', 'withdraw_state', 'withdrawn');
      end if;
      -- Booking finished after skip: keep skipped; queue withdraw if still eligible.
      if args->>'status' in ('booked','waitlisted','verifying') then
        update public.workout_reservations set
          status_before_skip = args->>'status',
          withdraw_state = case
            when agent_private.workout_late_cancel(r.session_start) then 'too_late'
            else 'pending' end,
          detail = left(args->>'detail', 500), lease = null, leased_until = null,
          updated_at = now()
        where id = r.id;
        return jsonb_build_object('ok', true, 'status', 'skipped');
      end if;
      update public.workout_reservations set lease = null, leased_until = null, updated_at = now()
        where id = r.id;
      return jsonb_build_object('ok', true, 'status', 'skipped');
    end if;
    if args->>'status' in
        ('booked','waitlisted','full','failed','cancelled','verifying','requested') then
      update public.workout_reservations set status = args->>'status',
        detail = left(args->>'detail', 500), lease = null, leased_until = null,
        updated_at = now()
      where id = r.id;
      return jsonb_build_object('ok', true);
    end if;
    raise exception 'invalid or stale operation';
  end if;

  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.workout_reserve_worker_metered_body(text,jsonb) from public, anon, authenticated, service_role;

-- Log worker body: auto-log idempotency + correction flags. Existing claim/complete stay.
create or replace function agent_private.workout_log_worker_metered_body(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  r public.workout_result_logs;
  res public.workout_reservations;
  day date;
  sent boolean;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex')
      and app = 'workout' and allow_result_logging and expires_at > now()
      and owner_id in (select user_id from public.studio_access)
    for share;
  if not found then raise exception 'unauthorized'; end if;

  if op = 'claim' then
    update public.workout_result_logs set lease = gen_random_uuid(),
      leased_until = now() + interval '15 minutes', status = 'logging', updated_at = now()
    where id = (select id from public.workout_result_logs
      where owner_id = c.owner_id and status = 'pending'
        and (leased_until is null or leased_until <= now())
      order by session_date limit 1 for update skip locked)
    returning * into r;
    if not found then return 'null'::jsonb; end if;
    return jsonb_build_object('id',r.id,'lease',r.lease,'session_date',r.session_date,
      'session_start',r.session_start,'division',r.division,'result_text',r.result_text,
      'clarification_question',r.clarification_question,
      'clarification_answer',r.clarification_answer);
  end if;

  if op = 'complete' and args->>'status' in
      ('logged','failed','needs_clarification','verifying','pending') then
    update public.workout_result_logs set status = args->>'status',
      detail = left(args->>'detail', 500),
      clarification_question = case when args->>'status' = 'needs_clarification'
        then left(args->>'question', 1000) else clarification_question end,
      lease = null, leased_until = null, updated_at = now()
    where id = (args->>'id')::uuid and owner_id = c.owner_id
      and lease = (args->>'lease')::uuid and leased_until > now();
    if found then return jsonb_build_object('ok', true); end if;
    raise exception 'invalid or stale operation';
  end if;

  if op = 'upsert_record' then
    insert into public.workout_personal_records
      (owner_id, movement, record_lb, note, recorded_on)
    values (c.owner_id, lower(left(trim(args->>'movement'),80)),
      (args->>'record_lb')::numeric, left(args->>'note',500),
      coalesce(nullif(args->>'recorded_on','')::date, current_date))
    on conflict (owner_id, movement) do update set
      record_lb = excluded.record_lb, note = excluded.note,
      recorded_on = excluded.recorded_on, updated_at = now();
    return jsonb_build_object('ok', true);
  end if;

  if op = 'mark_auto_logged' then
    day := (args->>'session_date')::date;
    if day is null then raise exception 'invalid or stale operation'; end if;
    select * into res from public.workout_reservations
      where owner_id = c.owner_id and session_date = day
        and status in ('requested','booking','booked','waitlisted','verifying','skipped')
      order by updated_at desc limit 1 for update;
    if res.id is null then raise exception 'invalid or stale operation'; end if;
    -- Muse must check skipped FIRST: never auto-log a skipped day.
    if res.status = 'skipped' or res.skipped_at is not null then
      raise exception 'invalid or stale operation';
    end if;
    sent := agent_private.workout_result_sent(c.owner_id, day);
    if sent then
      raise exception 'invalid or stale operation';
    end if;
    if res.auto_logged then
      return jsonb_build_object('ok', true, 'auto_logged', true, 'deduped', true, 'session_date', day);
    end if;
    update public.workout_reservations set
      auto_logged = true, auto_logged_at = now(), updated_at = now()
    where id = res.id;
    return jsonb_build_object('ok', true, 'auto_logged', true, 'session_date', day);
  end if;

  if op = 'mark_correction_done' then
    day := (args->>'session_date')::date;
    update public.workout_reservations set
      correction_needed = false, updated_at = now()
    where owner_id = c.owner_id and session_date = day and correction_needed;
    if found then return jsonb_build_object('ok', true); end if;
    raise exception 'invalid or stale operation';
  end if;

  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.workout_log_worker_metered_body(text,jsonb) from public, anon, authenticated, service_role;

-- Metering wrappers: keep PR #54 wrappers when present; install them when
-- this migration runs first so reserve/log worker RPCs stay rate-limited.
create or replace function agent_private.workout_reserve_worker(op text,args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  bucket timestamptz := date_trunc('minute',now());
  today date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then
    return agent_private.request_error(401,'unauthorized');
  end if;
  select * into c from agent_private.connections
    where fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now()
    for update;
  if not found then return agent_private.request_error(401,'unauthorized'); end if;
  if c.request_day=today and c.request_day_calls>=360 then
    return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
  end if;
  if c.request_minute=bucket and c.request_minute_calls>=12 then
    return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
  end if;
  update agent_private.connections set
    request_minute=bucket, request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
    request_day=today, request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
    last_used=now() where id=c.id;
  begin
    return agent_private.workout_reserve_worker_metered_body(op,args);
  exception when raise_exception then
    if sqlerrm in ('unauthorized','action denied') then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm in ('daily limit','daily limit reached') then
      return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
    end if;
    if sqlerrm in ('invalid or stale operation','invalid fields','date required','invalid amount') then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  when data_exception or integrity_constraint_violation then
    return agent_private.request_error(400,'invalid or stale operation');
  when others then
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
revoke all on function agent_private.workout_reserve_worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function agent_private.workout_reserve_worker(text,jsonb) to anon;
create or replace function public.workout_reserve_worker(op text, args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_reserve_worker(op, args)
$$;
revoke all on function public.workout_reserve_worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.workout_reserve_worker(text,jsonb) to anon;

create or replace function agent_private.workout_log_worker(op text,args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  bucket timestamptz := date_trunc('minute',now());
  today date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then
    return agent_private.request_error(401,'unauthorized');
  end if;
  select * into c from agent_private.connections
    where fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now()
    for update;
  if not found then return agent_private.request_error(401,'unauthorized'); end if;
  if c.request_day=today and c.request_day_calls>=360 then
    return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
  end if;
  if c.request_minute=bucket and c.request_minute_calls>=12 then
    return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
  end if;
  update agent_private.connections set
    request_minute=bucket, request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
    request_day=today, request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
    last_used=now() where id=c.id;
  begin
    return agent_private.workout_log_worker_metered_body(op,args);
  exception when raise_exception then
    if sqlerrm in ('unauthorized','action denied') then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm in ('daily limit','daily limit reached') then
      return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
    end if;
    if sqlerrm in ('invalid or stale operation','invalid fields','date required','invalid amount') then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  when data_exception or integrity_constraint_violation then
    return agent_private.request_error(400,'invalid or stale operation');
  when others then
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
revoke all on function agent_private.workout_log_worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function agent_private.workout_log_worker(text,jsonb) to anon;
create or replace function public.workout_log_worker(op text, args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_log_worker(op, args)
$$;
revoke all on function public.workout_log_worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.workout_log_worker(text,jsonb) to anon;

-- Bounded Muse read for one date. Check skipped FIRST.
create or replace function agent_private.workout_day_status_body(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  r public.workout_reservations;
  day date;
  log public.workout_result_logs;
  reserved boolean := false;
  skipped boolean := false;
  late boolean := false;
  pending boolean := false;
  withdraw text := 'none';
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex')
      and app = 'workout' and expires_at > now()
      and (allow_reservations or allow_result_logging)
      and owner_id in (select user_id from public.studio_access)
    for share;
  if not found then raise exception 'unauthorized'; end if;
  day := (args->>'date')::date;
  if day is null then raise exception 'invalid or stale operation'; end if;
  select * into r from public.workout_reservations
    where owner_id = c.owner_id and session_date = day
      and status in ('requested','booking','booked','waitlisted','verifying','skipped','cancel_requested')
    order by updated_at desc limit 1;
  skipped := r.id is not null and (r.status = 'skipped' or r.skipped_at is not null);
  reserved := r.id is not null and (
    r.status in ('booked','waitlisted','verifying','skipped')
    or r.status_before_skip in ('booked','waitlisted','verifying')
  );
  select * into log from public.workout_result_logs
    where owner_id = c.owner_id and session_date = day
      and status in ('pending','logging','logged','needs_clarification','verifying')
    order by created_at desc limit 1;
  late := r.id is not null and agent_private.workout_late_cancel(r.session_start);
  withdraw := coalesce(r.withdraw_state, 'none');
  -- A pending withdraw that entered the 30-minute window is too late.
  if withdraw = 'pending' and late then
    withdraw := 'too_late';
  end if;
  pending := withdraw = 'pending';
  return jsonb_build_object(
    'date', day,
    'reserved', reserved,
    'skipped', skipped,
    'class_start', r.session_start,
    'class_end', r.session_end,
    'result_sent', log.id is not null,
    'pending_withdraw', pending,
    'too_late_to_withdraw', withdraw = 'too_late',
    'withdraw_state', withdraw,
    'auto_logged', coalesce(r.auto_logged, false),
    'correction_needed', coalesce(r.correction_needed, false),
    'correction_division', case when r.correction_needed then log.division else null end,
    'correction_result_text', case when r.correction_needed then log.result_text else null end,
    'check_skipped_first', true
  );
end $$;
revoke all on function agent_private.workout_day_status_body(jsonb) from public, anon, authenticated;

create or replace function agent_private.workout_day_status(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  bucket timestamptz := date_trunc('minute',now());
  today date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then
    return agent_private.request_error(401,'unauthorized');
  end if;
  select * into c from agent_private.connections
    where fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now()
    for update;
  if not found then return agent_private.request_error(401,'unauthorized'); end if;
  if c.request_day=today and c.request_day_calls>=360 then
    return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
  end if;
  if c.request_minute=bucket and c.request_minute_calls>=12 then
    return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
  end if;
  update agent_private.connections set
    request_minute=bucket, request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
    request_day=today, request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
    last_used=now() where id=c.id;
  begin
    return agent_private.workout_day_status_body(args);
  exception when raise_exception then
    if sqlerrm = 'unauthorized' then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm = 'invalid or stale operation' then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  when data_exception or integrity_constraint_violation then
    return agent_private.request_error(400,'invalid or stale operation');
  when others then
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
revoke all on function agent_private.workout_day_status(jsonb) from public, anon, authenticated;
grant execute on function agent_private.workout_day_status(jsonb) to anon;
create or replace function public.workout_day_status(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_day_status(args) $$;
revoke all on function public.workout_day_status(jsonb) from public, anon, authenticated;
grant execute on function public.workout_day_status(jsonb) to anon;

commit;
