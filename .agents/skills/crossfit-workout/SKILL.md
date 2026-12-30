---
name: crossfit-workout
description: Daily CrossFit workout pull, app feed sync, movement art, mechanical reservations via Agent Bus executor, and result logging checks.
---

# CrossFit Workout

Cadence: daily 7:00 AM America/Los_Angeles; result checks 30 min after class ends, then hourly, 3 total (weekday 11:30 class: 1/2/3 PM; Sat 8:30: 10/11 AM/12 PM; Sundays rest, never mention).

- Pull today+tomorrow workouts, sync app feed via Supabase RPC (never GitHub push for data). Silent on success; chat only failures needing owner, prefixed `[Workout]`.
- Reservations mechanical only: app Reserve tap → Agent Bus job → PushPress executor (token in Supabase secrets, wake + 2-min recovery). Agents never book/cancel manually in a browser, never claim reserve jobs. Stuck job = escalate executor enablement, leave queued.
- Rolling defaults: weekday 11:30 AM / Sat 8:30 AM, exact CrossFit class only, waitlist if full, holidays/Sundays skipped, user change/cancel sticks, no substitution.
- Movement illustrations land the day before: 7 AM run checks today+tomorrow slugs, generates/pushes missing same run, no generic fallback tiles.
- Result logging: division by what was actually done — any modification = Scaled, Rx only fully as prescribed. Notes faithful, mixed loads verbatim, never averaged. Skip = no log. Third check, no result, reserved, not skipped = auto-log Scaled assuming attended.
- Chat summary only when asked: heavily summarized, totals + time cap, no jargon expansions, no warm-up/cool-down.

Prefer granted olt_get_workout(date) for imported programming and olt_get_workout_status(date) for booking and result checks. Use Pacific dates. Missing or stale programming needs the existing feed check. A waitlist, pending request or verification does not prove booking. A submitted result may still be pending. Check skipped first. Keep worker-only corrections, provider reconciliation, imports and logging on existing scoped channels. Do not use a read result as authority for a booking or log.
