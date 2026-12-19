-- A bounded, live, read-only snapshot, derived from canonical app records.
-- No copied inbox, browser cache, or AI provider is required to build it.
create table public.notification_connections (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client text not null check (client in ('chatgpt','kylie','muse')),
  fingerprint text not null unique check (fingerprint ~ '^[a-f0-9]{64}$'),
  scopes text[] not null check (cardinality(scopes) between 1 and 4
    and scopes <@ array['reminders','rentals','workouts','family'] and array_position(scopes,null) is null),
  expires_at timestamptz not null default now() + interval '30 days',
  primary key (owner_id,client)
);
alter table public.notification_connections enable row level security;
revoke all on public.notification_connections from public,anon,authenticated;
grant select (client,scopes,expires_at), insert (client,fingerprint,scopes), delete
  on public.notification_connections to authenticated;
create policy notification_connections_own on public.notification_connections for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'provider') = 'google')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->'app_metadata'->>'provider') = 'google');

create index personal_reminders_notification_open on public.personal_reminders(owner_id,due_date)
  where status='active';
create index rental_entries_notification_open on public.rental_entries(owner_id,date)
  where kind='Reminder' and not done;

-- Versioned acknowledgements for informational alerts (not reminder completion).
-- Keep a receipt per version; an older tab cannot overwrite a newer receipt.
create table agent_private.workout_notification_reads (
  owner_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('personal','gym')),
  day date not null,
  version text not null check (version ~ '^[a-f0-9]{64}$'),
  primary key (owner_id,source,day,version)
);
alter table agent_private.workout_notification_reads enable row level security;
revoke all on agent_private.workout_notification_reads from public,anon,authenticated;

create function agent_private.acknowledge_workout_notification(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := auth.uid();
  src text;
  d date;
  v text;
begin
  if owner is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google'
    or p_id is null or p_id !~ '^(personal|gym):[0-9]{4}-[0-9]{2}-[0-9]{2}:[a-f0-9]{64}$'
    then raise exception 'unauthorized'; end if;
  src := split_part(p_id,':',1);
  d := split_part(p_id,':',2)::date;
  v := split_part(p_id,':',3);
  if d < current_date-2 or d > current_date+366 or
    not exists(select 1 from public.workout_settings where owner_id=owner and enabled)
    or (src='gym' and not exists(select 1 from public.studio_access where user_id=owner)) then
    raise exception 'workout unavailable';
  end if;
  -- A user can acknowledge only their own current or future workout.
  -- Personal IDs must match a current plan, including its exact version.
  if src='personal' and not exists(
    select 1 from public.workout_days w where w.owner_id=owner and w.day=d
    and v=encode(sha256(convert_to(octet_length(w.title)::text || ':' || w.title || w.plan,'UTF8')),'hex')
  ) then raise exception 'workout changed'; end if;
  insert into agent_private.workout_notification_reads(owner_id,source,day,version)
    values(owner,src,d,v)
    on conflict(owner_id,source,day,version) do nothing;
  delete from agent_private.workout_notification_reads where owner_id=owner and day<current_date-30;
end $$;
revoke all on function agent_private.acknowledge_workout_notification(text) from public,anon,authenticated;
grant execute on function agent_private.acknowledge_workout_notification(text) to authenticated;
create function public.acknowledge_workout_notification(p_id text)
returns void language sql security invoker set search_path = '' as $$
  select agent_private.acknowledge_workout_notification(p_id)
$$;
revoke all on function public.acknowledge_workout_notification(text) from public,anon,authenticated;
grant execute on function public.acknowledge_workout_notification(text) to authenticated;

-- Only the authenticated wrappers below may invoke this helper. It returns
-- titles and dates, never tenant/contact/address, notes, financial, or kid data.
create function agent_private.notification_payload(p_owner uuid, p_scopes text[], p_today date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with sources(app,enabled) as (
    select 'reminders', 'reminders'=any(p_scopes)
    union all
    select 'rentals', 'rentals'=any(p_scopes)
    union all
    select 'workouts', 'workouts'=any(p_scopes)
    union all
    select 'family', 'family'=any(p_scopes)
  ), configured as (
    select app, case when app='rentals' then exists
      (select 1 from public.rental_owners where owner_id=p_owner)
      when app='workouts' then exists(select 1 from public.workout_settings where owner_id=p_owner and enabled)
      when app='family' then exists(select 1 from public.families where user_id=p_owner)
      else true end as ready
    from sources where enabled
  ), personal_workouts as (
    select w.day,encode(sha256(convert_to(octet_length(w.title)::text || ':' || w.title || w.plan,'UTF8')),'hex') as version
    from public.workout_days w
    where w.owner_id=p_owner and w.day>=p_today and w.day<=p_today+365
      and exists(select 1 from configured where app='workouts' and ready)
  ), items as (
    select 'reminders'::text as app, slug::text as id, title, due_date,
      '/parent/reminders'::text as href
    from public.personal_reminders
    where owner_id=p_owner and status='active' and 'reminders'=any(p_scopes)
    union all
    select 'rentals', e.id::text, e.title, e.date,
      '/rentals/reminders'
    from public.rental_entries e
    join public.rental_owners o on o.owner_id=e.owner_id
    where e.owner_id=p_owner and not e.done and e.kind='Reminder'
      and 'rentals'=any(p_scopes)

    union all
    select 'workouts','personal:' || w.day::text || ':' || w.version,
      'New workout',w.day, '/workout/?day=' || w.day::text
    from personal_workouts w
    where not exists(select 1 from agent_private.workout_notification_reads r
      where r.owner_id=p_owner and r.source='personal' and r.day=w.day and r.version=w.version)
    union all
    -- One-off school items are reminders, not daily recurring goals. Keep
    -- titles, details, student names, school names and child IDs out of feed.
    select 'family',encode(sha256(convert_to(s.id,'UTF8')),'hex'),
      'School reminder',s.date,'/parent/school'
    from public.school_items s join public.families f on f.id=s.family_id
    where f.user_id=p_owner and not s.done and not s.repeats_weekly and 'family'=any(p_scopes)
  ), ranked as (
    select *, (app='workouts' or due_date is null or due_date<=p_today) as needs_attention,
      case when app='workouts' then 'new' when due_date<p_today then 'overdue' when due_date=p_today then 'due_today'
        when due_date is null then 'pending' else 'upcoming' end as status
    from items
  ), stats as (
    select c.app, case when c.ready then 'available' else 'not_configured' end as state,
      count(r.id) as open_count, count(r.id) filter(where r.needs_attention) as attention_count
    from configured c left join ranked r on r.app=c.app
    group by c.app,c.ready
  ), first_page as (
    select app,id,title,due_date,href,needs_attention,status from ranked
    order by needs_attention desc,due_date asc nulls last,app,id limit 50
  )
  select jsonb_build_object(
    'schema_version',2,'generated_at',now(),'local_date',p_today,
    'apps',coalesce((select jsonb_agg(to_jsonb(s) order by app) from stats s),'[]'::jsonb),
    'attention_count',(select count(*) from ranked where needs_attention),
    'open_count',(select count(*) from ranked),
    'notification_count',(select count(*) from ranked),
    -- Internal context for the authenticated aggregation endpoint, stripped
    -- from the final feed. Never returns workout titles or full plans.
    'workout_import',case when exists(select 1 from configured where app='workouts' and ready)
      and exists(select 1 from public.studio_access where user_id=p_owner) then
        jsonb_build_object('allowed',true,
          'personal_days',coalesce((select jsonb_agg(day order by day) from personal_workouts),'[]'::jsonb),
          'seen_ids',coalesce((select jsonb_agg('gym:' || day::text || ':' || version)
            from agent_private.workout_notification_reads
            where owner_id=p_owner and source='gym' and day>=p_today and day<=p_today+365),'[]'::jsonb))
      else jsonb_build_object('allowed',false) end,
    'items',coalesce((select jsonb_agg(to_jsonb(f) order by needs_attention desc,due_date asc nulls last,app,id) from first_page f),'[]'::jsonb),
    'truncated',(select count(*)>50 from ranked)
  )
$$;
revoke all on function agent_private.notification_payload(uuid,text[],date) from public,anon,authenticated;

create function agent_private.my_notification_snapshot(p_today date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare owner uuid := auth.uid();
begin
  if owner is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google'
    or p_today is null then raise exception 'unauthorized'; end if;
  return agent_private.notification_payload(owner,array['reminders','rentals','workouts','family'],p_today);
end $$;
revoke all on function agent_private.my_notification_snapshot(date) from public,anon,authenticated;
grant execute on function agent_private.my_notification_snapshot(date) to authenticated;

create function public.notification_snapshot(p_today date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select agent_private.my_notification_snapshot(p_today)
$$;
revoke all on function public.notification_snapshot(date) from public,anon,authenticated;
grant execute on function public.notification_snapshot(date) to authenticated;

-- A distinct, explicitly paired read-only token. It cannot add or change
-- records; an existing entry/agent token is not accepted. No owner argument.
create function agent_private.worker_notification_snapshot(p_today date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := current_setting('request.headers',true)::jsonb->>'x-agent-token';
  c public.notification_connections;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' or p_today is null
    then raise exception 'unauthorized'; end if;
  select * into c from public.notification_connections where
    fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') and expires_at>now() for share;
  if not found then raise exception 'unauthorized'; end if;
  return agent_private.notification_payload(c.owner_id,c.scopes,p_today);
end $$;
revoke all on function agent_private.worker_notification_snapshot(date) from public,anon,authenticated;
grant execute on function agent_private.worker_notification_snapshot(date) to anon;

create function public.worker_notification_snapshot(p_today date)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.worker_notification_snapshot(p_today)
$$;
revoke all on function public.worker_notification_snapshot(date) from public,anon,authenticated;
grant execute on function public.worker_notification_snapshot(date) to anon;
