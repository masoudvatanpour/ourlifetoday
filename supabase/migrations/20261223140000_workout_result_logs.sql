-- Workout result logging: after each session Masoud voices/types how it
-- went (Rx/Scaled + full result); entry queues here, Muse enters it in
-- PushPress on the once-daily 7 AM run (next-morning batch, silent on
-- success), verifies, and reports logged/failed/needs_clarification.
-- Every PushPress note Muse writes is prefaced "[Masoud's Muse] " so it is
-- clear an AI agent entered it, not Masoud.
-- Personal records (1RMs) live here too, shown in the app and used to
-- compute percentage loads. Running this migration is the consent step:
-- it enables allow_result_logging only for the Muse workout pairing.
-- Idempotent: safe to re-run.

begin;

alter table agent_private.connections
  add column if not exists allow_result_logging boolean not null default false;
update agent_private.connections set allow_result_logging = true
  where app = 'workout' and agent = 'muse';

create table if not exists public.workout_result_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  client_request_id text not null,
  session_date date not null,
  session_start timestamptz,
  division text not null default 'rx' check (division in ('rx','scaled')),
  result_text text not null check (length(result_text) between 1 and 4000),
  status text not null default 'pending' check (status in
    ('pending','logging','logged','failed','needs_clarification','verifying')),
  clarification_question text check (clarification_question is null or length(clarification_question) <= 1000),
  clarification_answer text check (clarification_answer is null or length(clarification_answer) <= 4000),
  detail text check (detail is null or length(detail) <= 500),
  lease uuid,
  leased_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, client_request_id)
);
create index if not exists workout_result_logs_queue
  on public.workout_result_logs (status, session_date);
alter table public.workout_result_logs enable row level security;
revoke all on public.workout_result_logs from public, anon, authenticated;
grant select (id, owner_id, client_request_id, session_date, session_start, division,
              result_text, status, clarification_question, clarification_answer,
              detail, created_at, updated_at)
  on public.workout_result_logs to authenticated;
drop policy if exists own_workout_result_logs on public.workout_result_logs;
create policy own_workout_result_logs on public.workout_result_logs for select to authenticated
  using (owner_id = (select auth.uid())
         and exists (select 1 from public.studio_access s where s.user_id = (select auth.uid())));

create table if not exists public.workout_personal_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  movement text not null check (length(movement) between 1 and 80),
  record_lb numeric not null check (record_lb > 0 and record_lb < 2000),
  note text check (note is null or length(note) <= 500),
  recorded_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, movement)
);
alter table public.workout_personal_records enable row level security;
revoke all on public.workout_personal_records from public, anon, authenticated;
grant select (id, owner_id, movement, record_lb, note, recorded_on, created_at, updated_at)
  on public.workout_personal_records to authenticated;
drop policy if exists own_workout_personal_records on public.workout_personal_records;
create policy own_workout_personal_records on public.workout_personal_records for select to authenticated
  using (owner_id = (select auth.uid())
         and exists (select 1 from public.studio_access s where s.user_id = (select auth.uid())));

-- Seed: snatch 1RM 100 lb (85 lb @ 85% on Dec 23, 2026) and that day's
-- already-logged result, for Studio owners. Idempotent.
insert into public.workout_personal_records (owner_id, movement, record_lb, note, recorded_on)
select user_id, 'snatch', 100, '85 lb at 85% on Dec 23, 2026', date '2026-12-23'
  from public.studio_access
on conflict (owner_id, movement) do nothing;
insert into public.workout_result_logs
  (owner_id, client_request_id, session_date, division, result_text, status, detail)
select user_id, 'seed-2026-12-23', date '2026-12-23', 'rx',
  'Strength hang snatch complex 4x75% (75 lb), 4 below-knee 80% (80 lb), 4 snatch 85% (85 lb). Metcon Deep Freeze EMOM 15 completed all rounds Rx, nothing modified.',
  'logged', 'Entered in PushPress by Muse Dec 23, 2026'
  from public.studio_access
on conflict (owner_id, client_request_id) do nothing;

-- Authenticated user submits a result / answers a clarification.
create or replace function agent_private.submit_result_log(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); rid uuid;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
     or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'sign in required';
  end if;
  if coalesce(length(trim(args->>'result_text')),0) = 0
     or (args->>'session_date')::date > current_date + 1
     or (args->>'session_date')::date < current_date - 30 then
    raise exception 'invalid or stale operation';
  end if;
  if (select count(*) from public.workout_result_logs
      where owner_id = uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'daily limit reached';
  end if;
  insert into public.workout_result_logs
    (owner_id, client_request_id, session_date, session_start, division, result_text)
  values (uid, coalesce(nullif(args->>'client_request_id',''), gen_random_uuid()::text),
    (args->>'session_date')::date,
    nullif(args->>'session_start','')::timestamptz,
    case when args->>'division' = 'scaled' then 'scaled' else 'rx' end,
    left(trim(args->>'result_text'), 4000))
  on conflict (owner_id, client_request_id) do update set updated_at = now()
  returning id into rid;
  return jsonb_build_object('id', rid, 'status', 'pending');
end $$;
revoke all on function agent_private.submit_result_log(jsonb) from public, anon, authenticated;
grant execute on function agent_private.submit_result_log(jsonb) to authenticated;
create or replace function public.submit_result_log(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.submit_result_log(args) $$;
revoke all on function public.submit_result_log(jsonb) from public, anon, authenticated;
grant execute on function public.submit_result_log(jsonb) to authenticated;

create or replace function agent_private.answer_result_clarification(args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.studio_access s where s.user_id = uid) then
    raise exception 'sign in required';
  end if;
  update public.workout_result_logs set
    clarification_answer = left(trim(args->>'answer'), 4000),
    status = 'pending', updated_at = now()
  where id = (args->>'id')::uuid and owner_id = uid
    and status = 'needs_clarification'
    and coalesce(length(trim(args->>'answer')),0) > 0;
  if found then return jsonb_build_object('ok', true); end if;
  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.answer_result_clarification(jsonb) from public, anon, authenticated;
grant execute on function agent_private.answer_result_clarification(jsonb) to authenticated;
create or replace function public.answer_result_clarification(args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.answer_result_clarification(args) $$;
revoke all on function public.answer_result_clarification(jsonb) from public, anon, authenticated;
grant execute on function public.answer_result_clarification(jsonb) to authenticated;

-- Worker: claim pending logs, complete, upsert personal records.
create or replace function agent_private.workout_log_worker(op text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  token text := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-agent-token';
  c agent_private.connections;
  r public.workout_result_logs;
begin
  if token is null or token !~ '^olt_[a-f0-9]{64}$' then raise exception 'unauthorized'; end if;
  select * into c from agent_private.connections
    where fingerprint = encode(sha256(convert_to(token,'UTF8')),'hex')
      and app = 'workout' and allow_result_logging and expires_at > now() for share;
  if not found then raise exception 'unauthorized'; end if;

  if op = 'claim' then
    update public.workout_result_logs set lease = gen_random_uuid(),
      leased_until = now() + interval '15 minutes', status = 'logging', updated_at = now()
    where id = (select id from public.workout_result_logs
      where owner_id = c.owner_id and status = 'pending'
        and (leased_until is null or leased_until <= now())
      order by session_date limit 1 for update skip locked)
    returning * into r;
    if not found then return 'null'::jsonb; end if;
    return jsonb_build_object('id',r.id,'lease',r.lease,'session_date',r.session_date,
      'session_start',r.session_start,'division',r.division,'result_text',r.result_text,
      'clarification_question',r.clarification_question,
      'clarification_answer',r.clarification_answer);
  end if;

  if op = 'complete' and args->>'status' in
      ('logged','failed','needs_clarification','verifying','pending') then
    update public.workout_result_logs set status = args->>'status',
      detail = left(args->>'detail', 500),
      clarification_question = case when args->>'status' = 'needs_clarification'
        then left(args->>'question', 1000) else clarification_question end,
      lease = null, leased_until = null, updated_at = now()
    where id = (args->>'id')::uuid and owner_id = c.owner_id
      and lease = (args->>'lease')::uuid and leased_until > now();
    if found then return jsonb_build_object('ok', true); end if;
    raise exception 'invalid or stale operation';
  end if;

  if op = 'upsert_record' then
    insert into public.workout_personal_records
      (owner_id, movement, record_lb, note, recorded_on)
    values (c.owner_id, lower(left(trim(args->>'movement'),80)),
      (args->>'record_lb')::numeric, left(args->>'note',500),
      coalesce(nullif(args->>'recorded_on','')::date, current_date))
    on conflict (owner_id, movement) do update set
      record_lb = excluded.record_lb, note = excluded.note,
      recorded_on = excluded.recorded_on, updated_at = now();
    return jsonb_build_object('ok', true);
  end if;

  raise exception 'invalid or stale operation';
end $$;
revoke all on function agent_private.workout_log_worker(text,jsonb) from public, anon, authenticated;
grant execute on function agent_private.workout_log_worker(text,jsonb) to anon;
create or replace function public.workout_log_worker(op text, args jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select agent_private.workout_log_worker(op, args) $$;
revoke all on function public.workout_log_worker(text,jsonb) from public, anon, authenticated;
grant execute on function public.workout_log_worker(text,jsonb) to anon;

commit;
