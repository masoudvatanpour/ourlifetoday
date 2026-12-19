-- A bounded, live, read-only snapshot, derived from canonical app records.
-- No copied inbox, browser cache, or AI provider is required to build it.
create table public.notification_connections (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client text not null check (client in ('chatgpt','kylie','muse')),
  fingerprint text not null unique check (fingerprint ~ '^[a-f0-9]{64}$'),
  scopes text[] not null check (cardinality(scopes) between 1 and 2
    and scopes <@ array['reminders','rentals'] and array_position(scopes,null) is null),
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

-- Only the authenticated wrappers below may invoke this helper. It returns
-- titles and dates, never tenant/contact/address, notes, financial, or kid data.
create function agent_private.notification_payload(p_owner uuid, p_scopes text[], p_today date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with sources(app,enabled) as (
    select 'reminders', 'reminders'=any(p_scopes)
    union all
    select 'rentals', 'rentals'=any(p_scopes)
  ), configured as (
    select app, case when app='rentals' then exists
      (select 1 from public.rental_owners where owner_id=p_owner) else true end as ready
    from sources where enabled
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
  ), ranked as (
    select *, (due_date is null or due_date<=p_today) as needs_attention,
      case when due_date<p_today then 'overdue' when due_date=p_today then 'due_today'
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
    'schema_version',1,'generated_at',now(),'local_date',p_today,
    'apps',coalesce((select jsonb_agg(to_jsonb(s) order by app) from stats s),'[]'::jsonb),
    'attention_count',(select count(*) from ranked where needs_attention),
    'open_count',(select count(*) from ranked),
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
  return agent_private.notification_payload(owner,array['reminders','rentals'],p_today);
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
