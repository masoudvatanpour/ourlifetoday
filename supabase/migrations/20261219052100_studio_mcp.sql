-- One independently revocable read connection per Studio account.
create table public.studio_mcp (
  owner_id uuid primary key default auth.uid() references public.studio_access(user_id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  fingerprint text not null unique check (fingerprint ~ '^[0-9a-f]{64}$'),
  scopes text[] not null check (cardinality(scopes) between 1 and 6 and
    scopes <@ array['shopping','reminders','rentals','workouts','goals','history']),
  expires_at timestamptz not null default now() + interval '7 days',
  last_used timestamptz,
  minute_start timestamptz, minute_calls integer not null default 0,
  day_start date, day_calls integer not null default 0
);
alter table public.studio_mcp enable row level security;
revoke all on public.studio_mcp from public, anon, authenticated, service_role;
grant select(id,scopes,expires_at,last_used), insert(fingerprint,scopes), delete on public.studio_mcp to authenticated;
grant select,update(minute_start,minute_calls,day_start,day_calls,last_used) on public.studio_mcp to service_role;
create policy manage_mcp on public.studio_mcp for all to authenticated using (
  owner_id=(select auth.uid()) and owner_id in (select user_id from public.studio_access)
  and (select auth.jwt()->>'client_id') is null
);

-- Only the hosted adapter can invoke this function. No caller-provided owner or SQL.
create function public.olt_mcp_read(digest_hex text, operation text, skip_rows integer)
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
    return jsonb_build_object('status','limited');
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
revoke all on function public.olt_mcp_read(text,text,integer) from public,anon,authenticated;
grant execute on function public.olt_mcp_read(text,text,integer) to service_role;
grant select(app,created_at,question,answer,owner_id,id) on public.studio_answers to service_role;
grant select(owner_id,title,checked,created_at,id) on public.studio_list to service_role;
grant select(owner_id,title,due_date,status,slug) on public.personal_reminders to service_role;
grant select(owner_id,title,kind,date,priority,done,id) on public.rental_entries to service_role;
grant select(owner_id,day,title,plan) on public.workout_days to service_role;
grant select(id,user_id) on public.families to service_role;
grant select(id,name,family_id) on public.kids to service_role;
grant select(id,kid_id,title,active) on public.goals to service_role;
grant select(goal_id,kid_id,date) on public.goal_logs to service_role;
