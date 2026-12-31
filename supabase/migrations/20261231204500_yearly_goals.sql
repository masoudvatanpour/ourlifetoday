-- Private account-owned yearly goals (OKR-style). Additive and safe to run once.
-- Apply after existing Our Life Today migrations. No personal titles in this file.

create table public.yearly_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 120),
  icon text check (icon is null or (icon = btrim(icon) and char_length(icon) between 1 and 16)),
  area text not null check (area = btrim(area) and char_length(area) between 1 and 40),
  year integer not null default 2027 check (year between 2000 and 2100),
  cadence text not null check (cadence in ('yearly', 'quarterly', 'monthly', 'weekly')),
  period_target integer not null check (period_target between 1 and 1000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index yearly_goals_owner_year_idx on public.yearly_goals (owner_id, year, archived_at, area, title);
alter table public.yearly_goals enable row level security;
revoke all on public.yearly_goals from public, anon, authenticated;
grant select (id, title, icon, area, year, cadence, period_target, archived_at, created_at, updated_at),
  insert (title, icon, area, year, cadence, period_target),
  update (title, icon, area, year, cadence, period_target, archived_at, updated_at),
  delete on public.yearly_goals to authenticated;
create policy yearly_goals_owner on public.yearly_goals for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table public.yearly_goal_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.yearly_goals(id) on delete cascade,
  logged_on date not null check (logged_on between date '2000-01-01' and date '2100-12-31'),
  note text check (note is null or (note = btrim(note) and char_length(note) between 1 and 200)),
  created_at timestamptz not null default now()
);
create index yearly_goal_logs_goal_day_idx on public.yearly_goal_logs (goal_id, logged_on, created_at);
create index yearly_goal_logs_owner_idx on public.yearly_goal_logs (owner_id, logged_on);
alter table public.yearly_goal_logs enable row level security;
revoke all on public.yearly_goal_logs from public, anon, authenticated;
grant select (id, goal_id, logged_on, note, created_at),
  insert (goal_id, logged_on, note),
  delete on public.yearly_goal_logs to authenticated;
create policy yearly_goal_logs_owner on public.yearly_goal_logs for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create function public.yearly_goal_log_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  goal_owner uuid;
  goal_year integer;
  today_pt date := (now() at time zone 'America/Los_Angeles')::date;
begin
  select owner_id, year into goal_owner, goal_year from public.yearly_goals where id = new.goal_id;
  if not found then
    raise exception 'Goal unavailable' using errcode = 'P0002';
  end if;
  if goal_owner is distinct from (select auth.uid()) then
    raise exception 'Goal unavailable' using errcode = 'P0002';
  end if;
  if new.logged_on < make_date(goal_year, 1, 1) or new.logged_on > make_date(goal_year, 12, 31) then
    raise exception 'Log date must fall in the goal year' using errcode = '22023';
  end if;
  if new.logged_on > today_pt then
    raise exception 'Log date cannot be in the future' using errcode = '22023';
  end if;
  new.owner_id := goal_owner;
  return new;
end;
$$;
create trigger yearly_goal_logs_guard
  before insert on public.yearly_goal_logs
  for each row execute function public.yearly_goal_log_guard();

-- Atomic +1 log. Security invoker uses RLS. Never a read/overwrite pair.
create function public.log_yearly_goal(p_goal_id uuid, p_logged_on date, p_note text default null)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  rid uuid;
  gid uuid;
  logged date;
  saved_note text;
  created timestamptz;
  cleaned text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if p_goal_id is null or p_logged_on is null then
    raise exception 'Goal and date are required' using errcode = '22023';
  end if;
  if cleaned is not null and char_length(cleaned) > 200 then
    raise exception 'Note is too long' using errcode = '22023';
  end if;
  insert into public.yearly_goal_logs (goal_id, logged_on, note)
    values (p_goal_id, p_logged_on, cleaned)
    returning id, goal_id, logged_on, note, created_at
    into rid, gid, logged, saved_note, created;
  return jsonb_build_object(
    'id', rid, 'goal_id', gid, 'logged_on', logged,
    'note', saved_note, 'created_at', created
  );
end;
$$;

create function public.undo_yearly_goal_log(p_log_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  removed uuid;
begin
  delete from public.yearly_goal_logs where id = p_log_id returning id into removed;
  if removed is null then
    raise exception 'Log unavailable' using errcode = 'P0002';
  end if;
  return removed;
end;
$$;

revoke all on function public.yearly_goal_log_guard() from public, anon, authenticated;
revoke all on function public.log_yearly_goal(uuid, date, text) from public, anon, authenticated;
revoke all on function public.undo_yearly_goal_log(uuid) from public, anon, authenticated;
grant execute on function public.log_yearly_goal(uuid, date, text) to authenticated;
grant execute on function public.undo_yearly_goal_log(uuid) to authenticated;

-- Optional read-only widget scope. Existing tokens keep their current scopes.
do $$
begin
  if to_regclass('public.widget_connections') is not null then
    alter table public.widget_connections drop constraint if exists widget_connections_scopes_check;
    alter table public.widget_connections add constraint widget_connections_scopes_check
      check (cardinality(scopes) between 1 and 5 and array_position(scopes, null) is null
        and scopes <@ array['workout', 'reminders', 'library', 'counters', 'yearly_goals']::text[]);
  end if;
end $$;

-- Keep the current workout-rollover widget reader and add a bounded yearly-goals projection.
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
  goal_year integer;
begin
  if digest_hex is null or digest_hex !~ '^[a-f0-9]{64}$'
     or widget_kind is null or widget_kind not in ('workout','reminders','library','counters','yearly_goals') then return null; end if;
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
  elsif widget_kind='yearly_goals' then
    -- Return bounded goal fields only. The layout layer derives yearly totals and pace.
    goal_year := greatest(2027, extract(year from day_key)::integer);
    return jsonb_build_object(
      'kind','yearly_goals',
      'date',day_key,
      'year',goal_year,
      'count',(select count(*) from public.yearly_goals g where g.owner_id=c.owner_id and g.year=goal_year and g.archived_at is null),
      'items',coalesce((
        select jsonb_agg(jsonb_build_object(
          'id',q.id,
          'title',left(q.title,60),
          'icon',q.icon,
          'year',q.year,
          'cadence',q.cadence,
          'period_target',q.period_target,
          'done',q.done
        ) order by q.title,q.id)
        from (
          select g.id,g.title,g.icon,g.year,g.cadence,g.period_target,
            (select count(*) from public.yearly_goal_logs l
              where l.goal_id=g.id
                and l.logged_on>=make_date(goal_year,1,1)
                and l.logged_on<=make_date(goal_year,12,31))::integer as done
          from public.yearly_goals g
          where g.owner_id=c.owner_id and g.year=goal_year and g.archived_at is null
          order by g.title,g.id
          limit 12
        ) q
      ),'[]'::jsonb)
    );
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

-- Allow Studio managers to assign the new read-only widget scope.
create or replace function agent_private.managed_connections(operation text, member uuid, options jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  manager boolean;
  category text := options->>'kind';
  permissions text[];
  fp text := options->>'fingerprint';
  offer agent_private.connection_offers;
  ref uuid := (options->>'id')::uuid;
begin
  if actor is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google'
     or auth.jwt()->>'client_id' is not null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
  then raise exception 'Google account required'; end if;
  select studio_role = 'owner' into manager from public.studio_access where user_id = actor;
  if manager is null or (not manager and actor is distinct from member)
     or (not manager and operation not in ('list', 'activate'))
     or not exists (select from public.studio_access where user_id = member and studio_role = 'builder' for update)
  then raise exception 'Access denied'; end if;
  if operation = 'assign' and manager then
    permissions := array(select distinct jsonb_array_elements_text(options->'scopes'));
    if not (case category
      when 'entries' then permissions <@ array['reminders', 'goals', 'rentals']
      when 'mcp' then permissions <@ array['shopping', 'reminders', 'rentals', 'workouts', 'goals', 'history']
      when 'widget' then permissions <@ array['workout', 'reminders', 'library', 'counters', 'yearly_goals']
      when 'worker' then cardinality(permissions) = 1 and permissions <@ array['muse', 'codex']
      else false end) then raise exception 'Invalid scope'; end if;
    delete from agent_private.connection_offers where recipient = member and until_at <= now();
    if category in ('widget', 'mcp') and exists (
      select from agent_private.connection_offers where recipient = member and kind = category
      union all select from public.widget_connections where owner_id = member and category = 'widget'
      union all select from public.studio_mcp where owner_id = member and category = 'mcp'
    ) then raise exception 'Already assigned'; end if;
    if category = 'worker' and exists (
      select from agent_private.connections where owner_id = member and app = 'directory' and agent = permissions[1]
      union all select from agent_private.connection_offers where recipient = member and kind = 'worker' and scopes = permissions
    ) then raise exception 'Already assigned'; end if;
    insert into agent_private.connection_offers (recipient, issuer, kind, label, scopes)
      values (member, actor, category, btrim(options->>'label'), permissions);
  elsif operation = 'activate' and not manager then
    select * into offer from agent_private.connection_offers
      where recipient = actor and id = ref and until_at > now() for update;
    if not found or fp is null or fp !~ '^[a-f0-9]{64}$'
       or (options - 'id' - 'fingerprint') <> '{}'::jsonb then raise exception 'Invalid activation'; end if;
    if offer.kind = 'entries' then
      if 'rentals' = any (offer.scopes) and not exists (select from public.rental_owners where owner_id = actor)
        then raise exception 'Initialize rental portfolio first'; end if;
      insert into public.entry_connections (owner_id, label, scopes, fingerprint) values (actor, offer.label, offer.scopes, fp);
    elsif offer.kind = 'mcp' then
      insert into public.studio_mcp (owner_id, label, scopes, fingerprint) values (actor, offer.label, offer.scopes, fp);
    elsif offer.kind = 'widget' then
      insert into public.widget_connections (owner_id, scopes, fingerprint) values (actor, offer.scopes, fp);
    elsif offer.kind = 'worker' then
      insert into agent_private.connections (owner_id, app, agent, fingerprint, allow_actions)
        values (actor, 'directory', offer.scopes[1], fp, false);
    end if;
    delete from agent_private.connection_offers where id = ref;
  elsif operation = 'revoke' and manager then
    if options->>'pending' = 'true' then
      delete from agent_private.connection_offers where recipient = member and id = ref;
    elsif category = 'entries' then
      delete from public.entry_connections where owner_id = member and id = ref;
    elsif category = 'widget' then
      delete from public.widget_connections where owner_id = member and owner_id = ref and expires_at = (options->>'expires')::timestamptz;
    elsif category = 'mcp' then
      delete from public.studio_mcp where owner_id = member and id = ref;
    elsif category = 'worker' then
      delete from agent_private.connections where owner_id = member and id = ref;
    else raise exception 'Unknown connection'; end if;
    if not found then raise exception 'Connection changed'; end if;
  elsif operation is distinct from 'list' then raise exception 'Invalid operation';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(item) order by item.kind, item.label), '[]'::jsonb)
    from (
      select id, kind, label, scopes, until_at as expires, true as pending from agent_private.connection_offers
        where recipient = member and until_at > now()
      union all select id, 'entries', label, scopes, expires_at, false from public.entry_connections where owner_id = member
      union all select id, 'mcp', label, scopes, expires_at, false from public.studio_mcp where owner_id = member
      union all select owner_id, 'widget', 'iPhone widgets', scopes, expires_at, false from public.widget_connections where owner_id = member
      union all select id, 'worker', initcap(agent), array[app], expires_at, false from agent_private.connections where owner_id = member
    ) item);
end $$;
revoke all on function public.managed_connections(text, uuid, jsonb), agent_private.managed_connections(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.managed_connections(text, uuid, jsonb), agent_private.managed_connections(text, uuid, jsonb) to authenticated;
