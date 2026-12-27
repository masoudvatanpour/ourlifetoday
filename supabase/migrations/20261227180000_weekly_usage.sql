-- On-demand, aggregate-only. No new activity history or browser telemetry.
create or replace function public.weekly_usage(weeks_back integer default 0, exclude_self boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  zone_name constant text := 'America/Los_Angeles';
  finish date;
  result jsonb;
begin
  if viewer is null or not exists (
    select 1 from public.studio_access where user_id = viewer and studio_role = 'owner'
  ) then
    raise insufficient_privilege using message = 'Report unavailable';
  end if;
  if weeks_back is null or weeks_back not between 0 and 51 or exclude_self is null then
    raise invalid_parameter_value using message = 'Invalid reporting week';
  end if;
  finish := date_trunc('week', now() at time zone zone_name)::date - 7 * weeks_back;
  with periods as (
    select i, finish - 7*(i+1) as monday,
      (finish - 7*(i+1))::timestamp at time zone zone_name as lo,
      (finish - 7*i)::timestamp at time zone zone_name as hi
    from generate_series(0,2) i
  ), accounts as (
    select id,created_at from auth.users where is_anonymous is not true
      and deleted_at is null and (not exclude_self or id <> viewer)
  ), activity as (
    select i,owner_id as account,'workout' as app,status as outcome
      from periods join public.workout_result_logs on created_at >= lo and created_at < hi
    union all
    select i,owner_id,'counter','positive' from periods join public.daily_counters
      on day >= monday and day < monday+7 where total > 0
    union all
    select i,owner_id,'reminder',status from periods join public.personal_reminders
      on updated_at >= lo and updated_at < hi
    union all
    select i,owner_id,'shopping','added' from periods join public.studio_list
      on created_at >= lo and created_at < hi
    union all
    select i,f.user_id,'goal',g.status from periods join public.goal_logs g
      on g.completed_at >= lo and g.completed_at < hi
      join public.kids k on k.id=g.kid_id join public.families f on f.id=k.family_id
  ), eligible as (
    select a.* from activity a join accounts u on u.id=a.account
  ), engaged as (
    select i,account,count(distinct app) as apps from eligible
    where (app='workout' and outcome='logged') or app in ('counter','shopping')
      or (app='reminder' and outcome='completed') or (app='goal' and outcome='approved')
    group by i,account
  )
  select jsonb_agg(jsonb_build_object(
    'start',p.monday,'end',p.monday+6,
    'accounts',(select count(*) from accounts where created_at < p.hi),
    'newAccounts',(select count(*) from accounts where created_at >= p.lo and created_at < p.hi),
    'families',(select count(*) from public.families f join accounts u on u.id=f.user_id where f.created_at < p.hi),
    'active',(select count(*) from engaged where i=p.i),
    'returning',(select count(*) from engaged a join engaged b on b.account=a.account and b.i=a.i+1 where a.i=p.i),
    'multi',(select count(*) from engaged where i=p.i and apps>1),
    'activated',(select count(*) from engaged e join accounts u on u.id=e.account where e.i=p.i and u.created_at >= p.lo and u.created_at < p.hi),
    'logged',counts.logged,'failed',counts.failed,'counters',counts.counters,
    'completed',counts.completed,'approved',counts.approved,'skipped',counts.skipped,
    'shopping',counts.shopping,
    'requests',(select count(*) from public.agent_requests r join accounts u on u.id=r.owner_id where r.created_at >= p.lo and r.created_at < p.hi)
  ) order by p.i) into result
  from periods p cross join lateral (
    select count(*) filter(where app='workout' and outcome='logged') logged,
      count(*) filter(where app='workout' and outcome='failed') failed,
      count(*) filter(where app='counter') counters,
      count(*) filter(where app='shopping') shopping,
      count(*) filter(where app='reminder' and outcome='completed') completed,
      count(*) filter(where app='goal' and outcome='approved') approved,
      count(*) filter(where app='goal' and outcome='skipped') skipped
    from eligible e where e.i=p.i
  ) counts where p.i<2;
  return result;
end;
$$;
revoke all on function public.weekly_usage(integer,boolean) from public, anon, authenticated;
grant execute on function public.weekly_usage(integer,boolean) to authenticated;
