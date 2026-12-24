-- Widget workout rollover: after today's result is sent/logged, or one hour
-- after the reserved class ends (default 1:30 PM PT, Sat 10:30 AM), the
-- widget shows the next workout day (Sunday/Saturday -> Monday) labeled
-- Tomorrow/Monday instead of Today's stale workout. Idempotent: replaces
-- olt_widget_read with the rate-limited version plus target-date logic;
-- existing data untouched, bounded API/rate limits unchanged.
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
  target_day date;
  day_label text := 'Today';
  rollover boolean := false;
  reserved_end timestamptz;
  rollover_at timestamptz;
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
    -- Rollover: once today's workout is done (result sent/logged) or the
    -- reserved class ended an hour ago, show the next workout day instead.
    -- Sundays are rest days, so Sunday (and Saturday after class) -> Monday.
    target_day := day_key;
    if extract(isodow from day_key) = 7 then
      target_day := day_key + 1; day_label := 'Monday';
    else
      if to_regclass('public.workout_result_logs') is not null then
        execute 'select exists (select 1 from public.workout_result_logs where owner_id=$1 and session_date=$2 and status in (''pending'',''logging'',''logged'',''needs_clarification'',''verifying''))'
          into rollover using c.owner_id, day_key;
      end if;
      if not rollover then
        if to_regclass('public.workout_reservations') is not null then
          execute 'select max(session_end) from public.workout_reservations where owner_id=$1 and session_date=$2 and status in (''booked'',''waitlisted'')'
            into reserved_end using c.owner_id, day_key;
        end if;
        rollover_at := coalesce(reserved_end + interval '60 minutes',
          (day_key + case when extract(isodow from day_key) = 6 then time '10:30' else time '13:30' end)
            at time zone 'America/Los_Angeles');
        rollover := now() >= rollover_at;
      end if;
      if rollover then
        if extract(isodow from day_key) = 6 then
          target_day := day_key + 2; day_label := 'Monday';
        else
          target_day := day_key + 1; day_label := 'Tomorrow';
        end if;
      end if;
    end if;
    if not exists (select 1 from public.workout_settings s where s.owner_id=c.owner_id and s.enabled) then
      return jsonb_build_object('kind','workout','date',target_day,'day_label',day_label,'state','disabled');
    end if;
    select left(w.title,100) as title, left(w.plan,320) as plan into plan
      from public.workout_days w where w.owner_id=c.owner_id and w.day=target_day;
    if found then return jsonb_build_object('kind','workout','date',target_day,'day_label',day_label,'state','planned','title',plan.title,'summary',plan.plan,'source','Personal plan'); end if;
    -- The existing web app uses a protected bundled fallback before the
    -- workout_feed migration. Use live feed when its table becomes available.
    if to_regclass('public.workout_feed') is not null then
      execute 'select payload from public.workout_feed where id=1' into feed;
    end if;
    if jsonb_typeof(feed->'days')='array' then
      select d into current_day from jsonb_array_elements(feed->'days') d
        where d->>'date'=target_day::text limit 1;
      if current_day is null and jsonb_typeof(feed->'history')='array' then
        select d into current_day from jsonb_array_elements(feed->'history') d where d->>'date'=target_day::text limit 1;
      end if;
      if current_day is null then return jsonb_build_object('kind','workout','date',target_day,'day_label',day_label,'state','empty'); end if;
      -- Returned only to the service role, normalized before reaching the widget.
      return jsonb_build_object('kind','workout','date',target_day,'day_label',day_label,'state','imported','entry',current_day);
    end if;
    return jsonb_build_object('kind','workout','date',target_day,'day_label',day_label,'state','fallback');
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
revoke all on function public.olt_widget_read(text,text) from public,anon,authenticated;
grant execute on function public.olt_widget_read(text,text) to service_role;
