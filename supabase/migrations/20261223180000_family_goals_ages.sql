-- Correct ages: Ava 8, Amy 6 (Masoud, Dec 23, 2026). Idempotent.
update public.kids set age = 8 where name = 'Ava';
update public.kids set age = 6 where name = 'Amy';
