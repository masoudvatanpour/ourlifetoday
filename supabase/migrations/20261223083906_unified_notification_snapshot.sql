-- Notification read projection. No new credential, provider, background push or copied inbox.
-- Apply after workout_feed, library_tracker and platform connection metering.
begin;

create table if not exists agent_private.workout_notification_reads (
  owner_id uuid not null references auth.users(id) on delete cascade,
  notification_id text not null check (notification_id ~ '^(personal|gym):[0-9]{4}-[0-9]{2}-[0-9]{2}:[a-f0-9]{64}$'),
  day date not null,
  primary key (owner_id,notification_id)
);
alter table agent_private.workout_notification_reads enable row level security;
revoke all on agent_private.workout_notification_reads from public,anon,authenticated,service_role;
create index if not exists personal_reminders_notification_open on public.personal_reminders(owner_id,due_date) where status='active';
create index if not exists rental_entries_notification_open on public.rental_entries(owner_id,date) where kind='Reminder' and not done;

-- Only a current, enabled, owner-authorized plan yields a notification.
-- Imported plans are shown only for a fresh live feed and Studio members.
-- Derive date on the server; join date strings to legitimate calendar days.
create or replace function agent_private.notification_workouts(p_owner uuid, p_today date)
returns table(notification_id text, day date) language sql stable security invoker set search_path='' as $$
  with enabled as (
    select 1 from public.workout_settings where owner_id=p_owner and enabled
  ), personal as (
    select w.day, 'personal:'||w.day::text||':'||
      encode(sha256(convert_to(jsonb_build_array(w.title,w.plan)::text,'UTF8')),'hex') as nid
    from public.workout_days w where owner_id=p_owner and w.day between p_today and p_today+365
      and exists(select 1 from enabled)
  ), imported as (
    select distinct on (d.day) d.day, 'gym:'||d.day::text||':'||
      encode(sha256(convert_to(jsonb_build_object('summary',coalesce(item->'summary','""'::jsonb),'parts',item->'parts')::text,'UTF8')),'hex') as nid
    from public.workout_feed f
    cross join lateral jsonb_array_elements(case when jsonb_typeof(f.payload->'days')='array' then f.payload->'days' else '[]'::jsonb end) as entry(item)
    join lateral (select p_today+offsets.i as day from generate_series(0,365) as offsets(i)
      where (p_today+offsets.i)::text=item->>'date') d on true
    where f.id=1 and f.updated_at>=now()-interval '24 hours'
      and jsonb_typeof(item->'parts')='array' and item->'parts' <> '[]'::jsonb
      and exists(select 1 from enabled)
      and exists(select 1 from public.studio_access where user_id=p_owner)
      and not exists(select 1 from personal p where p.day=d.day)
    order by d.day,nid
  )
  select nid, personal.day from personal union all select nid, imported.day from imported
$$;
revoke all on function agent_private.notification_workouts(uuid,date) from public,anon,authenticated,service_role;

create or replace function agent_private.notification_payload(p_owner uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  with clock as (select (now() at time zone 'America/Los_Angeles')::date as today),
  status as (
    select exists(select 1 from public.workout_settings where owner_id=p_owner and enabled) as training,
      exists(select 1 from public.studio_access where user_id=p_owner) as studio,
      exists(select 1 from public.workout_feed where id=1 and updated_at>=now()-interval '24 hours'
        and jsonb_typeof(payload->'days')='array') as feed_current
  ), items as (
    select 'reminders'::text as app,slug::text as id,left(title,200) as title,due_date,'/parent/reminders'::text as href
    from public.personal_reminders where owner_id=p_owner and status='active'
    union all select 'rentals',e.id::text,left(e.title,200),e.date,'/rentals/reminders'
    from public.rental_entries e where e.owner_id=p_owner and not e.done and e.kind='Reminder'
    union all select 'family',encode(sha256(convert_to(s.id::text,'UTF8')),'hex'),'School reminder',s.date,'/parent/school'
    from public.school_items s join public.families f on f.id=s.family_id where f.user_id=p_owner and not s.done and not s.repeats_weekly
    union all select 'library',id::text,'Library item needs attention',deadline,'/library'
    from public.library_tracker_items,clock where owner_id=p_owner and (status='ready' or deadline<=today+3)
    union all select 'workouts',w.notification_id,'New workout',w.day,'/workout/?day='||w.day::text
    from clock cross join lateral agent_private.notification_workouts(p_owner,today) w
    where not exists(select 1 from agent_private.workout_notification_reads where owner_id=p_owner and notification_id=w.notification_id)
  ), ranked as (
    select i.*, (app in ('workouts','library') or due_date is null or due_date<=today) as needs_attention,
      case when app='workouts' then 'new' when due_date<today then 'overdue'
        when due_date=today then 'due_today' when app='library' then 'pending'
        when due_date is null then 'pending' else 'upcoming' end as status
    from items i cross join clock
  ), sources as (
    select * from (values ('reminders'),('rentals'),('family'),('workouts'),('library')) as app_names(app)
  ), stats as (
    select s.app, case when s.app='workouts' and not status.training then 'not_configured'
      when s.app='workouts' and status.studio and not status.feed_current then 'import_unavailable'
      else 'available' end as state,
      count(r.id) as open_count, count(r.id) filter(where r.needs_attention) as attention_count
    from sources s cross join status left join ranked r on r.app=s.app
    group by s.app,status.training,status.studio,status.feed_current
  ), first_page as (
    select * from ranked order by needs_attention desc,due_date asc nulls last,app,id limit 50
  )
  select jsonb_build_object('schema_version',3,'generated_at',now(),'local_date',(select today from clock),
    'partial',(select training and studio and not feed_current from status),
    'apps',(select jsonb_agg(to_jsonb(s) order by app) from stats s),
    'notification_count',(select count(*) from ranked),
    'attention_count',(select count(*) from ranked where needs_attention),
    'items',coalesce((select jsonb_agg(to_jsonb(f) order by needs_attention desc,due_date asc nulls last,app,id) from first_page f),'[]'::jsonb),
    'truncated',(select count(*)>50 from ranked))
$$;
revoke all on function agent_private.notification_payload(uuid) from public,anon,authenticated,service_role;

create or replace function agent_private.my_notification_snapshot()
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='4s' as $$
declare owner uuid := auth.uid();
begin
  if owner is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
      or auth.jwt()->>'client_id' is not null then raise insufficient_privilege; end if;
  return agent_private.notification_payload(owner);
end $$;
revoke all on function agent_private.my_notification_snapshot() from public,anon,authenticated,service_role;
grant execute on function agent_private.my_notification_snapshot() to authenticated;
create or replace function public.notification_snapshot()
returns jsonb language sql stable security invoker set search_path='' as $$ select agent_private.my_notification_snapshot() $$;
revoke all on function public.notification_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.notification_snapshot() to authenticated;

create or replace function agent_private.acknowledge_workout_notification(p_id text)
returns void language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare owner uuid := auth.uid(); selected_day date; today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if owner is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    or auth.jwt()->>'client_id' is not null or p_id is null or p_id !~ '^(personal|gym):[0-9]{4}-[0-9]{2}-[0-9]{2}:[a-f0-9]{64}$' then raise insufficient_privilege; end if;
  select day into selected_day from agent_private.notification_workouts(owner,today) where notification_id=p_id;
  if selected_day is null then raise exception 'Workout changed or unavailable'; end if;
  insert into agent_private.workout_notification_reads(owner_id,notification_id,day)
    values(owner,p_id,selected_day) on conflict do nothing;
  delete from agent_private.workout_notification_reads where owner_id=owner and day<today-30;
end $$;
revoke all on function agent_private.acknowledge_workout_notification(text) from public,anon,authenticated,service_role;
grant execute on function agent_private.acknowledge_workout_notification(text) to authenticated;
create or replace function public.acknowledge_workout_notification(p_id text)
returns void language sql security invoker set search_path='' as $$ select agent_private.acknowledge_workout_notification(p_id) $$;
revoke all on function public.acknowledge_workout_notification(text) from public,anon,authenticated,service_role;
grant execute on function public.acknowledge_workout_notification(text) to authenticated;

-- Existing hosted MCP connection is the only external read boundary. The new
-- permission is explicit at pairing; existing scopes/tokens are unchanged.
-- Its projection intentionally omits titles, IDs, record links, workout plans,
-- library details, benefits, and child/tenant information.
-- Independent MCP clients keep their existing UUID, label, fingerprint, expiry and request counters.
-- Change only the primary key; retain owner FK, unique existing UUID/fingerprint and owner RLS.
do $$ begin
  if exists(select 1 from pg_constraint where conrelid='public.studio_mcp'::regclass
    and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (owner_id)') then
    alter table public.studio_mcp drop constraint studio_mcp_pkey;
    alter table public.studio_mcp add constraint studio_mcp_pkey primary key(id);
  end if;
end $$;
create index if not exists studio_mcp_owner_idx on public.studio_mcp(owner_id);
alter table public.studio_mcp drop constraint if exists studio_mcp_scopes_check;
alter table public.studio_mcp add constraint studio_mcp_scopes_check
  check (cardinality(scopes) between 1 and 7 and scopes <@ array['shopping','reminders','rentals','workouts','goals','history','notifications'] and array_position(scopes,null) is null);

create or replace function agent_private.mcp_notification_summary(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='4s' as $$
declare snapshot jsonb;
begin
  if not exists(select 1 from public.studio_access where user_id=p_owner) then return null; end if;
  snapshot:=agent_private.notification_payload(p_owner);
  return (snapshot-'items')||jsonb_build_object('items',
    coalesce((select jsonb_agg(jsonb_build_object('app',item->'app','due_date',item->'due_date','status',item->'status','needs_attention',item->'needs_attention'))
      from jsonb_array_elements(snapshot->'items') as rows(item)),'[]'::jsonb));
end $$;
revoke all on function agent_private.mcp_notification_summary(uuid) from public,anon,authenticated,service_role;
grant execute on function agent_private.mcp_notification_summary(uuid) to service_role;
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
    when 'notifications' then
      if skip_rows<>0 then return jsonb_build_object('status','denied'); end if;
      return jsonb_build_object('items',jsonb_build_array(agent_private.mcp_notification_summary(c.owner_id)));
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
revoke all on function public.olt_mcp_read(text,text,integer) from public,anon,authenticated;
grant execute on function public.olt_mcp_read(text,text,integer) to service_role;
commit;
