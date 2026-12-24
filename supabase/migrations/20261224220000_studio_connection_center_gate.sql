-- Connection Center and Ask/sync workers are Studio-only.
-- Pairing, inventory and worker writes require Google Studio membership.
-- Revoking studio_access also drops that owner's live connection rows.
-- Idempotent: safe to re-run after the earlier agent, rate-limit and workout migrations.

begin;

create or replace function agent_private.account(op text, target text, assistant text, args jsonb)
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
  if (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google'
     or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'studio access required';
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
      'active', coalesce(c.expires_at > now(),false), 'lastUsed',c.last_used);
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

create or replace function agent_private.workout_sync_metered_body(args jsonb)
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
  if not exists (select 1 from public.studio_access s where s.user_id = c.owner_id) then
    raise exception 'unauthorized';
  end if;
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
revoke all on function agent_private.workout_sync_metered_body(jsonb) from public,anon,authenticated,service_role;

create or replace function agent_private.reminders_sync_metered_body(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := current_setting('request.headers', true)::jsonb->>'x-agent-token';
  c agent_private.connections;
  items jsonb := args->'items';
  n integer;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token, 'UTF8')), 'hex')
      and app = 'reminders' and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;
  if not exists (select 1 from public.studio_access s where s.user_id = c.owner_id) then
    raise exception 'unauthorized';
  end if;
  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 100 then
    raise exception 'invalid items';
  end if;

  delete from public.reminders r
   where r.owner_id = c.owner_id
     and not exists (select 1 from jsonb_array_elements(items) i where i->>'slug' = r.slug);

  insert into public.reminders
    (owner_id, slug, title, state, detail, status, attention, due_date, sort_order, updated_at)
  select c.owner_id, i->>'slug', i->>'title', coalesce(i->>'state', ''),
         coalesce(i->>'detail', ''), coalesce(i->>'status', 'active'),
         coalesce(i->>'attention', 'upcoming'),
         nullif(i->>'due_date', '')::date,
         coalesce((i->>'sort_order')::integer, 0), now()
    from jsonb_array_elements(items) i
  on conflict (owner_id, slug) do update set
    title = excluded.title, state = excluded.state, detail = excluded.detail,
    status = excluded.status, attention = excluded.attention,
    due_date = excluded.due_date, sort_order = excluded.sort_order,
    updated_at = now();
  get diagnostics n = row_count;
  return jsonb_build_object('synced', n);
end $$;
revoke all on function agent_private.reminders_sync_metered_body(jsonb) from public,anon,authenticated,service_role;

do $$
begin
  if to_regprocedure('agent_private.workout_reserve_worker_metered_body(text,jsonb)') is null then
    alter function agent_private.workout_reserve_worker(text,jsonb) rename to workout_reserve_worker_metered_body;
  end if;
  if to_regprocedure('agent_private.workout_log_worker_metered_body(text,jsonb)') is null then
    alter function agent_private.workout_log_worker(text,jsonb) rename to workout_log_worker_metered_body;
  end if;
end $$;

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
      and app = 'workout' and allow_reservations and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;
  if not exists (select 1 from public.studio_access s where s.user_id = c.owner_id) then
    raise exception 'unauthorized';
  end if;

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
revoke all on function agent_private.workout_reserve_worker_metered_body(text,jsonb) from public,anon,authenticated,service_role;

create or replace function agent_private.workout_log_worker_metered_body(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  r public.workout_result_logs;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex')
      and app = 'workout' and allow_result_logging and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;
  if not exists (select 1 from public.studio_access s where s.user_id = c.owner_id) then
    raise exception 'unauthorized';
  end if;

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

  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.workout_log_worker_metered_body(text,jsonb) from public,anon,authenticated,service_role;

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

create or replace function agent_private.revoke_studio_connections()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from agent_private.connections where owner_id = old.user_id;
  delete from public.widget_connections where owner_id = old.user_id;
  delete from public.entry_connections where owner_id = old.user_id;
  return old;
end $$;
revoke all on function agent_private.revoke_studio_connections() from public,anon,authenticated,service_role;

drop trigger if exists studio_access_revoke_connections on public.studio_access;
create trigger studio_access_revoke_connections
  after delete on public.studio_access
  for each row execute function agent_private.revoke_studio_connections();

delete from agent_private.connections c
  where not exists (select 1 from public.studio_access s where s.user_id = c.owner_id);
delete from public.widget_connections w
  where not exists (select 1 from public.studio_access s where s.user_id = w.owner_id);
delete from public.entry_connections e
  where not exists (select 1 from public.studio_access s where s.user_id = e.owner_id);

commit;
