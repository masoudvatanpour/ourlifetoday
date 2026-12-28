begin;
-- One allowlisted public client for the pilot. Grants are independent of
-- seven-day pairings. No member JWT, provider token or raw credential stored.
create table agent_private.client_grants (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.studio_access(user_id) on delete cascade,
 client_id text not null check(client_id='https://chatgpt.com/oauth/client.json'),
 audience text not null check(audience='https://ourlifetoday.com/mcp'),
 scopes text[] not null,
 challenge text not null,
 code_hash text unique,
 code_until timestamptz not null default now()+interval '2 minutes',
 access_hash text unique, access_until timestamptz,
 refresh_hash text unique, active_until timestamptz,
 created_at timestamptz not null default now(), last_used timestamptz,
 minute_start timestamptz, minute_calls integer default 0,
 day_start date, day_calls integer default 0
);
create table agent_private.spent_refresh (
 digest text primary key,
 grant_id uuid not null references agent_private.client_grants on delete cascade
);
revoke all on agent_private.client_grants,agent_private.spent_refresh from public,anon,authenticated;
create index spent_by_grant on agent_private.spent_refresh(grant_id);
create unique index one_active_client on agent_private.client_grants(owner_id,client_id,audience) where access_hash is not null;
create unique index one_pending_client on agent_private.client_grants(owner_id,client_id,audience) where code_hash is not null;

-- Only the existing Google Studio owner can consent, view or revoke.
create function public.olt_client_grants(action text, grant_id uuid default null,
  permissions text[] default null, challenge text default null, fingerprint text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google' or
    not exists(select from public.studio_access where user_id=uid and studio_role='owner')
 then raise exception 'Owner required'; end if;
 if action='approve' then
   if challenge is null or challenge !~ '^[a-zA-Z0-9_-]{43}$' or
      fingerprint is null or fingerprint !~ '^[0-9a-f]{64}$' or
      coalesce(cardinality(permissions),0) not between 1 and 7 or
      not (permissions <@ array['today','workouts','reminders','shopping','goals','history','rentals'])
   then raise exception 'Invalid consent'; end if;
   delete from agent_private.client_grants g where g.owner_id=uid and g.code_hash is not null;
   insert into agent_private.client_grants(owner_id,client_id,audience,scopes,challenge,code_hash)
     values(uid,'https://chatgpt.com/oauth/client.json','https://ourlifetoday.com/mcp',permissions,challenge,fingerprint);
   return 'true';
 elsif action='revoke' then
   delete from agent_private.client_grants g where g.owner_id=uid and g.id=grant_id;
   if not found then raise exception 'Connection changed'; end if;
   delete from agent_private.client_grants g where g.owner_id=uid and g.code_hash is not null;
 elsif action is distinct from 'list' then raise exception 'Unknown action'; end if;
 select jsonb_agg(t) into result from (
    select id,scopes,created_at,active_until,last_used,
      case when day_start=(now() at time zone 'UTC')::date then day_calls else 0 end as requests
    from agent_private.client_grants where owner_id=uid and access_hash is not null
 ) t;
 return coalesce(result,'[]');
end $$;
revoke all on function public.olt_client_grants from public,anon;
grant execute on function public.olt_client_grants to authenticated;

-- The edge checks the registered redirect, client, resource and verifier
-- syntax. The DB serializes exchanges, including competing refreshes.
create function public.olt_exchange(kind text, presented text, proof text, access_digest text, refresh_digest text)
returns boolean language plpgsql security definer set search_path='' as $$
declare g agent_private.client_grants;
begin
 if kind='authorization_code' then
   select * into g from agent_private.client_grants where code_hash=presented and
     code_until>now() and challenge=proof for update;
   if not found then return false; end if;
   delete from agent_private.client_grants c where c.owner_id=g.owner_id and c.client_id=g.client_id
     and c.audience=g.audience and c.id<>g.id;
 elsif kind='refresh_token' then
   select * into g from agent_private.client_grants where refresh_hash=presented and active_until>now() for update;
   if not found then
     delete from agent_private.client_grants where id=(select grant_id from agent_private.spent_refresh where digest=presented);
     return false;
   end if;
   insert into agent_private.spent_refresh values(presented,g.id);
 else return false; end if;
 if not exists(select from public.studio_access where user_id=g.owner_id and studio_role='owner') then return false; end if;
 update agent_private.client_grants set code_hash=null,access_hash=access_digest,refresh_hash=refresh_digest,
   access_until=now()+interval '15 minutes',active_until=now()+interval '90 days' where id=g.id;
 return true;
end $$;
revoke all on function public.olt_exchange from public,anon,authenticated;
grant execute on function public.olt_exchange to service_role;

-- Both transports use the same allowlisted projections after scope checks.
create function agent_private.mcp_page(account uuid, operation text, skip_rows integer)
returns jsonb language plpgsql set search_path='' as $$
declare items jsonb; today date:=(now() at time zone 'UTC')::date;
begin
  case operation
    when 'today' then
      select jsonb_agg(t) into items from (
        select d->>'date' as date, f.updated_at, f.updated_at<now()-interval '24 hours' as stale,
               (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                 'kind',part->>'kind','name',part->>'name','cap',part->>'cap',
                 'movements',(select jsonb_agg(jsonb_build_object(
                   'name',movement->>'name','total',movement->>'total','note',movement->>'note',
                   'scaled',case when jsonb_typeof(movement->'scaled')='object' then jsonb_build_object(
                     'name',movement#>>'{scaled,name}','total',movement#>>'{scaled,total}',
                     'label',movement#>>'{scaled,label}') end
                 ) order by m) from jsonb_array_elements(part->'movements') with ordinality as moves(movement,m))
               )) order by n) from jsonb_array_elements(d->'parts') with ordinality as parts(part,n)) as parts
        from public.workout_feed f cross join lateral jsonb_array_elements(f.payload->'days') d
        where f.id=1 and d->>'date' = (now() at time zone 'America/Los_Angeles')::date::text
          and exists(select from public.workout_settings where owner_id=account and enabled)
          and jsonb_typeof(d->'parts')='array' and octet_length((d->'parts')::text)<24000
        order by f.updated_at desc limit 1 offset skip_rows
      ) t;
    when 'shopping' then
      select jsonb_agg(t) into items from (
        select title,checked from public.studio_list where owner_id=account
        order by checked,created_at desc,id limit 11 offset skip_rows
      ) t;
    when 'reminders' then
      select jsonb_agg(t) into items from (
        select title,due_date from public.personal_reminders where owner_id=account and status='active'
        order by due_date,slug limit 11 offset skip_rows
      ) t;
    when 'rentals' then
      select jsonb_agg(t) into items from (
        select kind,title,date,priority from public.rental_entries where owner_id=account
        and kind in ('Maintenance','Reminder') and done=false
        order by date,id limit 11 offset skip_rows
      ) t;
    when 'workouts' then
      select jsonb_agg(t) into items from (
        select day,title,plan from public.workout_days where owner_id=account
        order by day desc limit 11 offset skip_rows
      ) t;
    when 'goals' then
      select jsonb_agg(t) into items from (
        select left(k.name,60) as profile,left(g.title,200) as goal,
          (select count(*) from public.goal_logs l where l.goal_id=g.id and l.kid_id=k.id
           and l.date between today-6 and today) as completed_last_7_days
        from public.families f join public.kids k on k.family_id=f.id
        join public.goals g on g.kid_id=k.id where f.user_id=account and g.active
        order by k.id,g.id limit 11 offset skip_rows
      ) t;
    when 'history' then
      select jsonb_agg(t) into items from (
        select app,created_at,question,left(answer,4000) as answer,length(answer)>4000 as truncated
        from public.studio_answers where owner_id=account
        order by created_at desc,id desc limit 11 offset skip_rows
      ) t;
    else return null;
  end case;
  return jsonb_build_object('items',coalesce(items,'[]'::jsonb));
end $$;

revoke all on function agent_private.mcp_page from public,anon,authenticated;
grant execute on function agent_private.mcp_page to service_role;
CREATE OR REPLACE FUNCTION public.olt_mcp_read(digest_hex text, operation text, skip_rows integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET statement_timeout TO '4s'
AS $function$
declare
  c public.studio_mcp;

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

  return agent_private.mcp_page(c.owner_id,operation,skip_rows);
end $function$;

create function public.olt_delegated_read(digest_hex text, operation text, skip_rows integer)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare g agent_private.client_grants;
  today date:=(now() at time zone 'UTC')::date;
  bucket timestamptz:=date_trunc('minute',now());
begin
 if skip_rows is null or skip_rows not between 0 and 990 or operation is null then return null; end if;
 select * into g from agent_private.client_grants where access_hash=digest_hex and access_until>now()
   and audience='https://ourlifetoday.com/mcp' for update;
 if not found or not exists(select from public.studio_access where user_id=g.owner_id and studio_role='owner')
   then return null; end if;
 if (g.minute_start=bucket and g.minute_calls>=30) or (g.day_start=today and g.day_calls>=300) then
   return jsonb_build_object('status','limited','retry_after',agent_private.retry_seconds(g.day_start=today and g.day_calls>=300));
 end if;
 update agent_private.client_grants set last_used=now(),minute_start=bucket,day_start=today,
   minute_calls=case when minute_start=bucket then minute_calls+1 else 1 end,
   day_calls=case when day_start=today then day_calls+1 else 1 end where id=g.id;
 if operation='discover' then return jsonb_build_object('scopes',g.scopes); end if;
 if not (operation=any(g.scopes)) then return jsonb_build_object('status','denied'); end if;
 return agent_private.mcp_page(g.owner_id,operation,skip_rows);
end $$;
revoke all on function public.olt_delegated_read from public,anon,authenticated;
grant execute on function public.olt_delegated_read to service_role;
commit;
