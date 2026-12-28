-- Native service-bound consumer. No re-usable bus bearer, provider credentials,
-- member payloads or schedule data are stored by the executor.
alter table agent_private.connections drop constraint connections_agent_check;
alter table agent_private.connections add constraint connections_agent_check
 check (agent in ('codex','muse') or
 (agent='pushpress' and app='workout' and allow_reservations and not allow_result_logging and not allow_actions));

create table agent_private.pp_config(
 owner_id uuid primary key references public.studio_access(user_id) on delete cascade,
 connection_id uuid unique references agent_private.connections on delete set null,
 mode text not null default 'off' check(mode in ('off','read','live','paused')),
 origin text, checked timestamptz, expires timestamptz, binding text, problem text,
 signal_hash bytea, sent timestamptz, running_until timestamptz, run uuid,
 day date, wakes int default 0, checks int default 0, api_calls int default 0,
 resume_after timestamptz
);
create table agent_private.pp_log(
 id bigint generated always as identity primary key,
 owner_id uuid not null references public.studio_access(user_id) on delete cascade,
 job uuid, transition text not null, session_start timestamptz, outcome text not null,
 reason text, duration_ms int, calls int, attempt int, at timestamptz not null default now()
);
create table agent_private.pp_effect(
 job uuid references public.workout_reservations on delete cascade,
 transition text not null, sent_at timestamptz not null default now(), outcome text default 'uncertain',
 primary key(job,transition)
);
create index pp_log_owner on agent_private.pp_log(owner_id,at desc);
alter table agent_private.pp_config enable row level security;
alter table agent_private.pp_log enable row level security;
alter table agent_private.pp_effect enable row level security;
revoke all on agent_private.pp_config,agent_private.pp_log,agent_private.pp_effect from public,anon,authenticated;
alter table agent_private.bus_events add column pp_after timestamptz;

create function agent_private.pp_wake(actor uuid) returns void language plpgsql security definer set search_path='' as $$
declare cfg agent_private.pp_config; nonce text:=gen_random_uuid()::text; today date:=(now() at time zone 'UTC')::date;
begin
 select * into cfg from agent_private.pp_config where owner_id=actor and mode='live' for update skip locked;
 if not found or cfg.connection_id is null or cfg.running_until>now() or cfg.resume_after>now()
  or cfg.sent>now()-interval '20 seconds' or (cfg.day=today and cfg.wakes>=60)
  or not exists(select from public.studio_access where user_id=actor and studio_role='owner')
  or not exists(select from agent_private.bus_ready b join agent_private.bus_events e using(kind,id) where b.owner_id=actor and b.kind='reserve'
   and (b.until_at is null or b.until_at<=now()) and b.deadline>now() and b.attempts<3
   and (pp_after is null or pp_after<=now())) then return; end if;
 update agent_private.pp_config set signal_hash=sha256(convert_to(nonce,'UTF8')),sent=now(),
    wakes=case when day=today then wakes+1 else 1 end,day=today,
    checks=case when day=today then checks else 0 end,api_calls=case when day=today then api_calls else 0 end
    where owner_id=actor;
 perform net.http_post(url:=cfg.origin||'/functions/v1/olt-pushpress',body:='{}'::jsonb,
   headers:=jsonb_build_object('Content-Type','application/json','x-olt-wake',nonce),timeout_milliseconds:=65000);
exception when others then
 update agent_private.pp_config set problem='dispatch' where owner_id=actor;
end $$;
revoke all on function agent_private.pp_wake(uuid) from public,anon,authenticated;
create function agent_private.pp_hint() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='reserve' and new.state='queued' then perform agent_private.pp_wake(new.owner_id); end if;
 return new;
end $$;
revoke all on function agent_private.pp_hint() from public,anon,authenticated;
create trigger pp_hint after insert or update of state on agent_private.bus_events
 for each row execute function agent_private.pp_hint();

-- PostgREST is service-only. Browser identity is verified by the Edge Function.
create function public.olt_pp_control(op text,a jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 cfg agent_private.pp_config; actor uuid; cid uuid; origin_url text:=a->>'origin';
 r public.workout_reservations; evt agent_private.bus_events; k text; reason text:=a->>'reason';
 result text:=a->>'outcome'; msg text; prior boolean; ticket uuid; c agent_private.connections;
 today date:=(now() at time zone 'UTC')::date; bucket timestamptz:=date_trunc('minute',now());
begin
 select user_id into actor from public.studio_access where studio_role='owner';
 if actor is null then raise exception 'denied'; end if;
 if op in ('status','register','disable','check','enable') then
   if actor is distinct from (a->>'user')::uuid then raise exception 'denied'; end if;
   if op='register' then
     if origin_url is null or origin_url !~ '^https://[a-z0-9]{20}[.]supabase[.]co$' then raise exception 'origin'; end if;
     insert into agent_private.pp_config(owner_id) values(actor) on conflict do nothing;
     select * into cfg from agent_private.pp_config where owner_id=actor for update;
     if cfg.connection_id is null then
       insert into agent_private.connections(owner_id,app,agent,fingerprint,allow_reservations,allow_result_logging,allow_actions,expires_at)
        values(actor,'workout','pushpress',encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'),true,false,false,now()+interval '30 days')
        returning id into cid;
       update agent_private.pp_config set connection_id=cid,mode='read',origin=origin_url,problem=null,checked=null,binding=null,expires=null where owner_id=actor;
     end if;
   end if;
 end if;
 select * into cfg from agent_private.pp_config where owner_id=actor for update;
 if op='status' or op='register' then
   return jsonb_build_object('mode',coalesce(cfg.mode,'off'),'checked',cfg.checked,'expires',cfg.expires,
    'issue',cfg.problem,'wakes',case when cfg.day=today then cfg.wakes else 0 end,
    'calls',case when cfg.day=today then cfg.api_calls else 0 end,
    'pairingExpires',(select expires_at from agent_private.connections where id=cfg.connection_id),
    'history',coalesce((select jsonb_agg(x) from (select transition,session_start,outcome,pp_log.reason,duration_ms,calls,attempt,at
      from agent_private.pp_log where owner_id=actor order by id desc limit 25)x),'[]'::jsonb));
 end if;
 if op='disable' then
   update agent_private.pp_config set mode='off',binding=null,signal_hash=null,run=null,running_until=null,checked=null where owner_id=actor;
   delete from agent_private.connections where id=cfg.connection_id and agent='pushpress';
   return 'true';
 end if;
 if cfg.connection_id is null then raise exception 'inactive'; end if;
 select * into c from agent_private.connections where id=cfg.connection_id and owner_id=actor and agent='pushpress' and expires_at>now() for update;
 if not found then raise exception 'inactive'; end if;
 if cfg.day is distinct from today then
   update agent_private.pp_config set day=today,wakes=0,checks=0,api_calls=0 where owner_id=actor returning * into cfg;
 end if;
 if op='check' then
   if cfg.mode='live' or cfg.checks>=8 or cfg.running_until>now() or cfg.api_calls>=120 then raise exception 'busy'; end if;
   update agent_private.pp_config set checks=checks+1,mode='read',run=gen_random_uuid(),running_until=now()+interval '90 seconds',
    checked=null,binding=null,signal_hash=null where owner_id=actor returning run into ticket;
   return jsonb_build_object('run',ticket);
 end if;
 if op='enable' then
   if cfg.mode<>'read' or cfg.checked is null or cfg.checked<now()-interval '10 minutes' or cfg.expires<=now()
     or cfg.binding is distinct from a->>'binding' or cfg.binding is null then raise exception 'check first'; end if;
   update agent_private.pp_config set mode='live',resume_after=null where owner_id=actor;
   update agent_private.bus_events set pp_after=null where owner_id=actor and kind='reserve' and pp_after='infinity';
   perform agent_private.pp_wake(actor);
   return 'true';
 end if;
 if op='start' then
   if cfg.mode<>'live' or cfg.signal_hash is null or cfg.signal_hash is distinct from sha256(convert_to(a->>'nonce','UTF8'))
     or cfg.sent<now()-interval '90 seconds' or cfg.running_until>now() then raise exception 'denied'; end if;
   update agent_private.pp_config set signal_hash=null,run=gen_random_uuid(),running_until=now()+interval '100 seconds'
     where owner_id=actor returning run into ticket;
   return jsonb_build_object('run',ticket,'binding',cfg.binding);
 end if;
 if cfg.run is null or cfg.run is distinct from (a->>'run')::uuid or cfg.running_until<=now() then raise exception 'stale'; end if;
 if op in ('health','halt') then
   update agent_private.pp_config set mode=case when op='health' then 'read' else 'paused' end,
     checked=case when op='health' then now() end,binding=a->>'binding',expires=(a->>'expires')::timestamptz,
     problem=reason,run=null,running_until=null,api_calls=api_calls+coalesce((a->>'calls')::int,0)
    where owner_id=actor;
   insert into agent_private.pp_log(owner_id,transition,outcome,reason,duration_ms,calls,attempt)
    values(actor,'health',op,reason,(a->>'ms')::int,(a->>'calls')::int,1);
   return 'true';
 end if;
 if cfg.mode<>'live' then raise exception 'paused'; end if;
 if op='end' then
   update agent_private.pp_config set run=null,running_until=null where owner_id=actor;
   if coalesce((a->>'more')::boolean,false) and to_regprocedure('agent_private.pp_later()') is not null then
     perform agent_private.pp_later();
   end if;
   return 'true';
 end if;
 if op in ('claim','finish') then
   if (c.request_day=today and c.request_day_calls>=case when op='claim' then 359 else 360 end)
    or (c.request_minute=bucket and c.request_minute_calls>=case when op='claim' then 11 else 12 end)
    then return null; end if;
   update agent_private.connections set last_used=now(), request_minute=bucket,request_day=today,
     request_minute_calls=case when request_minute=bucket then request_minute_calls+1 else 1 end,
     request_day_calls=case when request_day=today then request_day_calls+1 else 1 end where id=c.id;
 end if;
 if op='claim' then
   if cfg.api_calls>=104 or cfg.resume_after>now() then return null; end if;
   select w.* into r from agent_private.bus_ready b join agent_private.bus_events e using(kind,id) join public.workout_reservations w on w.id=b.id
    where b.kind='reserve' and b.owner_id=actor and w.owner_id=actor and b.attempts<3 and b.deadline>now()
     and (e.pp_after is null or e.pp_after<=now()) and (b.until_at is null or b.until_at<=now())
     and w.class_type='CrossFit' and w.session_start>now()
    order by (w.status='cancel_requested') desc,(w.source='user') desc,w.session_start limit 1 for update of w skip locked;
   if not found then return null; end if;
   if r.status='cancel_requested' and exists(select from public.workout_reservations
      where owner_id=actor and session_date=r.session_date and status='awaiting_cancel' and session_start<=now()) then
     update public.workout_reservations set status='verifying',detail='Replacement expired. Check PushPress.',updated_at=now() where id=r.id;
     update public.workout_reservations set status='failed',updated_at=now() where owner_id=actor and session_date=r.session_date and status='awaiting_cancel';
     return null;
   end if;
   update public.workout_reservations set status=case when status='requested' then 'booking' else status end,
    lease=gen_random_uuid(),leased_until=now()+interval '15 minutes',updated_at=now() where id=r.id returning * into r;
   update agent_private.bus_events set consumer=c.id where kind='reserve' and id=r.id returning * into evt;
   k:=case when r.status='booking' then 'book' else 'cancel' end;
   select exists(select from agent_private.pp_effect where job=r.id and transition=k) into prior;
   return jsonb_build_object('id',r.id,'lease',r.lease,'session_date',r.session_date,'session_start',r.session_start,
    'session_end',r.session_end,'class_type',r.class_type,'status',r.status,'join_waitlist',r.join_waitlist,
    'kind',case when r.status='skipped' then 'skip_withdraw' else 'reservation' end,'previous_attempt',prior);
 end if;
 select * into r from public.workout_reservations where id=(a->>'id')::uuid and owner_id=actor and
   lease=(a->>'lease')::uuid and leased_until>now() for update;
 if not found then raise exception 'stale'; end if;
 select * into evt from agent_private.bus_events where id=r.id and kind='reserve' and consumer=c.id and state='claimed';
 if not found then raise exception 'stale'; end if;
 if r.status is distinct from a->>'expected' then raise exception 'stale'; end if;
 k:=case when r.status='booking' then 'book' else 'cancel' end;
 if op='fence' then
   if r.session_start<=now() or (k='cancel' and r.session_start<=now()+interval '31 minutes') then return 'false'; end if;
   insert into agent_private.pp_effect(job,transition) values(r.id,k) on conflict do nothing;
   if not found then return 'false'; end if;
   -- A crash after sending must never turn into an automatic second write.
   -- Freeze this lease for reconciliation until a confirmed finish or manual review.
   update public.workout_reservations set leased_until='infinity',
     detail='PushPress verification pending. Check PushPress if this persists.',updated_at=now() where id=r.id;
   return 'true';
 end if;
 if op<>'finish' or result not in ('booked','waitlisted','cancelled','verifying','defer','fallback') then raise exception 'invalid'; end if;
 if (k='book' and result='cancelled') or (k='cancel' and result in ('booked','waitlisted')) then raise exception 'invalid'; end if;
 if reason in ('late','payment','penalty','ambiguous','absent','conflict','session','started','plan') then result:='verifying'; end if;
 if result='fallback' and exists(select from agent_private.pp_effect where job=r.id and transition=k) then result:='verifying'; end if;
 msg:=case when result in ('booked','cancelled','waitlisted') then 'PushPress confirmed'
   when result='defer' then 'Booking window has not opened'
   when reason in ('late','penalty') then 'Stopped to avoid a possible late fee or credit loss. Check PushPress.'
   when reason in ('payment','plan') then 'Price or plan needs review. No purchase made.'
   when result='verifying' then 'Check PushPress before retrying. Automatic changes stopped.'
   else 'Manual review needed. Sent back to the reservation queue.' end;
 update agent_private.pp_effect set outcome=result where job=r.id and transition=k;
 update public.workout_reservations set
   status=case when r.status='skipped' then 'skipped'
     when result in ('defer','fallback') then case when k='book' then 'requested' else 'cancel_requested' end
     else result end,
   withdraw_state=case when r.status<>'skipped' then withdraw_state when result='cancelled' then 'withdrawn'
     when result='verifying' then 'ineligible' else 'pending' end,
   detail=msg,updated_at=now(),lease=null,leased_until=null where id=r.id;
 if result in ('cancelled','verifying') and r.status='cancel_requested' then
   update public.workout_reservations set status=case when result='cancelled' and session_start>now() then 'requested' else 'failed' end,
    updated_at=now() where owner_id=actor and session_date=r.session_date and status='awaiting_cancel';
 end if;
 update agent_private.bus_events set consumer=c.id,receipt=r.lease,
   pp_after=case when result='defer' then (a->>'retry_at')::timestamptz when result='fallback' then 'infinity'::timestamptz end
   where kind='reserve' and id=r.id;
 update agent_private.pp_config set api_calls=api_calls+(a->>'calls')::int,
   mode=case when reason in ('auth','expired','identity','schema','backoff','limit') then 'paused' else mode end,
   run=case when reason in ('auth','expired','identity','schema','backoff','limit') then null else run end,
   running_until=case when reason in ('auth','expired','identity','schema','backoff','limit') then null else running_until end,
   problem=case when result in ('fallback','verifying') then reason else problem end where owner_id=actor;
 insert into agent_private.pp_log(owner_id,job,transition,session_start,outcome,reason,duration_ms,calls,attempt)
   values(actor,r.id,k,r.session_start,result,reason,(a->>'ms')::int,(a->>'calls')::int,evt.attempts);
 return jsonb_build_object('outcome',result,'claim_again',result='cancelled');
end $$;
revoke all on function public.olt_pp_control(text,jsonb) from public,anon,authenticated;
grant execute on function public.olt_pp_control(text,jsonb) to service_role;
