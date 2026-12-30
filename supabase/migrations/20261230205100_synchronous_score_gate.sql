create table agent_private.score_runs (
 request_id uuid primary key, started timestamptz default now() not null,
 finished timestamptz, calls integer default 0, outcome text default 'started'
);
revoke all on agent_private.score_runs from public,anon,authenticated;
create function public.olt_score_gate(actor uuid, request_id_arg uuid, fingerprint text, action text, n integer default 0)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from agent_private.pp_config p join public.studio_access s on s.user_id=p.owner_id
 join agent_private.connections c on c.id=p.connection_id and c.owner_id=p.owner_id
 join public.workout_settings w on w.owner_id=p.owner_id and w.enabled
 where p.owner_id=actor and s.studio_role='owner' and p.mode='live' and p.binding=fingerprint
 and p.expires>now() and c.expires_at>now() and c.agent='pushpress' and p.problem is null) then return false; end if;
 perform pg_advisory_xact_lock(67125017);
 if action='start' then
 delete from agent_private.score_runs where started<now()-interval '30 days';
 if exists(select from agent_private.score_runs where finished is null and started>now()-interval '90 seconds')
 or (select count(*) from agent_private.score_runs where started>now()-interval '24 hours')>=24 then return false; end if;
 insert into agent_private.score_runs(request_id) values(request_id_arg) on conflict do nothing;
 return found;
 elsif action='check' then
 return exists(select from agent_private.score_runs where request_id=request_id_arg and finished is null and started>now()-interval '60 seconds');
 elsif action in ('read','verified','failed','uncertain') then
 update agent_private.score_runs set finished=now(),calls=n,outcome=action where request_id=request_id_arg and finished is null;
 return found;
 end if;
 return false;
end $$;
revoke all on function public.olt_score_gate(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.olt_score_gate(uuid,uuid,text,text,integer) to service_role;