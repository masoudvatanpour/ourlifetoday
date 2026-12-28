-- Durable work stays in the source queues. This transactionally maintained
-- index contains routing and status only. Realtime is a lossy doorbell.
create table agent_private.bus_routes (
  id uuid primary key references agent_private.connections on delete cascade,
  topic uuid not null default gen_random_uuid(),
  opened_at timestamptz, checked_at timestamptz, signal_at timestamptz,
  signal_error_at timestamptz, signal_day date, signals int not null default 0
);
create table agent_private.bus_events (
  kind text not null check (kind in ('reserve','result','ask')),
  id uuid not null, owner_id uuid not null references auth.users on delete cascade,
  target uuid references agent_private.connections on delete cascade,
  state text not null, queued_at timestamptz not null default now(),
  changed_at timestamptz not null default now(), attempts int not null default 0,
  consumer uuid references agent_private.connections on delete set null,
  receipt uuid, primary key(kind,id)
);
create index bus_owner_state on agent_private.bus_events(owner_id,state,queued_at);
alter table agent_private.bus_routes enable row level security;
alter table agent_private.bus_events enable row level security;
revoke all on agent_private.bus_events,agent_private.bus_routes from public,anon,authenticated;

-- A browser may subscribe only to its own change counter. No job content,
-- provider identifiers or leases enter the realtime publication.
create table public.agent_bus_ticks (
 owner_id uuid primary key references auth.users on delete cascade,
 changed_at timestamptz not null default now()
);
alter table public.agent_bus_ticks enable row level security;
revoke all on public.agent_bus_ticks from public,anon,authenticated;
grant select on public.agent_bus_ticks to authenticated;
create policy bus_ticks_owner on public.agent_bus_ticks for select to authenticated
 using(owner_id=(select auth.uid()) and exists(select 1 from public.studio_access where user_id=(select auth.uid())));
do $$begin
 if exists(select from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.agent_bus_ticks;
 end if;
end$$;

create function agent_private.bus_track() returns trigger language plpgsql security definer
set search_path='' as $$
declare
 k text:=tg_argv[0]; s text; dest uuid; r record; fresh boolean;
begin
 if tg_op='DELETE' then
   delete from agent_private.bus_events where kind=k and id=old.id;
   return old;
 end if;
 if k='ask' then
   dest:=new.connection_id;
   s:=case when new.answer is not null then 'done' when new.lease is not null then 'claimed' else 'queued' end;
 elsif k='reserve' then
   s:=case
    when new.status='skipped' and new.withdraw_state<>'pending' then 'done'
    when new.status in ('booking','cancel_requested','skipped') and new.lease is not null then 'claimed'
    when new.status in ('requested','cancel_requested','skipped') then 'queued'
    when new.status='awaiting_cancel' then 'waiting'
    when new.status in ('failed','expired','full','verifying') then 'attention'
    else 'done' end;
 else
   s:=case new.status when 'pending' then 'queued' when 'logging' then 'claimed'
      when 'logged' then 'done' else 'attention' end;
 end if;
 fresh:=tg_op='INSERT';
 if not fresh then
   if k='ask' then
     if old.answer is not distinct from new.answer and old.lease is not distinct from new.lease then return new; end if;
   elsif k='reserve' then
     if (old.status,old.lease,old.withdraw_state) is not distinct from (new.status,new.lease,new.withdraw_state) then return new; end if;
     fresh:=old.status is distinct from new.status and new.status in ('cancel_requested','skipped','requested') and old.status<>'booking';
   else
     if (old.status,old.lease) is not distinct from (new.status,new.lease) then return new; end if;
     fresh:=old.status='needs_clarification' and new.status='pending';
   end if;
 end if;
 insert into agent_private.bus_events as e(kind,id,owner_id,target,state,attempts)
 values(k,new.id,new.owner_id,dest,s,(s='claimed')::int)
 on conflict(kind,id) do update set state=s,changed_at=now(),
   attempts=case when fresh then 0 else e.attempts end + (s='claimed')::int,
   queued_at=case when fresh then now() else e.queued_at end,
   consumer=null,receipt=null;
 insert into public.agent_bus_ticks(owner_id) values(new.owner_id)
   on conflict(owner_id) do update set changed_at=clock_timestamp();
 if s='queued' then
   for r in
    update agent_private.bus_routes b set signal_at=now(),signal_day=current_date,
      signals=case when signal_day=current_date then signals+1 else 1 end
    from agent_private.connections c where b.id=c.id and c.owner_id=new.owner_id and c.expires_at>now()
      and exists(select 1 from public.studio_access where user_id=c.owner_id)
      and (c.id=dest or (c.app='workout' and ((k='reserve' and c.allow_reservations) or (k='result' and c.allow_result_logging))))
      and (b.signal_day is distinct from current_date or b.signals<360)
    returning b.id,b.topic
   loop
    begin
     perform realtime.send('{}'::jsonb,'wake','olt-'||r.topic,false);
    exception when others then
     update agent_private.bus_routes set signal_error_at=now() where id=r.id;
    end;
   end loop;
 end if;
 return new;
end $$;
revoke all on function agent_private.bus_track() from public,anon,authenticated;
create trigger bus_reserve after insert or update or delete on public.workout_reservations
 for each row execute function agent_private.bus_track('reserve');
create trigger bus_result after insert or update or delete on public.workout_result_logs
 for each row execute function agent_private.bus_track('result');
create trigger bus_ask after insert or update or delete on public.agent_requests
 for each row execute function agent_private.bus_track('ask');

-- Index outstanding work without editing or claiming a provider request.
insert into agent_private.bus_events(kind,id,owner_id,state,queued_at,changed_at)
select 'reserve',id,owner_id,case when status='awaiting_cancel' then 'waiting'
  when lease is not null then 'claimed' else 'queued' end,updated_at,updated_at
from public.workout_reservations where status in ('requested','booking','cancel_requested','awaiting_cancel')
 or (status='skipped' and withdraw_state='pending');
insert into agent_private.bus_events(kind,id,owner_id,state,queued_at,changed_at)
select 'result',id,owner_id,case when status='logging' then 'claimed' else 'queued' end,updated_at,updated_at
from public.workout_result_logs where status in ('logging','pending');
insert into agent_private.bus_events(kind,id,owner_id,target,state,queued_at,changed_at)
select 'ask',id,owner_id,connection_id,case when lease is not null then 'claimed' else 'queued' end,created_at,created_at
from public.agent_requests where answer is null and created_at>now()-interval '24 hours';

-- One read path for all paired workers. Recheck the authoritative source
-- under lock when claiming. Never pass a client-selected owner or topic.
create view agent_private.bus_ready as
select e.*,q.due,q.until_at,q.deadline from agent_private.bus_events e join (
 select 'reserve' as kind,id,session_start as due,leased_until as until_at,
   case when status='skipped' then session_start-interval '30 minutes'
        when status='cancel_requested' then 'infinity'::timestamptz else session_start end as deadline
 from public.workout_reservations where
   (status in ('requested','booking','cancel_requested') and session_start<=now()+interval '7 days')
   or (status='skipped' and withdraw_state='pending')
 union all select 'result',id,created_at,leased_until,'infinity'::timestamptz
 from public.workout_result_logs where status in ('pending','logging')
 union all select 'ask',id,created_at,leased_until,created_at+interval '24 hours'
 from public.agent_requests where answer is null
) q using(kind,id)
where e.state in ('queued','claimed');
revoke all on agent_private.bus_ready from public,anon,authenticated;

create function agent_private.agent_bus(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 token text:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
 c agent_private.connections; bucket timestamptz:=date_trunc('minute',now());
 today date:=(now() at time zone 'UTC')::date; channel_id uuid;
 r public.workout_reservations; j record; response_json jsonb; job jsonb; k text; job_id uuid; ticket uuid; n int;
begin
 if token is null or token !~ '^olt_[a-f0-9]{64}$' then return agent_private.request_error(401,'unauthorized'); end if;
 select * into c from agent_private.connections where expires_at>now()
   and fingerprint=encode(sha256(convert_to(token,'UTF8')),'hex') for update;
 if not found then return agent_private.request_error(401,'unauthorized'); end if;
 if not exists(select 1 from public.studio_access where user_id=c.owner_id) then
   return agent_private.request_error(403,'scope denied');
 end if;
 if c.request_day=today and c.request_day_calls>=360 then
   return agent_private.request_error(429,'daily limit',agent_private.retry_seconds(true));
 end if;
 if c.request_minute=bucket and c.request_minute_calls>=12 then
   return agent_private.request_error(429,'minute limit',agent_private.retry_seconds(false));
 end if;
 update agent_private.connections set last_used=now(), request_day=today,request_minute=bucket,
  request_day_calls=case when request_day=today then request_day_calls+1 else 1 end,
  request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end where id=c.id;
 begin
  if op='open' then
   insert into agent_private.bus_routes(id,opened_at) values(c.id,now())
     on conflict(id) do update set opened_at=now() returning topic into channel_id;
   return jsonb_build_object('topic','olt-'||channel_id,'expires_at',c.expires_at,'version',1);
  end if;
  if op in ('peek','claim') then
   if op='peek' then update agent_private.bus_routes set checked_at=now() where id=c.id; end if;
   select * into j from agent_private.bus_ready b
    where b.owner_id=c.owner_id and (b.target=c.id or (c.app='workout' and
     ((b.kind='reserve' and c.allow_reservations) or (b.kind='result' and c.allow_result_logging))))
    and b.deadline>now() and (b.until_at is null or b.until_at<=now()) and b.attempts<3
    order by case when b.kind='reserve' and b.due<now()+interval '1 day' then 0 else 1 end,
      b.queued_at,b.id limit 1;
   if not found then
    if op='claim' then update agent_private.bus_routes set checked_at=now() where id=c.id; end if;
    return 'null'::jsonb;
   end if;
   if op='peek' then return jsonb_build_object('kind',j.kind,'queued_at',j.queued_at); end if;
   k:=j.kind;
   if k='reserve' then
    select * into r from public.workout_reservations
      where id=j.id and owner_id=c.owner_id and (leased_until is null or leased_until<=now())
       and ((status in ('requested','booking') and session_start>now())
        or status='cancel_requested' or (status='skipped' and withdraw_state='pending'
          and not agent_private.workout_late_cancel(session_start))) for update skip locked;
    if not found then return 'null'::jsonb; end if;
    if r.status='cancel_requested' and exists(select from public.workout_reservations t
       where t.owner_id=r.owner_id and t.session_date=r.session_date and t.status='awaiting_cancel'
       and (t.session_start<=now() or (not t.late_cancel_accepted and agent_private.workout_late_cancel(r.session_start)))) then
      update public.workout_reservations set status='verifying',lease=null,leased_until=null,updated_at=now(),
        detail='Change stopped. Check the original booking and any late fee in PushPress.' where id=r.id;
      update public.workout_reservations set status='failed',updated_at=now()
       where owner_id=r.owner_id and session_date=r.session_date and status='awaiting_cancel';
      return 'null'::jsonb;
    end if;
    update public.workout_reservations set lease=gen_random_uuid(),leased_until=now()+interval '15 minutes',
      status=case when status='requested' then 'booking' else status end,updated_at=now(),
      detail=case when status='cancel_requested' then 'Cancellation claimed by worker' else detail end
      where id=r.id returning * into r;
    job:=jsonb_build_object('id',r.id,'lease',r.lease,'status',r.status,
      'session_start',r.session_start,'session_end',r.session_end,'session_date',r.session_date,
      'coach',r.coach,'source',r.source,'join_waitlist',r.join_waitlist,'class_type',r.class_type,
      'skipped',r.status='skipped','withdraw_state',r.withdraw_state,
      'kind',case when r.status='skipped' then 'skip_withdraw' else 'reservation' end);
   elsif k='ask' then
    update public.agent_requests set lease=gen_random_uuid(),leased_until=now()+interval '5 minutes'
     where id=j.id and connection_id=c.id and answer is null and created_at>now()-interval '24 hours'
       and (leased_until is null or leased_until<=now())
     returning jsonb_build_object('id',id,'lease',lease,'app',app,'agent',agent,
       'question',question,'context',context,'actions',c.allow_actions) into job;
   else
    update public.workout_result_logs set status='logging',lease=gen_random_uuid(),
      leased_until=now()+interval '15 minutes',updated_at=now()
    where id=j.id and owner_id=c.owner_id and status in ('pending','logging')
      and (leased_until is null or leased_until<=now())
    returning jsonb_build_object('id',id,'lease',lease,'session_date',session_date,
      'session_start',session_start,'division',division,'result_text',result_text,
      'clarification_question',clarification_question,'clarification_answer',clarification_answer) into job;
   end if;
   if job->>'id' is null then return 'null'::jsonb; end if;
   update agent_private.bus_events set consumer=c.id where kind=k and id=(job->>'id')::uuid
     and owner_id=c.owner_id and state='claimed' and attempts<=3 returning attempts into n;
   if not found then raise exception 'stale'; end if;
   update agent_private.bus_routes set checked_at=now() where id=c.id;
   return jsonb_build_object('kind',k,'version',1,'attempt',n,'job',job);
  end if;
  if op='complete' then
   k:=args->>'kind'; job_id:=(args->>'id')::uuid; ticket:=(args->>'lease')::uuid;
   select * into j from agent_private.bus_events where id=job_id and kind=k and owner_id=c.owner_id
    and consumer=c.id and (target=c.id or (c.app='workout' and
      ((k='reserve' and c.allow_reservations) or (k='result' and c.allow_result_logging))));
   if not found or ticket is null then raise exception 'stale'; end if;
   if j.receipt=ticket then return '{"ok":true,"duplicate":true}'::jsonb; end if;
   if j.state<>'claimed' then raise exception 'stale'; end if;
   if k='reserve' then
    response_json:=agent_private.workout_reserve_worker_metered_body('complete',args);
   elsif k='result' then
    response_json:=agent_private.workout_log_worker_metered_body('complete',args);
   else
    response_json:=agent_private.worker_metered_body('reply',args);
   end if;
   update agent_private.bus_events set consumer=c.id,receipt=ticket where kind=k and id=job_id;
   return jsonb_build_object('ok',true,'result',response_json);
  end if;
  raise exception 'invalid';
 exception when raise_exception or data_exception or integrity_constraint_violation then
  return agent_private.request_error(400,'invalid or stale operation');
 end;
end $$;
revoke all on function agent_private.agent_bus(text,jsonb) from public,authenticated;
grant execute on function agent_private.agent_bus(text,jsonb) to anon;
create function public.agent_bus(op text,args jsonb default '{}') returns jsonb
 language sql security invoker set search_path='' as $$select agent_private.agent_bus(op,args)$$;
revoke all on function public.agent_bus(text,jsonb) from public,authenticated;
grant execute on function public.agent_bus(text,jsonb) to anon;

create function agent_private.bus_health() returns jsonb language plpgsql stable
security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not exists(select from public.studio_access where user_id=actor and studio_role='owner') then
   raise exception 'unauthorized';
 end if;
 return jsonb_build_object(
 'routes',coalesce((select jsonb_agg(jsonb_build_object(
   'app',c.app,'agent',c.agent,'opened',r.opened_at,'checked',r.checked_at,
   'wake',r.signal_at,'error',r.signal_error_at,'signals',case when r.signal_day=current_date then r.signals else 0 end,
   'calls',case when c.request_day=current_date then c.request_day_calls else 0 end))
   from agent_private.connections c left join agent_private.bus_routes r on c.id=r.id
   where c.owner_id=actor and c.expires_at>now()),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(x) from
  (select e.kind,e.changed_at,e.attempts,
    case when b.deadline<=now() then 'expired'
     when b.attempts>=3 and coalesce(b.until_at,now())<=now() then 'stopped'
     when e.state='claimed' and b.until_at<=now() then 'retry' else e.state end as state
   from agent_private.bus_events e left join agent_private.bus_ready b using(kind,id)
   where e.owner_id=actor order by e.changed_at desc limit 20) x),'[]'::jsonb));
end $$;
revoke all on function agent_private.bus_health() from public,anon;
grant execute on function agent_private.bus_health() to authenticated;
create function public.agent_bus_health() returns jsonb language sql security invoker
 set search_path='' as $$select agent_private.bus_health()$$;
revoke all on function public.agent_bus_health() from public,anon;
grant execute on function public.agent_bus_health() to authenticated;
