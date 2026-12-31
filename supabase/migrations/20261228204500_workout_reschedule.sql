-- Keep one active reservation per day. The replacement cannot be claimed until withdrawal succeeds.
alter table public.workout_reservations
  add column if not exists late_cancel_accepted boolean not null default false,
  drop constraint if exists workout_reservations_status_check;
alter table public.workout_reservations add constraint workout_reservations_status_check
  check (status in ('requested','booking','booked','waitlisted','full','failed',
    'cancel_requested','cancelled','expired','verifying','skipped','awaiting_cancel'));
create unique index if not exists workout_one_waiting_change
  on public.workout_reservations(owner_id,session_date) where status='awaiting_cancel';

CREATE OR REPLACE FUNCTION agent_private.request_reservation(args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := auth.uid();
  sess jsonb;
  existing public.workout_reservations;
  rid uuid;
  target_status text := 'requested';
  prior public.workout_reservations;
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
  -- Serialize app submissions including the first request for an empty day.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select * into prior from public.workout_reservations
    where owner_id=uid and client_request_id=args->>'client_request_id';
  if found then
    if prior.session_start <> (sess->>'starts_at')::timestamptz then
      raise exception 'invalid or stale operation';
    end if;
    return jsonb_build_object('id',prior.id,'status',prior.status,'deduped',true);
  end if;
  select * into existing from public.workout_reservations
    where owner_id = uid and session_date = (sess->>'date')::date
      and status in ('requested','booking','booked','waitlisted','cancel_requested','verifying','skipped')
    for update;
  if existing.status in ('skipped','booking') then
    raise exception 'invalid or stale operation';
  end if;
  if existing.status='cancel_requested' then
    select * into prior from public.workout_reservations
      where owner_id=uid and session_date=existing.session_date and status='awaiting_cancel' for update;
    if prior.session_start=(sess->>'starts_at')::timestamptz then
      return jsonb_build_object('id',prior.id,'status',prior.status,'deduped',true);
    end if;
    if prior.id is null or existing.session_start=(sess->>'starts_at')::timestamptz then
      raise exception 'invalid or stale operation';
    end if;
    update public.workout_reservations set status='cancelled', updated_at=now() where id=prior.id;
    target_status := 'awaiting_cancel';
  elsif existing.session_start=(sess->>'starts_at')::timestamptz then
    return jsonb_build_object('id',existing.id,'status',existing.status,'deduped',true);
  elsif existing.status='requested' then
    update public.workout_reservations set status='cancelled',updated_at=now() where id=existing.id;
  elsif existing.id is not null then
    target_status := 'awaiting_cancel';
    update public.workout_reservations set status='cancel_requested',detail=null,updated_at=now()
      where id=existing.id;
  end if;
  if target_status='awaiting_cancel' and agent_private.workout_late_cancel(existing.session_start)
    and not coalesce((args->>'accept_late_cancel')::boolean,false) then
    raise exception 'late cancellation confirmation required';
  end if;
  if (select count(*) from public.workout_reservations
      where owner_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'daily limit reached';
  end if;
  insert into public.workout_reservations
    (owner_id, client_request_id, session_start, session_end, session_date, class_type, coach, source, join_waitlist,status,late_cancel_accepted)
  values (uid, coalesce(nullif(args->>'client_request_id',''), gen_random_uuid()::text),
    (sess->>'starts_at')::timestamptz, (sess->>'ends_at')::timestamptz,
    (sess->>'date')::date, 'CrossFit', sess->>'coach', 'user',
    coalesce((args->>'join_waitlist')::boolean, true),target_status,
    target_status='awaiting_cancel' and agent_private.workout_late_cancel(existing.session_start))
  returning id into rid;
  return jsonb_build_object('id', rid, 'status', target_status);
end $function$
;

CREATE OR REPLACE FUNCTION agent_private.workout_reserve_worker_metered_body(op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    -- A queued change may reach the fee window before the worker wakes up.
    for r in select old.* from public.workout_reservations old
      join public.workout_reservations target using(owner_id,session_date)
      where old.owner_id=c.owner_id and old.status='cancel_requested'
        and (old.leased_until is null or old.leased_until<=now()) and target.status='awaiting_cancel'
        and (target.session_start<=now() or
          (not target.late_cancel_accepted and agent_private.workout_late_cancel(old.session_start)))
      for update of old skip locked
    loop
      update public.workout_reservations set status='verifying', lease=null, leased_until=null, updated_at=now(),
        detail='Change stopped. Check the original booking and any late fee in PushPress.'
        where id=r.id;
      update public.workout_reservations set status='failed', updated_at=now()
        where owner_id=r.owner_id and session_date=r.session_date and status='awaiting_cancel';
    end loop;
    update public.workout_reservations set status='expired', updated_at=now()
      where owner_id = c.owner_id and status in ('requested','booking')
        and session_start <= now();
    update public.workout_reservations set lease = gen_random_uuid(),
      leased_until = now() + interval '15 minutes',
      detail = case when status='cancel_requested' then 'Cancellation claimed by worker' else detail end,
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
      order by (status='cancel_requested') desc, session_start limit 1 for update skip locked)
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
    if r.status='cancel_requested' and exists (
      select 1 from public.workout_reservations where owner_id=r.owner_id
        and session_date=r.session_date and status='awaiting_cancel') then
      if args->>'status' is null or args->>'status' not in
        ('booked','waitlisted','full','failed','cancelled','verifying','requested') then
        raise exception 'invalid or stale operation';
      end if;
      -- Only a confirmed cancellation releases the new booking, in this transaction.
      update public.workout_reservations set
        status=case when args->>'status'='cancelled' then 'cancelled' else 'verifying' end,
        lease=null, leased_until=null, updated_at=now(),
        detail=case when args->>'status'<>'cancelled' then
          'Cancellation unconfirmed. Check PushPress before trying again.' end
        where id=r.id;
      update public.workout_reservations set
        status=case when args->>'status'='cancelled' and session_start>now()
          then 'requested' else 'failed' end, updated_at=now()
        where owner_id=r.owner_id and session_date=r.session_date and status='awaiting_cancel';
      return jsonb_build_object('ok',true,'claim_again',args->>'status'='cancelled');
    end if;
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
end $function$
;

