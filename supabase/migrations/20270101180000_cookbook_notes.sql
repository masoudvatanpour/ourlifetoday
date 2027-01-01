-- Private account-owned cookbook notes. Additive and safe to run once.
-- Chapter content is generic app content; personal notes live only here,
-- behind owner RLS. No personal text in this file.

create table public.cookbook_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chapter_id text not null check (chapter_id = btrim(chapter_id) and char_length(chapter_id) between 1 and 60),
  body text not null check (char_length(body) between 1 and 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, chapter_id)
);
alter table public.cookbook_notes enable row level security;
revoke all on public.cookbook_notes from public, anon, authenticated;
grant select (id, chapter_id, body, created_at, updated_at),
  insert (chapter_id, body),
  update (body, updated_at),
  delete on public.cookbook_notes to authenticated;
create policy cookbook_notes_owner on public.cookbook_notes for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
