-- Private, account-owned picture books. Never seed personal material in source.
create table public.family_storybooks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  subtitle text not null default '',
  blurb text not null default '',
  dedication text not null default '',
  pages jsonb not null check (jsonb_typeof(pages) = 'array' and jsonb_array_length(pages) between 1 and 100),
  status text not null default 'draft' check (status in ('draft', 'illustrated')),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index family_storybooks_owner_id_idx on public.family_storybooks(owner_id);
create table public.family_storybook_art (
  book_id uuid not null,
  owner_id uuid not null,
  page_index integer not null check (page_index between 0 and 100),
  image_data text not null check (char_length(image_data) <= 1800000 and image_data ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$'),
  alt_text text not null default '',
  primary key (book_id, page_index),
  foreign key (book_id, owner_id) references public.family_storybooks(id, owner_id) on delete cascade
);
create index family_storybook_art_owner_idx on public.family_storybook_art(owner_id);
alter table public.family_storybooks enable row level security;
alter table public.family_storybook_art enable row level security;
revoke all on public.family_storybooks, public.family_storybook_art from public, anon, authenticated;
grant select, delete on public.family_storybooks to authenticated;
grant select on public.family_storybook_art to authenticated;
create policy "Read own books" on public.family_storybooks for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Delete own books" on public.family_storybooks for delete to authenticated using ((select auth.uid()) = owner_id);
create policy "Read own illustrations" on public.family_storybook_art for select to authenticated using ((select auth.uid()) = owner_id);
