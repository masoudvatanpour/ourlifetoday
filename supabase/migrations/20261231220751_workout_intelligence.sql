begin;

-- Only preserve programming needed to distinguish repeat workouts. No rosters.
create function agent_private.exercise_key(label text) returns text
language sql immutable strict set search_path='' as $$
 select btrim(regexp_replace(lower(label),'[^[:alnum:]]+',' ','g'))
$$;
create table agent_private.gym_program(
 day date primary key, parts jsonb not null, imported timestamptz not null
);
create table agent_private.training_import(
 athlete uuid references auth.users(id) on delete cascade, day date not null,
 title text not null, name_key text not null, kind text not null, division text not null,
 unit text not null, sets jsonb not null, variant text not null, imported timestamptz not null default now(),
 primary key(athlete,day,name_key,kind,division)
);
create table agent_private.training_invites(
 viewer uuid primary key references public.studio_access(user_id) on delete cascade,
 invite uuid not null unique default gen_random_uuid(), expires timestamptz not null,
 label text not null
);
create table agent_private.training_shares(
 athlete uuid not null references auth.users(id) on delete cascade,
 viewer uuid not null references public.studio_access(user_id) on delete cascade,
 label text not null, alias text, direct boolean not null, pool boolean not null,
 accepted timestamptz not null default now(), expires timestamptz not null default now()+interval '90 days',
 primary key(athlete,viewer), check(athlete<>viewer and (direct or pool) and (not direct or alias is not null))
);
create unique index training_alias on agent_private.training_shares(viewer,lower(alias)) where direct;
create index training_pool on agent_private.training_shares(viewer,expires) where pool;
alter table agent_private.gym_program enable row level security;
alter table agent_private.training_import enable row level security;
alter table agent_private.training_invites enable row level security;
alter table agent_private.training_shares enable row level security;
revoke all on agent_private.gym_program,agent_private.training_import,agent_private.training_invites,
 agent_private.training_shares from public,anon,authenticated;

-- Turning Workouts off ends existing sharing. Re-enabling cannot restart it.
create function agent_private.end_training_shares() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from agent_private.training_shares where viewer=old.owner_id or athlete=old.owner_id;
 delete from agent_private.training_invites where viewer=old.owner_id;
 return new;
end $$;
create trigger clear_training_shares after update of enabled on public.workout_settings
 for each row when (old.enabled and not new.enabled) execute function agent_private.end_training_shares();

create function agent_private.capture_program(doc jsonb, stamp timestamptz)
returns void language sql set search_path='' as $$
 insert into agent_private.gym_program(day,parts,imported)
 select distinct on (d->>'date') (d->>'date')::date,
  (select jsonb_agg(jsonb_build_object(
    'name',left(coalesce(p->>'name',p->>'kind'),140),'kind',left(p->>'kind',50),'cap',left(p->>'cap',100),
    -- A change to weights in a coaching note must also separate versions.
    'instructions',md5(coalesce((select jsonb_agg(jsonb_build_array(m->>'note',m#>>'{scaled,note}') order by mi)::text
       from jsonb_array_elements(case when jsonb_typeof(p->'movements')='array' then p->'movements' else '[]' end)
       with ordinality as hints(m,mi) where mi<=25),'')),
    'movements',(select jsonb_agg(jsonb_build_object('name',left(m->>'name',80),'total',left(m->>'total',100),
       'scaled',left(m#>>'{scaled,total}',100),'alternative',left(m#>>'{scaled,name}',80)) order by mi)
       from jsonb_array_elements(case when jsonb_typeof(p->'movements')='array' then p->'movements' else '[]' end)
       with ordinality as moves(m,mi) where mi<=25)) order by pi)
   from jsonb_array_elements(case when jsonb_typeof(d->'parts')='array' then d->'parts' else '[]' end) with ordinality as parts(p,pi) where pi<=12),stamp
 from jsonb_array_elements(coalesce(doc->'days','[]')||coalesce(doc->'history','[]')) with ordinality as days(d,di)
 where d->>'date' ~ '^[12][0-9]{3}-[01][0-9]-[0-3][0-9]$' and pg_input_is_valid(d->>'date','date')
   and case when jsonb_typeof(d->'parts')='array' then jsonb_array_length(d->'parts')>0 else false end
 order by d->>'date',di
 on conflict(day) do update set parts=excluded.parts,imported=excluded.imported
 where agent_private.gym_program.parts is distinct from excluded.parts
$$;
create function agent_private.on_training_feed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.id=1 then perform agent_private.capture_program(new.payload,new.updated_at); end if;
 return new;
end $$;
create trigger archive_training after insert or update of payload on public.workout_feed
 for each row execute function agent_private.on_training_feed();
select agent_private.capture_program(payload,updated_at) from public.workout_feed where id=1;

-- Limit imported results to the same unambiguous numeric formats as the score form.
create function agent_private.training_valid(k text, u text, pairs jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare v jsonb; a numeric; b numeric;
begin
 if k is null or k not in ('weight','rounds','time','reps') or
    (case when k='weight' then u not in ('lb','kg') else u<>'' end) or u is null or
    jsonb_typeof(pairs) is distinct from 'array' or jsonb_array_length(pairs) not between 1 and 20 or
    (k<>'weight' and jsonb_array_length(pairs)<>1) then return false; end if;
 for v in select value from jsonb_array_elements(pairs) loop
  if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)<>2 or
     jsonb_typeof(v->0) is distinct from 'number' or
     jsonb_typeof(v->1) is distinct from (case when k='reps' then 'null' else 'number' end) then return false; end if;
  a:=(v->>0)::numeric; b:=(v->>1)::numeric;
  if a<>trunc(a) or a not between 0 and 9999 or
     (k='weight' and (a=0 or b<=0 or b>2000 or b<>round(b,2))) or
     (k='reps' and a=0) or (k in ('rounds','time') and (a+b=0 or b<>trunc(b) or b not between 0 and
        (case when k='time' then 59 else 9999 end))) then return false; end if;
 end loop;
 return true;
end $$;

-- One shared projection for personal and peer calculations. Notes never enter peer outputs.
create function agent_private.training_rows(who uuid)
returns table(day date, title text, name_key text, kind text, division text, unit text, pairs jsonb,
 variant text, origin text, note text, value numeric, scheme text, movements jsonb)
language sql stable set search_path='' as $$
 with native as (
  select d.session_date as day,left(coalesce(nullif(s->>'title',''),'Workout'),140) as title,
    agent_private.exercise_key(coalesce(nullif(s->>'title',''),'Workout')) as name_key,
    case regexp_replace(regexp_replace(lower(s->>'type'),'[^a-z]','','g'),'^for','')
     when 'time' then 'time' when 'weight' then 'weight' when 'reps' then 'reps'
     when 'roundsreps' then 'rounds' when 'roundsandreps' then 'rounds' when 'roundsplusreps' then 'rounds' end as kind,
    lower(s->>'division') as division,
    case when lower(s->>'type') like '%weight%' then case s->>'unit' when 'IMPERIAL' then 'lb' when 'METRIC' then 'kg' else '?' end else '' end as unit,
    (select jsonb_agg(jsonb_build_array(v->'primaryScore',v->'secondaryScore') order by i)
      from jsonb_array_elements(case when jsonb_typeof(s->'sets')='array' then s->'sets' else '[]' end)
      with ordinality as detail(v,i) where i<=20) as pairs,
    '' as variant,'PushPress' as origin,left(s->>'note',1200) as note
  from public.workout_score_days d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.scores)='array' then d.scores else '[]' end) s
  where d.owner_id=who
 ), combined as (
  select * from native
  union all
  select t.day,t.title,t.name_key,t.kind,t.division,t.unit,t.sets,t.variant,'personal import',null
  from agent_private.training_import t where t.athlete=who and not exists
    (select from native n where (n.day,n.name_key,n.kind,n.division)=(t.day,t.name_key,t.kind,t.division))
 ), identified as (
  select r.*, nullif(part.p->'movements','null'::jsonb) as movements,
   case when r.variant<>'' then 'entered:'||r.variant
    when jsonb_array_length(nullif(part.p->'movements','null'::jsonb))>0 then 'program:'||md5((part.p-'name'-'kind')::text)
    else '' end as edition
  from combined r left join agent_private.gym_program g on g.day=r.day
  left join lateral (
    select (jsonb_agg(x)->0) p from jsonb_array_elements(g.parts) x where
      agent_private.exercise_key(x->>'name')=r.name_key or
      (r.kind='weight' and r.name_key like 'strength%' and lower(x->>'kind')='strength')
    having count(*)=1
  ) part on true
 )
 select r.day,r.title,r.name_key,r.kind,r.division,r.unit,r.pairs,r.edition,r.origin,r.note,
  case when agent_private.training_valid(r.kind,r.unit,r.pairs) then
   case r.kind when 'time' then (r.pairs#>>'{0,0}')::numeric*60+(r.pairs#>>'{0,1}')::numeric
    when 'rounds' then (r.pairs#>>'{0,0}')::numeric*10000+(r.pairs#>>'{0,1}')::numeric
    when 'reps' then (r.pairs#>>'{0,0}')::numeric
    when 'weight' then (select max((v->>1)::numeric) from jsonb_array_elements(r.pairs) v) end end,
  case when r.kind='weight' then (select string_agg(v->>0,',' order by i)
    from jsonb_array_elements(r.pairs) with ordinality s(v,i)) else '' end,r.movements
 from identified r
$$;


-- Each invite is scoped to one Studio owner, expires and is consumed once.
-- The participant controls both choices separately and can stop sharing at any time.
create function agent_private.training_manage(action text, data jsonb)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='5s' as $$
declare
 uid uuid:=auth.uid(); owner_role boolean; item jsonb; consent agent_private.training_invites;
 label_input text:=btrim(data->>'label'); tag text:=btrim(data->>'alias');
 direct_ok boolean:=coalesce(data->'direct'='true'::jsonb,false);
 pool_ok boolean:=coalesce(data->'pool'='true'::jsonb,false);
 log_day date; entry text; variant_text text; count_rows int:=0; code uuid;
begin
 if uid is null or (auth.jwt()#>>'{app_metadata,provider}') is distinct from 'google' then
  raise exception 'Google sign-in required'; end if;
 select exists(select from public.studio_access where user_id=uid and studio_role='owner') into owner_role;
 if action not in ('revoke','erase','cancel_invite') and not exists(
  select from public.workout_settings where owner_id=uid and enabled) then raise exception 'Workouts disabled'; end if;
 if action in ('import','erase','join','revoke') then
  perform pg_advisory_xact_lock(hashtextextended(uid::text,718));
 end if;
 if action='import' then
  if octet_length(data::text)>400000 or data->'mine' is distinct from 'true'::jsonb or
    jsonb_typeof(data->'rows') is distinct from 'array' or jsonb_array_length(data->'rows') not between 1 and 500
    then raise exception 'Invalid import'; end if;
  if exists(select from jsonb_array_elements(data->'rows') x
    group by x->>'date',agent_private.exercise_key(x->>'title'),x->>'kind',x->>'division' having count(*)>1)
   then raise exception 'Duplicate score in file'; end if;
  for item in select value from jsonb_array_elements(data->'rows') loop
   log_day:=(item->>'date')::date; entry:=btrim(item->>'title'); variant_text:=lower(btrim(coalesce(item->>'variant','')));
   if log_day is null or log_day<'1900-01-01' or log_day>(now() at time zone 'America/Los_Angeles')::date or
      log_day::text<>item->>'date' or coalesce(length(entry),0) not between 1 and 140 or
      agent_private.exercise_key(entry)='' or entry ~ '[[:cntrl:]]' or length(variant_text)>120 or
      coalesce(item->>'division','') not in ('rx','scaled') or
      not agent_private.training_valid(item->>'kind',item->>'unit',item->'sets') then raise exception 'Invalid result'; end if;
   insert into agent_private.training_import(athlete,day,title,name_key,kind,division,unit,sets,variant)
     values(uid,log_day,entry,agent_private.exercise_key(entry),item->>'kind',item->>'division',item->>'unit',item->'sets',variant_text)
   on conflict(athlete,day,name_key,kind,division) do update set title=excluded.title,unit=excluded.unit,sets=excluded.sets,
    variant=excluded.variant,imported=now();
   count_rows:=count_rows+1;
  end loop;
  if (select count(*) from agent_private.training_import where athlete=uid)>20000 then raise exception 'History limit reached'; end if;
  return jsonb_build_object('accepted',count_rows);
 elsif action='erase' then
  delete from agent_private.training_import where athlete=uid;
  return '{"ok":true}';
 elsif action='invite' and owner_role then
  if coalesce(length(label_input),0) not between 2 and 40 or label_input ~ '[[:cntrl:]]' then raise exception 'Invalid display name'; end if;
  insert into agent_private.training_invites(viewer,expires,label) values(uid,now()+interval '24 hours',label_input)
  on conflict(viewer) do update set invite=gen_random_uuid(),expires=excluded.expires,label=excluded.label returning invite into code;
  return jsonb_build_object('invite',code);
 elsif action='cancel_invite' then
  delete from agent_private.training_invites where viewer=uid;
  return '{"ok":true}';
 elsif action in ('inspect','join') then
  select i.* into consent from agent_private.training_invites i
   join public.studio_access s on s.user_id=i.viewer and s.studio_role='owner'
   join public.workout_settings w on w.owner_id=i.viewer and w.enabled
   where i.invite=(data->>'code')::uuid and i.expires>now() and i.viewer<>uid for update of i;
  if not found then raise exception 'Invite unavailable'; end if;
  if action='inspect' then
   return jsonb_build_object('viewer',consent.label,'gym',(select payload->>'gym' from public.workout_feed where id=1));
  end if;
  if data->>'viewer' is distinct from consent.label or not (direct_ok or pool_ok) or
     data->'consent' is distinct from 'true'::jsonb or
     (direct_ok and (coalesce(length(tag),0) not between 2 and 40 or tag ~ '[[:cntrl:]]'))
    then raise exception 'Consent required'; end if;
  delete from agent_private.training_shares where viewer=consent.viewer and expires<=now();
  insert into agent_private.training_shares(athlete,viewer,label,alias,direct,pool)
  values(uid,consent.viewer,consent.label,case when direct_ok then tag end,direct_ok,pool_ok)
  on conflict(athlete,viewer) do update set alias=excluded.alias,label=excluded.label,direct=excluded.direct,
    pool=excluded.pool,accepted=now(),expires=excluded.expires;
  delete from agent_private.training_invites where viewer=consent.viewer;
  return '{"ok":true}';
 elsif action='revoke' then
  delete from agent_private.training_shares where athlete=uid;
  return '{"ok":true}';
 elsif action='status' then
  return jsonb_build_object('owner',owner_role,
   'imports',(select count(*) from agent_private.training_import where athlete=uid),
   'sharing',coalesce((select jsonb_agg(jsonb_build_object('with',label,'alias',alias,'direct',direct,'pool',pool,'expires',expires))
     from agent_private.training_shares where athlete=uid and expires>now()),'[]'),
   'aliases',coalesce((select jsonb_agg(s.alias order by s.alias) from agent_private.training_shares s
      join public.workout_settings w on w.owner_id=s.athlete and w.enabled where s.viewer=uid and s.direct and s.expires>now()),'[]'),
   'summary',(select jsonb_build_object('scores',count(*),'days',count(distinct r.day),'first',min(r.day),'last',max(r.day))
      from agent_private.training_rows(uid) r));
 else raise exception 'Invalid operation'; end if;
end $$;
revoke all on function agent_private.training_manage(text,jsonb) from public,anon,authenticated;
grant execute on function agent_private.training_manage(text,jsonb) to authenticated;

create function public.workout_comparisons(action text, data jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select agent_private.training_manage(action,data)
$$;
revoke all on function public.workout_comparisons(text,jsonb) from public,anon,authenticated;
grant execute on function public.workout_comparisons(text,jsonb) to authenticated;

-- Read tools. All names and dates come from an authorized grant or a fresh owner session.
create function agent_private.training_read(account uuid,op text,args jsonb,skip_rows integer)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 items jsonb; today date:=(now() at time zone 'America/Los_Angeles')::date;
 lo date:=(args->>'from')::date; hi date:=(args->>'to')::date;
 q text:=agent_private.exercise_key(args->>'workout'); grade text:=lower(args->>'division');
 needle text:=agent_private.exercise_key(args->>'movement'); wanted text:=lower(btrim(args->>'alias'));
begin
 if not exists(select from public.workout_settings where owner_id=account and enabled) or
    not exists(select from public.studio_access where user_id=account and studio_role='owner') or
    skip_rows is null or skip_rows not between 0 and 990 then return '{"status":"denied"}'; end if;
 if hi<lo or q='' or needle='' or wanted='' or grade not in ('rx','scaled') then return '{"status":"invalid_input"}'; end if;
 if op='gym_overview' then
  select jsonb_build_array(jsonb_build_object('gym',left(f.payload->>'gym',100),
   'as_of',f.updated_at,'stale',f.updated_at<now()-interval '24 hours','timezone','America/Los_Angeles',
   'archived_days',(select count(*) from agent_private.gym_program),
   'programs',(select jsonb_agg(t) from (
    select g.day, (select jsonb_agg(jsonb_build_object('name',x->>'name','kind',x->>'kind','cap',x->>'cap')) from jsonb_array_elements(g.parts) x) parts
    from agent_private.gym_program g where g.day between coalesce(lo,case when q is not null then date '1900-01-01' else coalesce(hi,today)-5 end) and coalesce(hi,today+1)
    and (q is null or exists(select from jsonb_array_elements(g.parts) x where strpos(agent_private.exercise_key(x->>'name'),q)>0))
    order by g.day desc limit 10 offset skip_rows) t),
   'schedule_updated',(select updated_at from public.workout_schedule where id=1),
   'classes',(select jsonb_agg(t) from (select x->>'date' as day, x->>'starts_at' as starts_at, x->>'ends_at' as ends_at,
      x->>'class_type' as class_type,x->>'spots_left' as spots_left from public.workout_schedule s
       cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload->'sessions')='array' then s.payload->'sessions' else '[]' end) x where s.id=1 and
       x->>'date' between coalesce(lo,today)::text and coalesce(hi,today+7)::text
       order by x->>'starts_at' limit 50) t))) into items from public.workout_feed f where f.id=1;
 elsif op='workout_history' then
  select jsonb_agg(t) into items from (
   select * from (
    select r.day as date,r.title,r.kind,r.division,r.unit,r.pairs as sets,r.note,r.origin,r.movements,
      nullif(r.variant,'') as version_key
    from agent_private.training_rows(account) r
    where (lo is null or r.day>=lo) and (hi is null or r.day<=hi) and (grade is null or grade=r.division)
     and (q is null or strpos(r.name_key,q)>0)
     and (needle is null or strpos(agent_private.exercise_key(r.title||' '||coalesce(r.movements::text,'')||' '||coalesce(r.note,'')),needle)>0)
    union all
    select l.session_date,coalesce((select string_agg(p->>'name',' / ') from jsonb_array_elements(g.parts) p),'Workout'),
     'notes',lower(l.division),null,null,left(l.result_text,1200),'legacy',null,null
    from public.workout_result_logs l left join agent_private.gym_program g on g.day=l.session_date
    where l.owner_id=account and l.status='logged' and (lo is null or l.session_date>=lo) and (hi is null or l.session_date<=hi)
     and (grade is null or grade=lower(l.division))
     and (q is null or strpos(agent_private.exercise_key(coalesce(g.parts::text,'')||' '||l.result_text),q)>0)
     and (needle is null or strpos(agent_private.exercise_key(coalesce(g.parts::text,'')||' '||l.result_text),needle)>0)
     and not exists(select from public.workout_score_days d where d.owner_id=account and d.session_date=l.session_date)
   ) a order by date desc,title,kind,division,sets limit 11 offset skip_rows
  ) t;
 elsif op='training_summary' then
  with scores as materialized (select * from agent_private.training_rows(account) r
    where (lo is null or r.day>=lo) and (hi is null or r.day<=hi)),
  days as (select distinct day from scores union select session_date from public.workout_result_logs l
   where l.owner_id=account and l.status='logged' and (lo is null or session_date>=lo) and (hi is null or session_date<=hi)
    and not exists(select from public.workout_score_days d where d.owner_id=account and d.session_date=l.session_date))
  select jsonb_build_array(jsonb_build_object('logged_days',(select count(*) from days),
   'first',(select min(day) from days),'last',(select max(day) from days),'scored_parts',count(*),
   'rx',count(*) filter(where division='rx'),'scaled',count(*) filter(where division='scaled'),
   'personal_records',(select jsonb_agg(t) from (select movement,record_lb,recorded_on from public.workout_personal_records
     where owner_id=account and (lo is null or recorded_on>=lo) and (hi is null or recorded_on<=hi)
     order by recorded_on desc nulls last,movement limit 50) t),
   'monthly',(select jsonb_agg(t) from (select to_char(day,'YYYY-MM') as month,count(*) as logged_days from days
       group by 1 order by 1 desc limit 36) t),
   'common_movements',(select jsonb_agg(t) from (select m->>'name' movement,count(distinct s.day) programmed_days
    from scores s cross join lateral jsonb_array_elements(s.movements) m where m->>'name' is not null
    group by 1 order by 2 desc,1 limit 15) t))) into items from scores;


 elsif op='workout_progress' then
  with eligible as (
   select r.*,case when r.kind='time' then -r.value else r.value end as merit,
    count(*) over(partition by r.day,r.name_key,r.kind,r.division,r.unit,r.scheme,r.variant) as same_day
   from agent_private.training_rows(account) r where r.value is not null and (q is null or strpos(r.name_key,q)>0)
    and (grade is null or grade=r.division) and (lo is null or r.day>=lo) and (hi is null or r.day<=hi)
    and (needle is null or strpos(agent_private.exercise_key(r.title||' '||coalesce(r.movements::text,'')),needle)>0)
  ), grouped as (
   select name_key,division,unit,scheme,kind,variant,count(*) attempts,
    (array_agg(title order by day desc))[1] title,
    array_agg(day order by day desc) dates,array_agg(pairs order by day desc) results,
    array_agg(merit order by day desc) merits,
    (array_agg(day order by merit desc,day desc))[1] best_day,
    (array_agg(pairs order by merit desc,day desc))[1] best_sets
   from eligible where same_day=1 and (variant<>'' or name_key !~ '^(workout|metcon|strength|conditioning|wod)( |$)')
   group by name_key,division,unit,scheme,kind,variant
  )
  select jsonb_agg(t) into items from (select title,kind,division,unit,attempts,
    case when variant='' then 'name only · verify prescription' when variant like 'entered:%' then 'same entered variant'
       else 'same imported programming' end as match_basis,nullif(variant,'') as version_key,
    dates[1] as latest_date,results[1] as latest_sets,dates[2] as previous_date,results[2] as previous_sets,
    dates[attempts] as first_date,results[attempts] as first_sets,best_day,best_sets,
    dates[1]-dates[2] as days_since_previous,
    case when attempts>1 then case when merits[1]>merits[2] then 'improved' when merits[1]<merits[2] then 'declined' else 'tied' end end as vs_previous,
    case when kind<>'rounds' then merits[1]-merits[2] end as improvement,
    case when kind='weight' then 'top set '||unit when kind='time' then 'seconds faster' when kind='reps' then 'reps' else 'rounds then extra reps' end metric,
    case when attempts>1 and kind<>'rounds' then round(100*(merits[1]-merits[2])/nullif(abs(merits[2]),0),2) end as improvement_pct
   from grouped order by (attempts>1) desc,dates[1] desc,name_key,division,kind,unit,scheme,variant limit 11 offset skip_rows) t;
 elsif op='compare_athlete' and wanted is null then
  select jsonb_agg(t) into items from (select s.alias,s.expires from agent_private.training_shares s
    join public.workout_settings w on w.owner_id=s.athlete and w.enabled
    where s.viewer=account and s.direct and s.expires>now() order by lower(s.alias) limit 11 offset skip_rows) t;
 elsif op in ('compare_athlete','gym_benchmarks') then
  -- Keep the cohort fixed per performance. An alias is never a filter for a pool.
  if op='gym_benchmarks' and wanted is not null then return '{"status":"invalid_input"}'; end if;
  with people as materialized (
    select s.athlete from agent_private.training_shares s join public.workout_settings w on w.owner_id=s.athlete and w.enabled
    where s.viewer=account and s.expires>now() and s.athlete<>account and
     case when op='compare_athlete' then s.direct and lower(s.alias)=wanted else s.pool end
  ), performances as materialized (
    select u.athlete,r.*,count(*) over(partition by u.athlete,r.day,r.name_key,r.kind,r.unit,r.division,r.scheme,r.variant) same_day
    from (select athlete from people union all select account) u
      cross join lateral agent_private.training_rows(u.athlete) r
    where r.value is not null and (q is null or strpos(r.name_key,q)>0) and (grade is null or grade=r.division)
      and (lo is null or r.day>=lo) and (hi is null or r.day<=hi)
  ), matched as (
    select a.day,a.title,a.kind,a.division,a.unit,a.pairs,a.variant,a.scheme,a.value as mine,
      b.value as other,b.pairs as other_sets,b.origin as other_source,
      case when a.kind='time' then b.value-a.value else a.value-b.value end as margin
    from performances a join performances b using(day,name_key,kind,division,unit,scheme,variant)
    where a.athlete=account and b.athlete<>account and a.same_day=1 and b.same_day=1
  ), stats as (
    select day,title,kind,division,unit,pairs,variant,scheme,count(*) as n,
     count(*) filter(where margin>0) as ahead,count(*) filter(where margin=0) as tied,
     min(margin) as delta,avg(other) as mean,case when kind='rounds' then percentile_disc(0.5) within group(order by other)
       else round((percentile_cont(0.5) within group(order by other))::numeric,2) end as median,
     (jsonb_agg(other_sets)->0) as theirs,min(other_source) as source
    from matched group by day,title,kind,division,unit,pairs,variant,scheme
    having count(*)>=case when op='compare_athlete' then 1 else 5 end
  )
  select jsonb_agg(t) into items from (
    select day as date,title,kind,division,unit,pairs as my_sets,
      case when variant='' then 'same date and title · verify prescription' else 'same date and version' end match_basis,
      case when kind='weight' then 'top set '||unit when kind='time' then 'seconds faster' when kind='reps' then 'reps' else 'rounds then extra reps' end metric,
      case when op='compare_athlete' then
        jsonb_build_object('alias',wanted,'other_sets',theirs,'source',source,'outcome',case when delta>0 then 'ahead' when delta=0 then 'tie' else 'behind' end,
           'advantage',case when kind<>'rounds' then delta end)
      else jsonb_build_object('opted_in_peers',n,'percentile_midrank',round(100*(ahead+0.5*tied)/n,1),
          'average',case when kind<>'rounds' then round(mean,2) end,
          'median',case when kind='rounds' then jsonb_build_array(trunc(median/10000),mod(median,10000)) else to_jsonb(median) end)
      end comparison
    from stats order by day desc,title,kind,division,unit,scheme,variant limit 11 offset skip_rows
  ) t;
 else return '{"status":"denied"}'; end if;
 return jsonb_build_object('items',coalesce(items,'[]'::jsonb));
end $$;

revoke all on function agent_private.training_read(uuid,text,jsonb,integer),
 agent_private.training_valid(text,text,jsonb),agent_private.exercise_key(text),
 agent_private.capture_program(jsonb,timestamptz),agent_private.on_training_feed(),agent_private.end_training_shares(),
 agent_private.training_rows(uuid) from public,anon,authenticated;

-- Preserve the existing OAuth checks, registration, limits and all older scopes.
alter function agent_private.mcp_lookup(uuid,text,jsonb,integer) rename to mcp_lookup_before_training;
create function agent_private.mcp_lookup(account uuid,op text,args jsonb,skip_rows integer)
returns jsonb language plpgsql set search_path='' as $$
declare response jsonb;
begin
 if op in ('gym_overview','training_summary','workout_history','workout_progress','gym_benchmarks','compare_athlete')
 then return agent_private.training_read(account,op,args,skip_rows); end if;
 response:=agent_private.mcp_lookup_before_training(account,op,args,skip_rows);
 if op='get_workout_status' and response#>>'{items,0,result}' in ('none','logged','failed') and
    exists(select from public.workout_score_days d where d.owner_id=account and d.session_date=(args->>'date')::date) then
   response:=jsonb_set(response,'{items,0,result}',case when exists(select from public.workout_score_days d
    where d.owner_id=account and d.session_date=(args->>'date')::date and jsonb_array_length(d.scores)>0)
    then '"logged"'::jsonb else '"none"'::jsonb end);
 end if;
 return response;
end $$;
revoke all on function agent_private.mcp_lookup(uuid,text,jsonb,integer) from public,anon,authenticated;

-- Extend only explicit new approvals. Fail on definition drift.
do $migration$
declare definition text:=pg_get_functiondef('public.olt_client_grants(text,uuid,text[],text,text,text)'::regprocedure);
begin
 if position('between 1 and 15' in definition)=0 or position('''get_workout_status'',''list_properties''' in definition)=0
 then raise exception 'Check current OAuth consent definition'; end if;
 definition:=replace(definition,'between 1 and 15','between 1 and 21');
 execute replace(definition,'''get_workout_status'',''list_properties''',
   '''get_workout_status'',''gym_overview'',''training_summary'',''workout_history'',''workout_progress'',''compare_athlete'',''gym_benchmarks'',''list_properties''');
end $migration$;
commit;
