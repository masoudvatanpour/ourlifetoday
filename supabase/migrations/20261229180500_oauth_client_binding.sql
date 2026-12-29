begin;
-- Keep the existing client allowlist constraint and all issued grants.
-- Defaults support the previous web and Edge clients during rollout.
drop function public.olt_client_grants(text,uuid,text[],text,text);
drop function public.olt_exchange(text,text,text,text,text);
-- Only the existing Google Studio owner can consent, view or revoke.
create function public.olt_client_grants(action text, grant_id uuid default null,
  permissions text[] default null, challenge text default null, fingerprint text default null,
  requested_client text default 'https://chatgpt.com/oauth/client.json')
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google' or
    not exists(select from public.studio_access where user_id=uid and studio_role='owner')
 then raise exception 'Owner required'; end if;
 -- Serialize approve/revoke with exchanges for this owner and registration.
 if requested_client is null then raise exception 'Client required'; end if;
 if action in ('approve','revoke') then
   perform pg_advisory_xact_lock(hashtextextended(uid::text || requested_client,0));
 end if;
 if action='approve' then
   if challenge is null or challenge !~ '^[a-zA-Z0-9_-]{43}$' or
      fingerprint is null or fingerprint !~ '^[0-9a-f]{64}$' or
      coalesce(cardinality(permissions),0) not between 1 and 7 or
      not (permissions <@ array['today','workouts','reminders','shopping','goals','history','rentals'])
   then raise exception 'Invalid consent'; end if;
   delete from agent_private.client_grants g where g.owner_id=uid and g.client_id=requested_client and g.code_hash is not null;
   insert into agent_private.client_grants(owner_id,client_id,audience,scopes,challenge,code_hash)
     values(uid,requested_client,'https://ourlifetoday.com/mcp',permissions,challenge,fingerprint);
   return 'true';
 elsif action='revoke' then
   delete from agent_private.client_grants g where g.owner_id=uid and g.client_id=requested_client and g.id=grant_id;
   if not found then raise exception 'Connection changed'; end if;
   delete from agent_private.client_grants g where g.owner_id=uid and g.client_id=requested_client and g.code_hash is not null;
 elsif action is distinct from 'list' then raise exception 'Unknown action'; end if;
 select jsonb_agg(t) into result from (
    select id,scopes,created_at,active_until,last_used,
      case when day_start=(now() at time zone 'UTC')::date then day_calls else 0 end as requests
    from agent_private.client_grants where owner_id=uid and client_id=requested_client and access_hash is not null
 ) t;
 return coalesce(result,'[]');
end $$;
revoke all on function public.olt_client_grants from public,anon;
grant execute on function public.olt_client_grants to authenticated;

-- The edge checks the registered redirect, client, resource and verifier
-- syntax. The DB serializes exchanges, including competing refreshes.
create function public.olt_exchange(kind text, presented text, proof text, access_digest text, refresh_digest text,
  requested_client text default 'https://chatgpt.com/oauth/client.json')
returns boolean language plpgsql security definer set search_path='' as $$
declare g agent_private.client_grants; uid uuid;
begin
 -- Find the lock key first, then recheck live credentials under the lock.
 if kind='authorization_code' then
   select owner_id into uid from agent_private.client_grants
     where code_hash=presented and client_id=requested_client;
 elsif kind='refresh_token' then
   select owner_id into uid from agent_private.client_grants
     where client_id=requested_client and (refresh_hash=presented or
       id=(select grant_id from agent_private.spent_refresh where digest=presented));
 end if;
 if uid is null then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text || requested_client,0));
 if kind='authorization_code' then
   select * into g from agent_private.client_grants where owner_id=uid and client_id=requested_client and code_hash=presented and
     code_until>now() and challenge=proof for update;
   if not found then return false; end if;
   delete from agent_private.client_grants c where c.owner_id=g.owner_id and c.client_id=g.client_id
     and c.audience=g.audience and c.id<>g.id;
 elsif kind='refresh_token' then
   select * into g from agent_private.client_grants where owner_id=uid and client_id=requested_client and refresh_hash=presented and active_until>now() for update;
   if not found then
     delete from agent_private.client_grants where owner_id=uid and client_id=requested_client and id=(select grant_id from agent_private.spent_refresh where digest=presented);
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

commit;
