-- Store only a reference. Removing a pairing also removes its encrypted secret.
create table agent_private.account_credentials(
 connection_id uuid primary key references agent_private.connections(id) on delete cascade,
 provider text not null check(provider='pushpress'),
 secret_id uuid unique not null references vault.secrets(id) on delete restrict,
 stored_at timestamptz not null default now()
);
alter table agent_private.account_credentials enable row level security;
revoke all on agent_private.account_credentials from public,anon,authenticated,service_role;
create function agent_private.destroy_credential() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from vault.secrets where id=old.secret_id;
 return old;
end $$;
revoke all on function agent_private.destroy_credential() from public,anon,authenticated;
create trigger remove_account_secret after delete on agent_private.account_credentials
for each row execute function agent_private.destroy_credential();

-- Only the server adapter calls this, after owner authentication or nonce consumption.
create function public.olt_pushpress_credential(operation text, actor uuid, run_id uuid, candidate text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg agent_private.pp_config; ref uuid; value text;
begin
 if operation is null or operation not in ('resolve','import') or (actor is null)=(run_id is null)
 then raise exception 'denied'; end if;
 select p.* into cfg from agent_private.pp_config p join public.studio_access s on s.user_id=p.owner_id
 where s.studio_role='owner' and (p.owner_id=actor or (p.run=run_id and p.running_until>now()))
 for update of p;
 if not found then
   if operation='resolve' and exists(select from public.studio_access where user_id=actor and studio_role='owner')
   then return jsonb_build_object('source','environment'); end if;
   raise exception 'denied';
 end if;
 select secret_id into ref from agent_private.account_credentials where connection_id=cfg.connection_id and provider='pushpress';
 if operation='import' then
   if actor is null or cfg.mode not in ('read','live') or ref is not null or cfg.expires is null or cfg.expires<=now()
     or cfg.binding is null or candidate is null or length(candidate) not between 8 and 16384
     or cfg.binding<>encode(sha256(convert_to(candidate,'UTF8')),'hex')
     or not exists(select from agent_private.connections where id=cfg.connection_id and owner_id=actor and agent='pushpress' and expires_at>now())
     then raise exception 'check first'; end if;
   ref:=vault.create_secret(candidate);
   insert into agent_private.account_credentials(connection_id,provider,secret_id) values(cfg.connection_id,'pushpress',ref);
   return jsonb_build_object('source','vault');
 end if;
 if ref is null then return jsonb_build_object('source','environment'); end if;
 select decrypted_secret into value from vault.decrypted_secrets where id=ref;
 if value is null then raise exception 'inactive'; end if;
 return jsonb_build_object('source','vault','credential',value);
end $$;
revoke all on function public.olt_pushpress_credential from public,anon,authenticated;
grant execute on function public.olt_pushpress_credential to service_role;

-- Private schedules materialize into ordinary reminders. No provider calls.
create table agent_private.reminder_schedules(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 160),
 local_start timestamp not null, cadence text not null check(cadence in ('once','daily','weekly')),
 previous_slug uuid
);
create index schedule_next on agent_private.reminder_schedules(local_start);
create index schedule_owner on agent_private.reminder_schedules(owner_id);
alter table agent_private.reminder_schedules enable row level security;
revoke all on agent_private.reminder_schedules from public,anon,authenticated;
create function agent_private.run_reminder_schedules() returns void language plpgsql security definer set search_path='' as $$
declare s agent_private.reminder_schedules; pacific timestamp:=now() at time zone 'America/Los_Angeles'; slug_id uuid;
begin
 for s in select * from agent_private.reminder_schedules where local_start<=pacific order by local_start limit 100 for update skip locked loop
   slug_id:=s.previous_slug;
   if not exists(select from public.personal_reminders r where r.slug=slug_id and r.owner_id=s.owner_id and r.status='active') then
     insert into public.personal_reminders(owner_id,title,due_date) values(s.owner_id,s.title,pacific::date) returning slug into slug_id;
   end if;
   if s.cadence='once' then delete from agent_private.reminder_schedules where id=s.id;
   else
     loop
       s.local_start:=s.local_start+case when s.cadence='weekly' then interval '7 days' else interval '1 day' end;
       exit when s.local_start>pacific;
     end loop;
     update agent_private.reminder_schedules set local_start=s.local_start,previous_slug=slug_id where id=s.id;
   end if;
 end loop;
end $$;
revoke all on function agent_private.run_reminder_schedules from public,anon,authenticated,service_role;

create function agent_private.schedule_control(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); first_at timestamp; pacific timestamp:=now() at time zone 'America/Los_Angeles';
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'denied'; end if;
 if op='create' then
   perform pg_advisory_xact_lock(hashtextextended(actor::text,44));
   first_at:=(args->>'start')::timestamp;
   if (args->>'start') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$' or first_at<=pacific or first_at>pacific+interval '2 years'
     or (select count(*) from agent_private.reminder_schedules where owner_id=actor)>=20 then raise exception 'invalid schedule'; end if;
   insert into agent_private.reminder_schedules(owner_id,title,local_start,cadence)
     values(actor,btrim(args->>'title'),first_at,args->>'cadence');
 elsif op='cancel' then
   delete from agent_private.reminder_schedules where owner_id=actor and id=(args->>'id')::uuid;
   if not found then raise exception 'unavailable'; end if;
 elsif op is distinct from 'list' then raise exception 'invalid action';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'start',to_char(local_start,'YYYY-MM-DD HH24:MI'),'cadence',cadence) order by local_start)
 from agent_private.reminder_schedules where owner_id=actor),'[]'::jsonb);
end $$;
create function public.reminder_schedule(op text,args jsonb default '{}') returns jsonb language sql security invoker set search_path=''
 as $$select agent_private.schedule_control(op,args)$$;
revoke all on function agent_private.schedule_control,public.reminder_schedule from public,anon;
grant execute on function agent_private.schedule_control,public.reminder_schedule to authenticated;

-- Per-category read and snooze markers, no titles or provider payloads.
create table public.notification_marks(
 owner_id uuid default auth.uid() references auth.users on delete cascade,
 category text check(category in ('reminders','library','benefits','rentals','leases','workout','credentials','bus')),
 revision text not null check(length(revision)=32), muted_until timestamptz,
 primary key(owner_id,category)
);
alter table public.notification_marks enable row level security;
revoke all on public.notification_marks from public,anon,authenticated;
grant select,delete,insert(category,revision,muted_until),update(revision,muted_until,category) on public.notification_marks to authenticated;
create policy personal_marks on public.notification_marks to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());

create function agent_private.owner_alerts() returns table(category text, item text)
language sql stable security definer set search_path='' as $$
 with owner as (select user_id from public.studio_access where user_id=auth.uid() and studio_role='owner')
 select 'credentials',concat_ws('/',p.mode,p.problem,p.expires,c.expires_at)
 from agent_private.pp_config p join owner o on p.owner_id=o.user_id left join agent_private.connections c on c.id=p.connection_id
 where p.mode<>'off' and (p.problem is not null or p.mode='paused' or c.id is null or least(p.expires,c.expires_at)<=now()+interval '14 days')
 union all
 select 'bus',b.id::text from agent_private.bus_ready b join owner o on b.owner_id=o.user_id
 where b.attempts>=3 and b.until_at<=now() and b.deadline>now()
$$;
revoke all on function agent_private.owner_alerts from public,anon;
grant execute on function agent_private.owner_alerts to authenticated;

-- Source reads run under the signed-in user's existing table policies.
create function public.notification_feed() returns jsonb language sql stable security invoker set search_path='' as $$
 with clock as (select (now() at time zone 'America/Los_Angeles')::date as d), items(category,item) as (
  select 'reminders',slug::text||due_date::text from public.personal_reminders,clock where status='active' and due_date<=d
  union all select 'library',concat(id,status,deadline) from public.library_tracker_items,clock where status='ready' or deadline<=d+3
  union all select 'benefits',concat(id,priority,due_date) from public.benefit_tasks,clock where not done and (priority='urgent' or due_date<=d)
  union all select 'rentals',concat(id,date) from public.rental_entries,clock where kind='Reminder' and not done and date<=d
  union all select 'leases',concat(id,lease_end) from public.rental_properties,clock where lease_end between d and d+30
  union all select 'workout',concat(id,status,updated_at) from public.workout_reservations,clock
    where session_date>=d and status in ('failed','verifying','full') and not exists(select from public.workout_settings where not enabled)
  union all select * from agent_private.owner_alerts()
 ), grouped as (
   select category,count(*) as total,md5(string_agg(item,',' order by item)) as revision from items group by category
 )
 select coalesce(jsonb_agg(jsonb_build_object('category',g.category,'total',g.total,'revision',g.revision,
    'seen',m.revision is not null and m.muted_until is null,'snoozed',coalesce(m.muted_until>now(),false)) order by g.category),'[]'::jsonb)
 from grouped g left join public.notification_marks m using(category,revision)
$$;
revoke all on function public.notification_feed from public,anon;
grant execute on function public.notification_feed to authenticated;
select cron.schedule('olt-reminder-schedules','* * * * *','select agent_private.run_reminder_schedules()');

-- Only unclaimed Ask and result work may be deferred. Never defer reservations.
create function agent_private.bus_schedule(job_kind text, job_id uuid, minutes int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); target_time timestamptz; original_time timestamptz; deadline timestamptz;
begin
 if actor is null or not exists(select from public.studio_access where user_id=actor and studio_role='owner')
   or job_kind is null or job_kind not in ('ask','result') or minutes is null or minutes not in (0,15,60,240,720)
 then raise exception 'denied'; end if;
 target_time:=case when minutes>0 then now()+make_interval(mins=>minutes) end;
 if job_kind='ask' then
   select leased_until,created_at+interval '24 hours' into original_time,deadline from public.agent_requests r
   where r.owner_id=actor and r.id=job_id and answer is null and lease is null and exists(
    select from agent_private.connections c where c.id=r.connection_id and c.owner_id=actor and c.expires_at>coalesce(target_time,now())) for update;
 else
   select leased_until,'infinity'::timestamptz into original_time,deadline from public.workout_result_logs
   where owner_id=actor and id=job_id and status='pending' and lease is null for update;
 end if;
 if deadline is null or deadline<=coalesce(target_time,now())
   or (minutes=0 and coalesce(original_time,now())<=now()) or (minutes>0 and original_time>now())
 then raise exception 'unavailable'; end if;
 update agent_private.bus_events set changed_at=now()
 where kind=job_kind and id=job_id and owner_id=actor and attempts=0 and state='queued';
 if not found then raise exception 'unavailable'; end if;
 if job_kind='ask' then
   update public.agent_requests set leased_until=target_time where id=job_id and owner_id=actor;
 else
   update public.workout_result_logs set leased_until=target_time where id=job_id and owner_id=actor;
 end if;
 return agent_private.bus_control('status',null);
end $$;
create function public.agent_bus_schedule(job_kind text,job_id uuid,minutes int) returns jsonb language sql security invoker set search_path=''
 as $$select agent_private.bus_schedule(job_kind,job_id,minutes)$$;
revoke all on function agent_private.bus_schedule,public.agent_bus_schedule from public,anon;
grant execute on function agent_private.bus_schedule,public.agent_bus_schedule to authenticated;
