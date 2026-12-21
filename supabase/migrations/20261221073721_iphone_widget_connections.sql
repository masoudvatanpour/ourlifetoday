-- Dedicated, read-only iPhone widget pairing. This token is not an auth session
-- or agent credential. The raw 256-bit secret is never stored by the server.
create table public.widget_connections (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  fingerprint text not null unique check (fingerprint ~ '^[a-f0-9]{64}$'),
  scopes text[] not null check (cardinality(scopes) between 1 and 3
    and array_position(scopes,null) is null
    and scopes <@ array['workout','reminders','library']::text[]),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days',
  last_used timestamptz,
  hour_start timestamptz,
  hour_count integer not null default 0
);
alter table public.widget_connections enable row level security;
revoke all on public.widget_connections from public, anon, authenticated;
grant select (owner_id,scopes,created_at,expires_at,last_used) on public.widget_connections to authenticated;
grant insert (fingerprint,scopes) on public.widget_connections to authenticated;
grant delete on public.widget_connections to authenticated;
grant select, update on public.widget_connections to service_role;
create policy widget_connection_read on public.widget_connections for select to authenticated
  using (owner_id = (select auth.uid()));
create policy widget_connection_create on public.widget_connections for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists
    (select 1 from public.studio_access s where s.user_id = (select auth.uid())));
create policy widget_connection_revoke on public.widget_connections for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Service-role-only SECURITY INVOKER function. Explicit token lookup and owner
-- predicates are mandatory; never accept a caller-supplied user ID or date.
create function public.olt_widget_read(digest_hex text, widget_kind text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  c public.widget_connections;
  day_key date := (now() at time zone 'America/Los_Angeles')::date;
  hour_key timestamptz := date_trunc('hour',now());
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
     or widget_kind is null or widget_kind not in ('workout','reminders','library') then return null; end if;
  select * into c from public.widget_connections w
    where w.fingerprint = digest_hex and w.expires_at > now()
      and widget_kind = any(w.scopes)
      and exists (select 1 from public.studio_access s where s.user_id=w.owner_id)
    for update;
  if not found then return null; end if;
  if c.hour_start = hour_key and c.hour_count >= 120 then
    return jsonb_build_object('rate_limited',true);
  end if;
  update public.widget_connections
    set last_used=now(), hour_start=hour_key,
      hour_count=case when c.hour_start=hour_key then c.hour_count+1 else 1 end
    where owner_id=c.owner_id;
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
;
