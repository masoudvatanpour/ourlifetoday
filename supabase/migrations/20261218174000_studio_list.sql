create table public.studio_list (
  owner_id uuid not null default auth.uid() references auth.users,
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 160),
  checked boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.studio_list enable row level security;
revoke all on public.studio_list from public, anon, authenticated;
grant select(id,title,checked,created_at),insert(title),update(checked) on public.studio_list to authenticated;
create policy studio_items on public.studio_list to authenticated
  using(owner_id in (select user_id from public.studio_access))
  with check(owner_id in (select user_id from public.studio_access));

-- Store counts only. No images, prompts or model output in the usage log.
create table public.studio_usage (
  owner_id uuid not null references auth.users,
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  input_tokens int not null check(input_tokens>=0),
  output_tokens int not null check(output_tokens>=0)
);
alter table public.studio_usage enable row level security;
revoke all on public.studio_usage from public, anon, authenticated;
grant select(created_at,input_tokens,output_tokens) on public.studio_usage to authenticated;
grant insert on public.studio_usage to service_role;
create policy usage_read on public.studio_usage for select to authenticated
  using (owner_id in (select user_id from public.studio_access));
