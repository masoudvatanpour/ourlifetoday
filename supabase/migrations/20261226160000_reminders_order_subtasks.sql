-- Manual drag order + one level of subtasks for personal reminders.
-- Existing rows/data untouched: new columns are nullable.
alter table public.personal_reminders
  add column if not exists parent_slug uuid references public.personal_reminders(slug) on delete cascade,
  add column if not exists sort_order double precision;
create index if not exists personal_reminders_parent_idx
  on public.personal_reminders(parent_slug);
-- Column grants must cover every column the page selects/inserts/updates.
grant select(parent_slug,sort_order), insert(parent_slug,sort_order), update(sort_order)
  on public.personal_reminders to authenticated;
