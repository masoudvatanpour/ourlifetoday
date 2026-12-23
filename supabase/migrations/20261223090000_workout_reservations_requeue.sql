-- Reserve cadence fix (Dec 23, 2026): once-daily 7 AM processing.
-- 1. Defaults revive failed/expired default rows (Dec 30 was completed
--    'failed' when claimed before its 1-week window opened).
-- 2. Claim only returns sessions starting within 7 days (window open),
--    and reclaims booking rows whose 15-minute lease expired.
-- 3. complete accepts 'requested' to requeue a not-yet-open session
--    instead of failing it. Idempotent: safe to run twice.
begin;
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
             where owner_id = c.owner_id and session_date = (sess->>'date')::date
               and status not in ('failed','expired'))
      then
        -- Revive a failed/expired default (e.g. claimed before its
        -- booking window opened) instead of inserting a duplicate.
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
        and (status in ('requested','cancel_requested')
             or (status = 'booking' and leased_until <= now()))
        and session_start <= now() + interval '7 days'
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
      ('booked','waitlisted','full','failed','cancelled','verifying','requested') then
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
commit;
