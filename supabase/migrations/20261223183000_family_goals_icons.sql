-- Livelier goal emojis (Masoud, Dec 23, 2026). Idempotent.
update public.goals set icon = '🎒✨' where lower(title) = 'homework' and icon in ('📚', '🎒✨');
update public.goals set icon = '🧮💡' where lower(title) = 'math' and icon in ('🔢', '🧮💡');
update public.goals set icon = '🦉📖' where lower(title) = 'reading' and icon in ('📖', '🦉📖');
update public.goals set icon = '🎹🎶' where lower(title) = 'piano' and icon in ('🎹', '🎹🎶');
