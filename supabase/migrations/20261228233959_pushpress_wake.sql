-- Asynchronous, post-commit delivery. The database check is local and does
-- not invoke an Edge Function unless there is eligible, explicitly enabled work.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create function agent_private.pp_maintenance() returns void language plpgsql security definer set search_path='' as $$
declare a uuid;
begin
 -- Unfinished provider effects are never automatically replayed, even if
 -- the consumer was revoked in flight. Surface them for human reconciliation.
 update public.workout_reservations w set status=case when w.status='skipped' then 'skipped' else 'verifying' end,
   withdraw_state=case when w.status='skipped' then 'ineligible' else w.withdraw_state end,
   lease=null,leased_until=null,updated_at=now(),detail='PushPress response missing. Check the booking before retrying.'
   where w.leased_until='infinity' and w.updated_at<now()-interval '3 minutes'
    and exists(select from agent_private.pp_effect e where e.job=w.id and e.outcome='uncertain');
 update public.workout_reservations t set status='failed',updated_at=now()
  where t.status='awaiting_cancel' and exists(select from public.workout_reservations r
    where r.owner_id=t.owner_id and r.session_date=t.session_date and r.status='verifying'
      and r.detail='PushPress response missing. Check the booking before retrying.');
 update agent_private.pp_config s set mode='paused',problem='expired'
   where mode='live' and (expires<=now() or not exists(select from agent_private.connections c
    where c.id=s.connection_id and c.expires_at>now()));
 for a in select owner_id from agent_private.pp_config where mode='live' loop
   perform agent_private.pp_wake(a);
 end loop;
 delete from agent_private.pp_log where at<now()-interval '90 days';
end $$;
revoke all on function agent_private.pp_maintenance() from public,anon,authenticated;
create function agent_private.pp_later() returns void language plpgsql security definer set search_path='' as $$
declare t timestamptz:=now()+interval '2 minutes';
begin
 perform cron.schedule('olt-pp-followup',to_char(t at time zone 'UTC','MI HH24 DD MM')||' *',
  $job$select cron.unschedule('olt-pp-followup'); select agent_private.pp_maintenance();$job$);
end $$;
revoke all on function agent_private.pp_later() from public,anon,authenticated;
select cron.schedule('olt-pp-recovery','*/15 * * * *','select agent_private.pp_maintenance()');
