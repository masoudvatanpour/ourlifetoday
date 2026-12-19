-- History is independent of the short-lived agent inbox and usage counters.
create table public.studio_answers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  app text not null check (app in ('workout','directory')),
  question text not null check (length(btrim(question)) between 1 and 1000),
  answer text not null check (length(btrim(answer)) > 0)
);
create index studio_answers_recent on public.studio_answers(owner_id,created_at desc,id desc);
alter table public.studio_answers enable row level security;
revoke all on public.studio_answers from public, anon, authenticated, service_role;
grant insert on public.studio_answers to service_role;
grant select(id,created_at,app,question,answer),delete on public.studio_answers to authenticated;
create policy studio_answer_owner on public.studio_answers for all to authenticated
  using (owner_id = (select auth.uid()) and owner_id in (select user_id from public.studio_access))
  with check (false);
