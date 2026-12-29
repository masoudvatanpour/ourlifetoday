CREATE OR REPLACE FUNCTION agent_private.pp_wake(actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg agent_private.pp_config; nonce text:=gen_random_uuid()::text; today date:=(now() at time zone 'UTC')::date;
begin
 select * into cfg from agent_private.pp_config where owner_id=actor and mode='live' for update skip locked;
 if not found or cfg.connection_id is null or cfg.running_until>now() or cfg.resume_after>now()
  or (cfg.signal_hash is not null and cfg.sent>now()-interval '20 seconds') or (cfg.day=today and (cfg.wakes>=60 or cfg.api_calls>=104))
  or not exists(select from public.studio_access where user_id=actor and studio_role='owner')
  or not exists(select from agent_private.bus_ready b join agent_private.bus_events e using(kind,id) where b.owner_id=actor and b.kind='reserve'
   and (b.until_at is null or b.until_at<=now()) and b.deadline>now() and b.attempts<3
   and (pp_after is null or pp_after<=now())) then return; end if;
 update agent_private.pp_config set signal_hash=sha256(convert_to(nonce,'UTF8')),sent=now(),
    wakes=case when day=today then wakes+1 else 1 end,day=today,
    checks=case when day=today then checks else 0 end,api_calls=case when day=today then api_calls else 0 end
    where owner_id=actor;
 insert into agent_private.pp_log(owner_id,transition,outcome) values(actor,'wake','dispatched');
 perform net.http_post(url:=cfg.origin||'/functions/v1/olt-pushpress',body:='{}'::jsonb,
   headers:=jsonb_build_object('Content-Type','application/json','x-olt-wake',nonce),timeout_milliseconds:=65000);
exception when others then
 insert into agent_private.pp_log(owner_id,transition,outcome) values(actor,'wake','failed');
 update agent_private.pp_config set problem='dispatch' where owner_id=actor;
end $function$
;

CREATE OR REPLACE FUNCTION agent_private.bus_track()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   pp_after=case when fresh then null else e.pp_after end,consumer=null,receipt=null;
 insert into public.agent_bus_ticks(owner_id) values(new.owner_id)
   on conflict(owner_id) do update set changed_at=clock_timestamp();
 if s='queued' and k='reserve' and exists(select from agent_private.pp_config p where p.owner_id=new.owner_id and p.mode in ('live','paused')) then
   return new;
 end if;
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
end $function$
;

CREATE OR REPLACE FUNCTION agent_private.agent_bus(op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
     ((b.kind='reserve' and c.allow_reservations and not exists(select from agent_private.pp_config p where p.owner_id=c.owner_id and p.mode in ('live','paused'))) or (b.kind='result' and c.allow_result_logging))))
    and b.deadline>now() and (b.until_at is null or b.until_at<=now()) and b.attempts<3
    order by case
      when b.kind='reserve' and exists(select from public.workout_reservations x
        where x.id=b.id and x.status in ('cancel_requested','skipped')) then 0
      when b.kind='reserve' and exists(select from public.workout_reservations x
        where x.id=b.id and x.source='default' and x.session_start>now()+interval '1 day') then 2
      else 1 end,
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
end $function$
;

CREATE OR REPLACE FUNCTION agent_private.workout_reserve_worker_metered_body(op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  r public.workout_reservations;
  sess jsonb;
  created integer := 0;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex')
      and app = 'workout' and allow_reservations and expires_at > now()
      and owner_id in (select user_id from public.studio_access)
    for share;
  if not found then raise exception 'unauthorized'; end if;

  if op = 'schedule_sync' then
    if jsonb_typeof(args->'sessions') <> 'array'
       or jsonb_array_length(args->'sessions') > 200
       or octet_length(args::text) > 131072 then
      raise exception 'invalid or stale operation';
    end if;
    select jsonb_agg(s) into sess from jsonb_array_elements(args->'sessions') s
      where s->>'class_type' = 'CrossFit';
    insert into public.workout_schedule (id, payload, updated_at)
    values (1, jsonb_build_object('sessions', coalesce(sess,'[]'::jsonb),
      'checked_at', coalesce(args->>'checked_at', now()::text)), now())
    on conflict (id) do update set payload = excluded.payload, updated_at = now();
    for sess in select value from jsonb_array_elements(coalesce(
        (select payload->'sessions' from public.workout_schedule where id=1),'[]'::jsonb))
    loop
      if (sess->>'starts_at')::timestamptz > now()
         and (sess->>'starts_at')::timestamptz < now() + interval '8 days'
         and ((extract(isodow from (sess->>'date')::date) between 1 and 5
               and sess->>'local_time' = '11:30')
           or (extract(isodow from (sess->>'date')::date) = 6
               and sess->>'local_time' = '08:30'))
         and not exists (select 1 from public.workout_reservations
             where owner_id = c.owner_id and session_date = (sess->>'date')::date
               and status not in ('failed','expired'))
      then
        update public.workout_reservations
           set status = 'requested', detail = null, lease = null,
               leased_until = null, updated_at = now(),
               session_start = (sess->>'starts_at')::timestamptz,
               session_end = (sess->>'ends_at')::timestamptz,
               coach = sess->>'coach'
         where owner_id = c.owner_id
           and client_request_id = 'default-' || (sess->>'date')
           and status in ('failed','expired');
        insert into public.workout_reservations
          (owner_id, client_request_id, session_start, session_end, session_date, class_type, coach, source, join_waitlist)
        values (c.owner_id, 'default-' || (sess->>'date'), (sess->>'starts_at')::timestamptz,
          (sess->>'ends_at')::timestamptz, (sess->>'date')::date, 'CrossFit', sess->>'coach', 'default', true)
        on conflict do nothing;
        created := created + 1;
      end if;
    end loop;
    return jsonb_build_object('synced', 1, 'defaults_created', created);
  end if;

  if op = 'claim' and exists(select from agent_private.pp_config p where p.owner_id=c.owner_id and p.mode in ('live','paused')) then return 'null'::jsonb; end if;
  if op = 'claim' then
    -- A queued change may reach the fee window before the worker wakes up.
    for r in select old.* from public.workout_reservations old
      join public.workout_reservations target using(owner_id,session_date)
      where old.owner_id=c.owner_id and old.status='cancel_requested'
        and (old.leased_until is null or old.leased_until<=now()) and target.status='awaiting_cancel'
        and (target.session_start<=now() or
          (not target.late_cancel_accepted and agent_private.workout_late_cancel(old.session_start)))
      for update of old skip locked
    loop
      update public.workout_reservations set status='verifying', lease=null, leased_until=null, updated_at=now(),
        detail='Change stopped. Check the original booking and any late fee in PushPress.'
        where id=r.id;
      update public.workout_reservations set status='failed', updated_at=now()
        where owner_id=r.owner_id and session_date=r.session_date and status='awaiting_cancel';
    end loop;
    update public.workout_reservations set status='expired', updated_at=now()
      where owner_id = c.owner_id and status in ('requested','booking')
        and session_start <= now();
    update public.workout_reservations set lease = gen_random_uuid(),
      leased_until = now() + interval '15 minutes',
      detail = case when status='cancel_requested' then 'Cancellation claimed by worker' else detail end,
      status = case when status='requested' then 'booking' else status end,
      updated_at = now()
    where id = (select id from public.workout_reservations
      where owner_id = c.owner_id
        and (
          (status in ('requested','cancel_requested')
             or (status = 'booking' and leased_until <= now()))
          and session_start <= now() + interval '7 days'
          or (status = 'skipped' and withdraw_state = 'pending'
              and not agent_private.workout_late_cancel(session_start))
        )
        and (leased_until is null or leased_until <= now())
      order by (status='cancel_requested') desc, session_start limit 1 for update skip locked)
    returning * into r;
    if not found then return 'null'::jsonb; end if;
    return jsonb_build_object('id',r.id,'lease',r.lease,'status',r.status,
      'session_start',r.session_start,'session_end',r.session_end,
      'session_date',r.session_date,'coach',r.coach,'source',r.source,
      'join_waitlist',r.join_waitlist,'class_type',r.class_type,
      'skipped', r.status = 'skipped',
      'withdraw_state', r.withdraw_state,
      'kind', case when r.status = 'skipped' then 'skip_withdraw' else 'reservation' end);
  end if;

  if op = 'complete' then
    select * into r from public.workout_reservations
      where id = (args->>'id')::uuid and owner_id = c.owner_id
        and lease = (args->>'lease')::uuid and leased_until > now()
      for update;
    if r.id is null then raise exception 'invalid or stale operation'; end if;
    if r.status='cancel_requested' and exists (
      select 1 from public.workout_reservations where owner_id=r.owner_id
        and session_date=r.session_date and status='awaiting_cancel') then
      if args->>'status' is null or args->>'status' not in
        ('booked','waitlisted','full','failed','cancelled','verifying','requested') then
        raise exception 'invalid or stale operation';
      end if;
      -- Only a confirmed cancellation releases the new booking, in this transaction.
      update public.workout_reservations set
        status=case when args->>'status'='cancelled' then 'cancelled' else 'verifying' end,
        lease=null, leased_until=null, updated_at=now(),
        detail=case when args->>'status'<>'cancelled' then
          'Cancellation unconfirmed. Check PushPress before trying again.' end
        where id=r.id;
      update public.workout_reservations set
        status=case when args->>'status'='cancelled' and session_start>now()
          then 'requested' else 'failed' end, updated_at=now()
        where owner_id=r.owner_id and session_date=r.session_date and status='awaiting_cancel';
      return jsonb_build_object('ok',true,'claim_again',args->>'status'='cancelled');
    end if;
    if r.status = 'skipped' then
      if args->>'status' in ('withdrawn','cancelled') then
        update public.workout_reservations set withdraw_state = 'withdrawn',
          detail = left(args->>'detail', 500), lease = null, leased_until = null,
          updated_at = now()
        where id = r.id;
        return jsonb_build_object('ok', true, 'status', 'skipped', 'withdraw_state', 'withdrawn');
      end if;
      -- Booking finished after skip: keep skipped; queue withdraw if still eligible.
      if args->>'status' in ('booked','waitlisted','verifying') then
        update public.workout_reservations set
          status_before_skip = args->>'status',
          withdraw_state = case
            when agent_private.workout_late_cancel(r.session_start) then 'too_late'
            else 'pending' end,
          detail = left(args->>'detail', 500), lease = null, leased_until = null,
          updated_at = now()
        where id = r.id;
        return jsonb_build_object('ok', true, 'status', 'skipped');
      end if;
      update public.workout_reservations set lease = null, leased_until = null, updated_at = now()
        where id = r.id;
      return jsonb_build_object('ok', true, 'status', 'skipped');
    end if;
    if args->>'status' in
        ('booked','waitlisted','full','failed','cancelled','verifying','requested') then
      update public.workout_reservations set status = args->>'status',
        detail = left(args->>'detail', 500), lease = null, leased_until = null,
        updated_at = now()
      where id = r.id;
      return jsonb_build_object('ok', true);
    end if;
    raise exception 'invalid or stale operation';
  end if;

  raise exception 'invalid or stale operation';
end $function$
;

CREATE OR REPLACE FUNCTION public.olt_pp_control(op text, a jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 if op='status' then
   select * into cfg from agent_private.pp_config where owner_id=actor;
 elsif op='register' then
   select * into cfg from agent_private.pp_config where owner_id=actor for update;
 else
   select * into cfg from agent_private.pp_config where owner_id=actor for update;
 end if;
 if op='status' or op='register' then
   return jsonb_build_object('mode',coalesce(cfg.mode,'off'),'checked',cfg.checked,'expires',cfg.expires,
    'issue',cfg.problem,'wakes',case when cfg.day=today then cfg.wakes else 0 end,
    'calls',case when cfg.day=today then cfg.api_calls else 0 end,
    'pairingExpires',(select expires_at from agent_private.connections where id=cfg.connection_id),
    'history',coalesce((select jsonb_agg(x) from (select job,transition,session_start,outcome,pp_log.reason,duration_ms,calls,attempt,at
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
   perform agent_private.pp_wake(actor);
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
    lease=gen_random_uuid(),leased_until=now()+interval '100 seconds',updated_at=now() where id=r.id returning * into r;
   update agent_private.bus_events set consumer=c.id where kind='reserve' and id=r.id returning * into evt;
   k:=case when r.status='booking' then 'book' else 'cancel' end;
   select exists(select from agent_private.pp_effect where job=r.id and transition=k) into prior;
   insert into agent_private.pp_log(owner_id,job,transition,session_start,outcome,attempt)
    values(actor,r.id,k,r.session_start,'claimed',evt.attempts);
   return jsonb_build_object('replacement',(select jsonb_build_object('id',t.id,'start',t.session_start,'end',t.session_end,'waitlist',t.join_waitlist)
    from public.workout_reservations t where r.status='cancel_requested' and t.owner_id=actor and t.session_date=r.session_date and t.status='awaiting_cancel'),'id',r.id,'lease',r.lease,'session_date',r.session_date,'session_start',r.session_start,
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
   if r.status='cancel_requested' and (a->>'replacement_id')::uuid is distinct from
     (select t.id from public.workout_reservations t where t.owner_id=actor and t.session_date=r.session_date and t.status='awaiting_cancel' for update)
     then return 'false'; end if;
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
 if result='fallback' and reason='network' and evt.attempts<3 and not exists(
    select from agent_private.pp_effect where job=r.id and transition=k) then
   result:='defer';
   a:=a||jsonb_build_object('retry_at',now()+interval '20 seconds'*evt.attempts);
 end if;
 if result='defer' and (evt.attempts>=3 or (a->>'retry_at') is null) then result:='verifying'; end if;
 if reason in ('late','payment','penalty','ambiguous','absent','conflict','session','started','plan') then result:='verifying'; end if;
 if result='fallback' then result:='verifying'; end if;
 msg:=case when result in ('booked','cancelled','waitlisted') then 'PushPress confirmed'
   when result='defer' and reason='network' then 'Temporary connection failure. Retrying automatically.'
   when result='defer' then 'Booking window has not opened'
   when reason in ('late','penalty') then 'Stopped to avoid a possible late fee or credit loss. Check PushPress.'
   when reason in ('payment','plan') then 'Price or plan needs review. No purchase made.'
   when reason='window' then 'Booking window unavailable. Check PushPress.'
   when result='verifying' then 'Check PushPress before retrying. Automatic changes stopped.'
   else 'Check PushPress.' end;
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
   problem=case when result in ('fallback','verifying') then reason when result in ('booked','waitlisted','cancelled') then null else problem end where owner_id=actor;
 insert into agent_private.pp_log(owner_id,job,transition,session_start,outcome,reason,duration_ms,calls,attempt)
   values(actor,r.id,k,r.session_start,result,reason,(a->>'ms')::int,(a->>'calls')::int,evt.attempts);
 return jsonb_build_object('outcome',result,'claim_again',result='cancelled');
end $function$
;

select cron.schedule('olt-pp-recovery','*/2 * * * *','select agent_private.pp_maintenance()');
