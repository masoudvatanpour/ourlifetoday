-- Existing family, child, goal, history and reward IDs are unchanged.
alter table public.families drop column if exists parent_pin;
alter table public.kids drop column if exists pin;
