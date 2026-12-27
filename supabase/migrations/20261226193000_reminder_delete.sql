-- Keep children as reminders, and constrain the relationship to one account.
-- A mismatched legacy pair aborts validation rather than changing user data.
alter table public.personal_reminders
  add constraint personal_reminders_owner_slug_key unique (owner_id, slug);
alter table public.personal_reminders
  drop constraint personal_reminders_parent_slug_fkey,
  add constraint personal_reminders_parent_slug_fkey
    foreign key (owner_id, parent_slug)
    references public.personal_reminders (owner_id, slug)
    on delete set null (parent_slug);

-- The existing own_items ALL policy restricts DELETE to auth.uid().
grant delete on public.personal_reminders to authenticated;
