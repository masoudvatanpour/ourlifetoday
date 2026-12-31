-- Only the existing scoped bus changes. Native reservations keep their own recovery policy.
alter table agent_private.bus_events add column replayed_at timestamptz;
create function agent_private.bus_next(kind text, until_at timestamptz, attempts int)
returns timestamptz language sql immutable set search_path='' as $$
 select until_at + case when kind in ('ask','result') and attempts in (1,2)
   then interval '1 minute' * (2 ^ (attempts-1)) else interval '0' end
$$;
revoke all on function agent_private.bus_next from public,anon,authenticated;

do $$
declare body text:=pg_get_functiondef('agent_private.agent_bus(text,jsonb)'::regprocedure);
 needle text:='(b.until_at is null or b.until_at<=now()) and b.attempts<3';
begin
 if position(needle in body)=0 then raise exception 'Unexpected bus selection'; end if;
 execute replace(body,needle,'(b.until_at is null or agent_private.bus_next(b.kind,b.until_at,b.attempts)<=now()) and b.attempts<3');
end $$;

-- A deferred, unclaimed Ask has a future eligibility time and no lease token.
-- The existing worker checks this timestamp again when locking the source row.
create function agent_private.bus_control(action text, job_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); item public.agent_requests; event agent_private.bus_events;
begin
 if actor is null or not exists(select from public.studio_access where user_id=actor and studio_role='owner') then
   raise exception 'unauthorized';
 end if;
 if action is null or action not in ('status','delay','release','replay') then raise exception 'invalid action'; end if;
 if action<>'status' then
   select * into item from public.agent_requests where owner_id=actor and id=job_id and answer is null
     and created_at>now()-interval '24 hours' for update;
   if not found or not exists(select from agent_private.connections where id=item.connection_id and owner_id=actor and expires_at>now()) then
     raise exception 'unavailable';
   end if;
   select * into event from agent_private.bus_events where owner_id=actor and kind='ask' and id=job_id
     and target=item.connection_id for update;
   if not found then raise exception 'unavailable'; end if;
   if action='replay' then
     if event.state<>'claimed' or event.attempts<>3 or event.replayed_at is not null
       or item.leased_until is null or item.leased_until>now() then raise exception 'unavailable'; end if;
     update agent_private.bus_events set attempts=0,replayed_at=now() where kind='ask' and id=job_id;
     update public.agent_requests set lease=null,leased_until=null where id=job_id and owner_id=actor;
   else
     if item.lease is not null or event.state<>'queued' or event.attempts<>0 or
       (action='delay' and (item.leased_until>now() or item.created_at<=now()-interval '23 hours')) or
       (action='release' and coalesce(item.leased_until,now())<=now()) then raise exception 'unavailable'; end if;
     update public.agent_requests set leased_until=case when bus_control.action='delay' then now()+interval '1 hour' end
       where id=job_id and owner_id=actor;
     update agent_private.bus_events set changed_at=now() where kind='ask' and id=job_id;
   end if;
 end if;
 return jsonb_build_object('routes',agent_private.bus_health()->'routes','events',coalesce((
  select jsonb_agg(row_data order by row_data.changed_at desc) from (
   select e.kind,e.id,e.changed_at,e.queued_at,e.attempts,e.replayed_at,
     b.deadline>now()+interval '1 hour' as can_delay,
     case when b.attempts<3 and b.kind in ('ask','result') then agent_private.bus_next(b.kind,b.until_at,b.attempts) end as eligible,
     case when b.deadline<=now() then 'expired'
       when b.attempts>=3 and coalesce(b.until_at,now())<=now() then 'stopped'
       when e.state='queued' and b.until_at>now() then 'scheduled'
       when e.state='claimed' and b.until_at<=now() then
         case when agent_private.bus_next(b.kind,b.until_at,b.attempts)>now() then 'backoff' else 'retry' end
       else e.state end as state
    from agent_private.bus_events e left join agent_private.bus_ready b using(kind,id)
    where e.owner_id=actor order by (coalesce(b.attempts>=3 and b.deadline>now() and b.until_at<=now(),false)) desc,
      e.changed_at desc limit 50
  ) row_data),'[]'::jsonb));
end $$;
revoke all on function agent_private.bus_control from public,anon,authenticated;
grant execute on function agent_private.bus_control to authenticated;
create function public.agent_bus_control(action text default 'status',job_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$select agent_private.bus_control(action,job_id)$$;
revoke all on function public.agent_bus_control from public,anon,authenticated;
grant execute on function public.agent_bus_control to authenticated;
