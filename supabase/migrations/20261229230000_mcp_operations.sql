begin;
-- Existing grants retain their exact permissions. No change to manual or worker tokens.
create or replace function public.olt_client_grants(action text, grant_id uuid default null,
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
      coalesce(cardinality(permissions),0) not between 1 and 15 or
      not (permissions <@ array['today','workouts','reminders','shopping','goals','history','rentals',
        'get_workout','get_workout_status','list_properties','rental_summary',
        'add_reminder','add_shopping_item','add_expense','add_rental_reminder'])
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


-- Return the actual authorization class on exchange and refresh. An explicit
-- read-only token request cannot silently obtain an add-capable token.
create function public.olt_exchange_v2(kind text,presented text,proof text,access_digest text,
 refresh_digest text,requested_client text,wants_add boolean)
returns text language plpgsql security definer set search_path='' as $$
declare adding boolean;
begin
 begin
 if not public.olt_exchange(kind,presented,proof,access_digest,refresh_digest,requested_client)
 then return null; end if;
 select scopes && array['add_reminder','add_shopping_item','add_expense','add_rental_reminder']
 into strict adding from agent_private.client_grants where access_hash=access_digest and client_id=requested_client;
 if adding and wants_add is false then raise exception 'invalid_scope' using errcode='22023'; end if;
 exception when sqlstate '22023' then return 'invalid_scope'; end;
 return case when adding then 'olt.read olt.add' else 'olt.read' end;
end $$;
revoke all on function public.olt_exchange_v2 from public,anon,authenticated;
grant execute on function public.olt_exchange_v2 to service_role;

create table agent_private.mcp_activity(
 owner_id uuid not null references public.studio_access(user_id) on delete cascade,
 client_id text not null, operation text not null, outcome text not null,
 at_time timestamptz not null default clock_timestamp()
);
create index mcp_activity_recent on agent_private.mcp_activity(owner_id,client_id,at_time);
create table agent_private.mcp_receipts(
 owner_id uuid not null references public.studio_access(user_id) on delete cascade,
 operation text not null, source_hash bytea, content_hash bytea not null,
 at_time timestamptz not null default clock_timestamp()
);
create index mcp_receipts_recent on agent_private.mcp_receipts(owner_id,operation,at_time);
alter table agent_private.mcp_activity enable row level security;
alter table agent_private.mcp_receipts enable row level security;
revoke all on agent_private.mcp_activity,agent_private.mcp_receipts from public,anon,authenticated;

create function agent_private.mcp_lookup(account uuid, op text, args jsonb, skip_rows int)
returns jsonb language plpgsql set search_path='' as $$
declare wanted date; items jsonb; summary jsonb; target uuid;
begin
 if op in ('get_workout','get_workout_status') then
   wanted:=(args->>'date')::date;
   if op='get_workout' then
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
        from public.workout_feed f cross join lateral jsonb_array_elements(coalesce(f.payload->'days','[]'::jsonb) || coalesce(f.payload->'history','[]'::jsonb)) d
        where f.id=1 and d->>'date' = wanted::text
          and exists(select from public.workout_settings where owner_id=account and enabled)
          and jsonb_typeof(d->'parts')='array' and octet_length((d->'parts')::text)<24000
        order by f.updated_at desc limit 1 offset skip_rows
      ) t;
   else
     -- Keep waitlist, verification and submitted-but-not-logged distinct.
     select jsonb_build_array(jsonb_build_object('date',wanted,
       'reservation',coalesce(r.status,'none'),'class_start',r.session_start,'class_end',r.session_end,
       'skipped',coalesce(r.status='skipped' or r.skipped_at is not null,false),
       'withdrawal',r.withdraw_state,'result',coalesce(l.status,'none'),
       'auto_logged',coalesce(r.auto_logged,false),'correction_needed',coalesce(r.correction_needed,false)))
     into items from (select 1) seed
     left join lateral (select * from public.workout_reservations
       where owner_id=account and session_date=wanted
       order by (status in ('booked','waitlisted','verifying','cancel_requested','booking','requested','skipped')) desc,
       updated_at desc,id limit 1) r on true
     left join lateral (select status from public.workout_result_logs where owner_id=account
       and session_date=wanted order by created_at desc,id limit 1) l on true
     where exists(select from public.workout_settings where owner_id=account and enabled);
   end if;
 elsif op='list_properties' then
   select jsonb_agg(p) into items from (
     select id as property_id,address as label,status,lease_start,lease_end
     from public.rental_properties where owner_id=account order by id limit 11 offset skip_rows
   ) p;
 elsif op='rental_summary' then
   wanted:=(args->>'month'||'-01')::date;
   target:=(args->>'property_id')::uuid;
   with properties as (
     select * from public.rental_properties where owner_id=account and (target is null or id=target)
   ), totals as (
     select coalesce(sum(e.amount) filter(where e.kind='Income'),0) income,
       coalesce(sum(e.amount) filter(where e.kind in ('Expense','Maintenance')),0) expenses
     from public.rental_entries e join properties p on p.id=e.property_id
     where e.owner_id=account and e.date>=wanted and e.date<wanted+interval '1 month'
   )
   select jsonb_build_object('month',args->>'month','currency','USD',
     'property_count',(select count(*) from properties),
     'configured_monthly_rent',(select coalesce(sum(monthly_rent),0) from properties),
     'expected_rent_estimate',(select coalesce(sum(monthly_rent),0) from properties
       where lower(status) in ('occupied','leased') and (lease_start is null or lease_start<wanted+interval '1 month')
       and (lease_end is null or lease_end>=wanted)),
     'recorded_income',income,'recorded_expenses',expenses,'recorded_net',income-expenses)
   into summary from totals;
   if target is not null and summary->>'property_count'='0' then return '{"status":"invalid_target"}'; end if;
   items:=jsonb_build_array(summary);
 else return agent_private.mcp_page(account,op,skip_rows);
 end if;
 return jsonb_build_object('items',coalesce(items,'[]'::jsonb));
end $$;
revoke all on function agent_private.mcp_lookup from public,anon,authenticated;

create function agent_private.mcp_append(account uuid, client text, op text, args jsonb)
returns text language plpgsql set search_path='' as $$
declare label text:=btrim(args->>'title'); due date:=(args->>'date')::date;
 target uuid:=(args->>'property_id')::uuid; cost numeric:=(args->>'amount')::numeric;
 src bytea; content bytea;
begin
 if op not in ('add_reminder','add_shopping_item','add_expense','add_rental_reminder')
    or coalesce(length(label),0) not between 1 and (case when op='add_shopping_item' then 160 else 200 end)
    or (op='add_expense' and (cost is null or cost<=0 or cost>999999999999.99 or cost<>round(cost,2)))
 then return 'invalid_input'; end if;
 if op in ('add_expense','add_rental_reminder') then
   if due is null or not exists(select from public.rental_properties where owner_id=account and id=target)
     then return 'invalid_target'; end if;
 end if;
 -- Serialize the receipt check and insert across all OAuth clients for this owner.
 perform pg_advisory_xact_lock(hashtextextended(account::text,71));
 src:=sha256(convert_to(args->>'source_ref','UTF8'));
 content:=sha256(convert_to(jsonb_build_array(lower(regexp_replace(label,'[[:space:]]+',' ','g')),due,target,round(cost,2))::text,'UTF8'));
 delete from agent_private.mcp_receipts where owner_id=account and at_time<now()-interval '30 days';
 if src is not null and exists(select from agent_private.mcp_receipts where owner_id=account and operation=op
     and source_hash=src and content_hash<>content) then return 'source_conflict'; end if;
 if exists(select from agent_private.mcp_receipts where owner_id=account and operation=op
    and ((src is not null and source_hash=src) or
      (content_hash=content and at_time>=now()-interval '5 minutes' and
        (src is null or source_hash is null))))
 then return 'already_added'; end if;
 if (select count(*) from agent_private.mcp_activity where owner_id=account and client_id=client
     and outcome='added' and at_time>=date_trunc('day',now(),'UTC'))>=60 then return 'daily_limit'; end if;
 if op='add_reminder' then
   insert into public.personal_reminders(owner_id,title,due_date) values(account,label,due);
 elsif op='add_shopping_item' then
   insert into public.studio_list(owner_id,title) values(account,label);
 else
   insert into public.rental_entries(owner_id,property_id,kind,title,date,priority,amount)
    values(account,target,case when op='add_expense' then 'Expense' else 'Reminder' end,label,due,'medium',coalesce(cost,0));
 end if;
 insert into agent_private.mcp_receipts(owner_id,operation,source_hash,content_hash) values(account,op,src,content);
 return 'added';
end $$;
revoke all on function agent_private.mcp_append from public,anon,authenticated;

-- Reuse the original row lock, role, expiry, audience and 30/minute, 300/day meter once.
create function public.olt_delegated_call(digest_hex text,operation text,skip_rows integer,args jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='4s' as $$
declare authz jsonb; g agent_private.client_grants; result jsonb; outcome text;
begin
 authz:=public.olt_delegated_read(digest_hex,'discover',skip_rows);
 if authz is null or authz->>'status'='limited' or operation='discover' then return authz; end if;
 select * into strict g from agent_private.client_grants where access_hash=digest_hex;
 if operation is null or not coalesce(operation=any(g.scopes),false) then
   result:='{"status":"denied"}';
 elsif operation in ('add_reminder','add_shopping_item','add_expense','add_rental_reminder') then
   result:=jsonb_build_object('status',agent_private.mcp_append(g.owner_id,g.client_id,operation,args));
 else result:=agent_private.mcp_lookup(g.owner_id,operation,args,skip_rows);
 end if;
 outcome:=coalesce(result->>'status','read');
 delete from agent_private.mcp_activity where owner_id=g.owner_id and at_time<now()-interval '30 days';
 insert into agent_private.mcp_activity(owner_id,client_id,operation,outcome)
 values(g.owner_id,g.client_id,case when outcome='denied' then 'denied' else operation end,outcome);
 return result;
end $$;
revoke all on function public.olt_delegated_call from public,anon,authenticated;
grant execute on function public.olt_delegated_call to service_role;
commit;
