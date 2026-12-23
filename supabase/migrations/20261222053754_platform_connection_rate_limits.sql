-- Enforce authenticated request budgets at the credential boundary.
-- UTC calendar-day and minute buckets; failed operations still consume budget.
-- No payloads, raw tokens, or additional public table access.
begin;
alter table agent_private.connections add column if not exists last_used timestamptz;
alter table public.entry_connections add column if not exists last_used timestamptz;

alter table agent_private.connections
  add column if not exists request_minute timestamptz,
  add column if not exists request_minute_calls integer not null default 0,
  add column if not exists request_day date,
  add column if not exists request_day_calls integer not null default 0;

alter table public.entry_connections
  add column if not exists request_minute timestamptz,
  add column if not exists request_minute_calls integer not null default 0,
  add column if not exists request_day date,
  add column if not exists request_day_calls integer not null default 0;

alter table public.widget_connections
  add column if not exists request_minute timestamptz,
  add column if not exists request_minute_calls integer not null default 0,
  add column if not exists request_day date,
  add column if not exists request_day_calls integer not null default 0;

grant select(last_used) on public.entry_connections to authenticated;
grant update(request_minute,request_minute_calls,request_day,request_day_calls) on public.widget_connections to service_role;

-- Keep the existing scoped operation bodies, but remove all direct execution
-- grants. Public RPC names and argument signatures stay the same.
do $$
begin
  if to_regprocedure('agent_private.worker_metered_body(text,jsonb)') is null then
    alter function agent_private.worker(text,jsonb) rename to worker_metered_body;
  end if;
  if to_regprocedure('agent_private.add_entry_metered_body(text,jsonb)') is null then
    alter function agent_private.add_entry(text,jsonb) rename to add_entry_metered_body;
  end if;
  if to_regprocedure('agent_private.reminders_sync_metered_body(jsonb)') is null then
    alter function agent_private.reminders_sync(jsonb) rename to reminders_sync_metered_body;
  end if;
  if to_regprocedure('agent_private.workout_sync_metered_body(jsonb)') is null then
    alter function agent_private.workout_sync(jsonb) rename to workout_sync_metered_body;
  end if;
end $$;
revoke all on function agent_private.worker_metered_body(text,jsonb) from public,anon,authenticated,service_role;
revoke all on function agent_private.add_entry_metered_body(text,jsonb) from public,anon,authenticated,service_role;
revoke all on function agent_private.reminders_sync_metered_body(jsonb) from public,anon,authenticated,service_role;
revoke all on function agent_private.workout_sync_metered_body(jsonb) from public,anon,authenticated,service_role;

create or replace function agent_private.retry_seconds(daily boolean)
returns integer language sql stable set search_path = '' as $$
  select greatest(1,ceil(extract(epoch from
    (case when daily then (((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC')
      else date_trunc('minute',now())+interval '1 minute' end - now())))::integer)
$$;
revoke all on function agent_private.retry_seconds(boolean) from public,anon,authenticated;
grant usage on schema agent_private to service_role;
grant execute on function agent_private.retry_seconds(boolean) to service_role;

-- Return error status rather than raising and rolling back the attempt count.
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


create or replace function agent_private.worker(op text,args jsonb)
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
  -- An inner subtransaction rolls back the operation but not its attempted-call
  -- quota. Unexpected errors are deliberately opaque to the client.
  begin
    return agent_private.worker_metered_body(op,args);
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
revoke all on function agent_private.worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function agent_private.worker(text,jsonb) to anon;

create or replace function public.agent_worker(op text,args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.worker(op,args)
$$;
revoke all on function public.agent_worker(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.agent_worker(text,jsonb) to anon;


create or replace function agent_private.reminders_sync(args jsonb)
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
  -- An inner subtransaction rolls back the operation but not its attempted-call
  -- quota. Unexpected errors are deliberately opaque to the client.
  begin
    return agent_private.reminders_sync_metered_body(args);
  exception when raise_exception then
    if sqlerrm in ('unauthorized','action denied') then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm in ('daily limit','daily limit reached') then
      return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
    end if;
    if sqlerrm in ('invalid or stale operation','invalid fields','date required','invalid amount','invalid items','invalid feed') then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  when data_exception or integrity_constraint_violation then
    return agent_private.request_error(400,'invalid or stale operation');
  when others then
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
revoke all on function agent_private.reminders_sync(jsonb) from public,anon,authenticated,service_role;
grant execute on function agent_private.reminders_sync(jsonb) to anon;

create or replace function public.reminders_sync(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.reminders_sync(args)
$$;
revoke all on function public.reminders_sync(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.reminders_sync(jsonb) to anon;


create or replace function agent_private.workout_sync(args jsonb)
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
  -- An inner subtransaction rolls back the operation but not its attempted-call
  -- quota. Unexpected errors are deliberately opaque to the client.
  begin
    return agent_private.workout_sync_metered_body(args);
  exception when raise_exception then
    if sqlerrm in ('unauthorized','action denied') then return agent_private.request_error(403,'scope denied'); end if;
    if sqlerrm in ('daily limit','daily limit reached') then
      return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
    end if;
    if sqlerrm in ('invalid or stale operation','invalid fields','date required','invalid amount','invalid items','invalid feed') then
      return agent_private.request_error(400,'invalid or stale operation');
    end if;
    return agent_private.request_error(500,'unavailable');
  when data_exception or integrity_constraint_violation then
    return agent_private.request_error(400,'invalid or stale operation');
  when others then
    return agent_private.request_error(500,'unavailable');
  end;
end $$;
revoke all on function agent_private.workout_sync(jsonb) from public,anon,authenticated,service_role;
grant execute on function agent_private.workout_sync(jsonb) to anon;

create or replace function public.workout_sync(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_sync(args)
$$;
revoke all on function public.workout_sync(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.workout_sync(jsonb) to anon;


create or replace function agent_private.add_entry(op text,args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c public.entry_connections;
  bucket timestamptz := date_trunc('minute',now());
  today date := (now() at time zone 'UTC')::date;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then
    return agent_private.request_error(401,'unauthorized');
  end if;
  select * into c from public.entry_connections
    where fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now() and owner_id in (select user_id from public.studio_access)
    for update;
  if not found then return agent_private.request_error(401,'unauthorized'); end if;
  if c.request_day=today and c.request_day_calls>=120 then
    return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
  end if;
  if c.request_minute=bucket and c.request_minute_calls>=12 then
    return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
  end if;
  update public.entry_connections set
    request_minute=bucket, request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
    request_day=today, request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
    last_used=now() where id=c.id;
  -- An inner subtransaction rolls back the operation but not its attempted-call
  -- quota. Unexpected errors are deliberately opaque to the client.
  begin
    return agent_private.add_entry_metered_body(op,args);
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
revoke all on function agent_private.add_entry(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function agent_private.add_entry(text,jsonb) to anon;

create or replace function public.add_entry(op text,args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.add_entry(op,args)
$$;
revoke all on function public.add_entry(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.add_entry(text,jsonb) to anon;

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

create or replace function public.olt_widget_read(digest_hex text, widget_kind text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  c public.widget_connections;
  day_key date := (now() at time zone 'America/Los_Angeles')::date;
  hour_key timestamptz := date_trunc('hour',now());
  minute_key timestamptz := date_trunc('minute',now());
  utc_day date := (now() at time zone 'UTC')::date;
  plan record;
  feed jsonb;
  current_day jsonb;
  n_active bigint;
  n_due bigint;
  n_overdue bigint;
  n_ready bigint;
  n_soon bigint;
begin
  if digest_hex is null or digest_hex !~ '^[a-f0-9]{64}$'
     or widget_kind is null or widget_kind not in ('workout','reminders','library','counters') then return null; end if;
  select * into c from public.widget_connections w
    where w.fingerprint = digest_hex and w.expires_at > now()
      and exists (select 1 from public.studio_access s where s.user_id=w.owner_id)
    for update;
  if not found then return null; end if;
  if c.request_day=utc_day and c.request_day_calls>=240 then
    return jsonb_build_object('rate_limited',true,'retry_after',agent_private.retry_seconds(true));
  end if;
  if c.hour_start=hour_key and c.hour_count>=120 then
    return jsonb_build_object('rate_limited',true,'retry_after',greatest(1,ceil(extract(epoch from (hour_key+interval '1 hour'-now())))::integer));
  end if;
  if c.request_minute=minute_key and c.request_minute_calls>=12 then
    return jsonb_build_object('rate_limited',true,'retry_after',agent_private.retry_seconds(false));
  end if;
  update public.widget_connections
    set last_used=now(), hour_start=hour_key,
      request_minute=minute_key, request_minute_calls=case when request_minute=minute_key then request_minute_calls+1 else 1 end,
      request_day=utc_day, request_day_calls=case when request_day=utc_day then request_day_calls+1 else 1 end,
      hour_count=case when c.hour_start=hour_key then c.hour_count+1 else 1 end
    where owner_id=c.owner_id;
  if not(widget_kind=any(c.scopes)) then return null; end if;
  if widget_kind='workout' then
    if not exists (select 1 from public.workout_settings s where s.owner_id=c.owner_id and s.enabled) then
      return jsonb_build_object('kind','workout','date',day_key,'state','disabled');
    end if;
    select left(w.title,100) as title, left(w.plan,320) as plan into plan
      from public.workout_days w where w.owner_id=c.owner_id and w.day=day_key;
    if found then return jsonb_build_object('kind','workout','date',day_key,'state','planned','title',plan.title,'summary',plan.plan,'source','Personal plan'); end if;
    -- The existing web app uses a protected bundled fallback before the
    -- workout_feed migration. Use live feed when its table becomes available.
    if to_regclass('public.workout_feed') is not null then
      execute 'select payload from public.workout_feed where id=1' into feed;
    end if;
    if jsonb_typeof(feed->'days')='array' then
      select d into current_day from jsonb_array_elements(feed->'days') d
        where d->>'date'=day_key::text limit 1;
      if current_day is null and jsonb_typeof(feed->'history')='array' then
        select d into current_day from jsonb_array_elements(feed->'history') d where d->>'date'=day_key::text limit 1;
      end if;
      if current_day is null then return jsonb_build_object('kind','workout','date',day_key,'state','empty'); end if;
      -- Returned only to the service role, normalized before reaching the widget.
      return jsonb_build_object('kind','workout','date',day_key,'state','imported','entry',current_day);
    end if;
    return jsonb_build_object('kind','workout','date',day_key,'state','fallback');
  elsif widget_kind='reminders' then
    select count(*), count(*) filter (where due_date=day_key),
      count(*) filter (where due_date<day_key)
      into n_active,n_due,n_overdue from public.personal_reminders
      where owner_id=c.owner_id and status='active';
    return jsonb_build_object('kind','reminders','date',day_key,'active',n_active,'today',n_due,'overdue',n_overdue);
  elsif widget_kind='counters' then
    return jsonb_build_object('kind','counters','date',day_key,
      'count',(select count(*) from public.daily_counters where owner_id=c.owner_id and day=day_key),
      'items',coalesce((select jsonb_agg(jsonb_build_object('label',left(q.label,60),'person',left(q.person,40),'total',q.total) order by q.person,q.label,q.id)
        from (select id,person,label,total from public.daily_counters where owner_id=c.owner_id and day=day_key order by person,label,id limit 8) q),'[]'::jsonb));
  else
    select count(*) filter (where status='ready'),
      count(*) filter (where status='loan' and deadline<day_key),
      count(*) filter (where status='loan' and deadline between day_key and day_key+3),
      count(*) filter (where status='ready' or deadline<=day_key+3)
      into n_ready,n_overdue,n_soon,n_active
      from public.library_tracker_items where owner_id=c.owner_id;
    return jsonb_build_object('kind','library','date',day_key,'ready',n_ready,'overdue',n_overdue,'soon',n_soon,'attention',n_active);
  end if;
end $$;
create or replace function public.olt_mcp_read(digest_hex text, operation text, skip_rows integer)
returns jsonb language plpgsql security invoker set search_path = '' set statement_timeout = '4s' as $$
declare
  c public.studio_mcp;
  items jsonb;
  today date := (now() at time zone 'UTC')::date;
  bucket timestamptz := date_trunc('minute',now());
begin
  if skip_rows is null or skip_rows not between 0 and 990 or operation is null then return null; end if;
  select * into c from public.studio_mcp
    where fingerprint=digest_hex and expires_at>now() for update;
  if not found then return null; end if;
  if (c.minute_start=bucket and c.minute_calls>=30) or (c.day_start=today and c.day_calls>=300) then
    return jsonb_build_object('status','limited','retry_after',agent_private.retry_seconds(c.day_start=today and c.day_calls>=300));
  end if;
  update public.studio_mcp set last_used=now(),minute_start=bucket,day_start=today,
    minute_calls=case when minute_start=bucket then minute_calls+1 else 1 end,
    day_calls=case when day_start=today then day_calls+1 else 1 end
    where id=c.id;

  if operation='discover' then return jsonb_build_object('scopes',c.scopes); end if;
  if not (operation=any(c.scopes)) then return jsonb_build_object('status','denied'); end if;
  case operation
    when 'shopping' then
      select jsonb_agg(t) into items from (
        select title,checked from public.studio_list where owner_id=c.owner_id
        order by checked,created_at desc,id limit 11 offset skip_rows
      ) t;
    when 'reminders' then
      select jsonb_agg(t) into items from (
        select title,due_date from public.personal_reminders where owner_id=c.owner_id and status='active'
        order by due_date,slug limit 11 offset skip_rows
      ) t;
    when 'rentals' then
      select jsonb_agg(t) into items from (
        select kind,title,date,priority from public.rental_entries where owner_id=c.owner_id
        and kind in ('Maintenance','Reminder') and done=false
        order by date,id limit 11 offset skip_rows
      ) t;
    when 'workouts' then
      select jsonb_agg(t) into items from (
        select day,title,plan from public.workout_days where owner_id=c.owner_id
        order by day desc limit 11 offset skip_rows
      ) t;
    when 'goals' then
      select jsonb_agg(t) into items from (
        select left(k.name,60) as profile,left(g.title,200) as goal,
          (select count(*) from public.goal_logs l where l.goal_id=g.id and l.kid_id=k.id
           and l.date between today-6 and today) as completed_last_7_days
        from public.families f join public.kids k on k.family_id=f.id
        join public.goals g on g.kid_id=k.id where f.user_id=c.owner_id and g.active
        order by k.id,g.id limit 11 offset skip_rows
      ) t;
    when 'history' then
      select jsonb_agg(t) into items from (
        select app,created_at,question,left(answer,4000) as answer,length(answer)>4000 as truncated
        from public.studio_answers where owner_id=c.owner_id
        order by created_at desc,id desc limit 11 offset skip_rows
      ) t;
    else return null;
  end case;
  return jsonb_build_object('items',coalesce(items,'[]'::jsonb));
end $$;
-- Retain executable boundaries explicitly after replacement.
revoke all on function public.olt_widget_read(text,text) from public,anon,authenticated;
grant execute on function public.olt_widget_read(text,text) to service_role;
revoke all on function public.olt_mcp_read(text,text,integer) from public,anon,authenticated;
grant execute on function public.olt_mcp_read(text,text,integer) to service_role;
-- Owner-only current usage snapshot; never return tokens, fingerprints,
-- record contents, or other accounts' connection metadata.
create or replace function agent_private.connection_meter_snapshot()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'UTC')::date;
  bucket timestamptz := date_trunc('minute',now());
  result jsonb;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    or auth.jwt()->>'client_id' is not null then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(to_jsonb(row_data)),'[]'::jsonb) into result from (
    select 'worker' as kind,id,last_used,case when request_day=today then request_day_calls else 0 end as day_calls,
      360 as day_cap,case when request_minute=bucket then request_minute_calls else 0 end as minute_calls,12 as minute_cap
      from agent_private.connections where owner_id=uid
    union all
    select 'entries',id,last_used,case when request_day=today then request_day_calls else 0 end,
      120,case when request_minute=bucket then request_minute_calls else 0 end,12
      from public.entry_connections where owner_id=uid and exists(select 1 from public.studio_access where user_id=uid)
    union all
    select 'widget',owner_id,last_used,case when request_day=today then request_day_calls else 0 end,
      240,case when request_minute=bucket then request_minute_calls else 0 end,12
      from public.widget_connections where owner_id=uid and exists(select 1 from public.studio_access where user_id=uid)
    union all
    select 'mcp',id,last_used,case when day_start=today then day_calls else 0 end,
      300,case when minute_start=bucket then minute_calls else 0 end,30
      from public.studio_mcp where owner_id=uid and exists(select 1 from public.studio_access where user_id=uid)
  ) row_data;
  return result;
end $$;
revoke all on function agent_private.connection_meter_snapshot() from public,anon,authenticated,service_role;
grant execute on function agent_private.connection_meter_snapshot() to authenticated;
create or replace function public.connection_meter_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select agent_private.connection_meter_snapshot()
$$;
revoke all on function public.connection_meter_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.connection_meter_snapshot() to authenticated;
commit;
