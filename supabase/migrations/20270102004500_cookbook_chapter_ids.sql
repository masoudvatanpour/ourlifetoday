-- One note per owner and published chapter. Keep pre-existing notes intact.
-- Extend this list before publishing another chapter.
alter table public.cookbook_notes
  add constraint cookbook_notes_known_chapter
  check (chapter_id in ('brisket', 'cheesecakes', 'koobideh')) not valid;
