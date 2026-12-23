-- Heal workout_reservations.class_type on databases that already ran
-- 20261222221500: that migration created class_type NOT NULL with no
-- default, while its request_reservation / rolling-default inserts
-- omitted the column, so every reservation insert failed. The source
-- migration now supplies 'CrossFit' explicitly; this follow-up sets
-- the column default so already-created functions heal too.
-- Idempotent: safe to re-run.

begin;

alter table public.workout_reservations
  alter column class_type set default 'CrossFit';

commit;
