---
name: olt-workout-feed
description: "Maintain Today's Workout, gym feed, personal workout history, Workout settings, scheduled Muse sync, fallback, workout Ask and widgets."
---

# Today's Workout

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Inspect `public/workout/index.html`, `src/workout-agent.js`, `api/workout.js`, `src/lib/agentApps.js`, `src/pages/AllApps.jsx`, `vite.config.js`, `supabase/migrations/20261218171000_workspace_access.sql` and `supabase/migrations/20261219233000_workout_feed.sql`.

- `workout_settings` controls whether a signed-in user has Workouts enabled, including the widget. The existing preference is managed in App settings & status below the directory; it is not an app-card visibility-only toggle. Confirm disabling; `workout_days` is account-owned manual data. The gym feed is a separate Studio-gated single JSON document in `workout_feed` with `{gym, updated, days, history}`. Read live feed first, then the protected bundled fallback only when unavailable; never put personal workout entries into `public/workout/data.json`. The build omits the original static feed and the API checks Studio authorization.

- Routine feed refresh goes through paired worker `workout_sync` RPC with app-scoped fingerprint, not a Git commit or unscoped service-role client. Preserve successful previous data on refresh failure; distinguish no plan for the selected date and unavailable feed. Do not fabricate today's plan or imply the schedule is running without checking it. Preserve Pacific date selection and personal overrides.

- Keep Ask context opt-in and allowlisted via `src/lib/agentApps.js`, and navigation consent-bound. Widget output must use its normalized bounded summary with separate token scopes; see `olt-iphone-widgets` and `olt-agent-integrations`.

- Run `node --test tests/workout-feed.test.js tests/dateUtils.test.js tests/agent.test.js tests/iphone-widgets.test.js`, and worker tests for sync changes. Verify live feed, fallback with a matching date, missing plan, workout disabled, unauthorized reads/writes, stale feed and no private data in dist.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

- Feed freshness is explicit: `src/lib/workoutFreshness.js` distinguishes live, saved fallback, retained-on-error and unavailable data. After 24 hours without a valid import, warn even if the latest database read succeeds; missing/invalid timestamps are unknown. Import and successful live-check timestamps are distinct. Refresh in place without dropping the selected day or form draft; personal plan refresh failures retain the previous plans and get a separate warning. The refresh gesture is visual-only on Workout. Do not use a stale feed to imply a workout exists for a different date.

## Reserve tab (Dec 22, 2026)

- Fourth tab **Reserve** (Studio-only): next 7 days of **CrossFit class type only** (never Hybrid Fitness/HIIT, Barbell Club, Open Gym), time dropdown, defaults preselected weekday 11:30 AM / Saturday 8:30 AM (America/Los_Angeles), join waitlist if full.
- **Rolling auto-enrollment:** Muse books every weekday 11:30 and Saturday 8:30 a week ahead as sessions enter the PushPress window (mostly 1 week; some evening slots 4 days). Only if that exact CrossFit class exists — holiday exceptions (e.g. Dec 24/25) are skipped, never substituted silently.
- Changing a day in the app withdraws/cancels the default enrollment and books the chosen time instead; cancelling a day sticks (defaults do not recreate a touched date).
- Architecture: `workout_schedule` snapshot + `workout_reservations` queue (migration `20261222221500_workout_reservations.sql`); worker RPC `workout_reserve_worker` ops `schedule_sync`/`claim`/`complete`, gated by `allow_reservations` on the Muse workout pairing (running the migration is the consent step; revoke by setting it false). App never holds PushPress credentials; Muse books via PushPress, checks existing reservations first, verifies RESERVED/waitlist, ambiguous outcome = `verifying`, never blind-rebook. One active enrollment per day, idempotent client_request_id.
- Bounded cadence: schedule captured with twice-daily pull; claim checks ~every 10 min 5 AM–9 PM PT with backoff and hard stop on 429/auth failure. Freshness labeled; stale >24h warn, >48h disable Reserve actions.
- Movement tiles: picture LEFT, description RIGHT at every width (no wrap to picture-top on phones).

## Skip-marking and Muse auto-log (Dec 24, 2026)

- Reserve and Log tabs: one-tap **Skip this day** on a reserved day; **Undo skip** until class start. No PIN. Inside the 30-minute late-cancel window, still allow skip, surface **too late to withdraw**, never block skip. Skipping does **not** delete the reservation row.
- Migration `20261224230000_workout_skip_autolog.sql` adds `skipped_at`, `status = 'skipped'`, `status_before_skip`, `withdraw_state`, `auto_logged`, `correction_needed`. Production must run this SQL after `20261224220000_studio_connection_center_gate.sql` when that file is present. Skip-aware worker bodies live on `*_metered_body` so existing 12/min + 360/day wrappers stay intact. Un-skip restores status and re-enrolls (`requested`) if Muse already withdrew.
- Muse read: paired workout RPC `workout_day_status` (Studio-gated on connection owner, existing 12/min and 360/day meter). CLI: `scripts/agent` `workout-day` with `{"date":"YYYY-MM-DD"}`. Returns `{ reserved, skipped, class_start, class_end, result_sent, pending_withdraw, too_late_to_withdraw, auto_logged, correction_needed, ... }`. **Check `skipped` FIRST:** `skipped = true` means no log, no auto-fill, withdraw if `pending_withdraw`.
- Idempotency: `workout_log_worker` `mark_auto_logged` is blocked when `result_sent` or the day is skipped. A retry after `auto_logged` with no result returns `{ ok, auto_logged, deduped }`. A real result after auto-log sets `correction_needed` and preserves division plus mixed loads verbatim. `mark_correction_done` clears the flag after Muse corrects PushPress.
- Muse still owns the 3 result-queue checks (30 min after class end, then hourly) and the PushPress Scaled auto-log.

- Personal workout date control: preserve the native date picker and Pacific day value. Keep the single-column form track shrinkable, labels at min-width zero, and controls border-box with min/max widths; normalize iOS date appearance without clipping the focus outline.

- Rescheduling uses one active reservation and one nonclaimable awaiting_cancel row. Complete the original cancellation with cancelled only after checking the provider. If claim_again is true, claim again immediately within the existing budget. Verify the new spot before reporting booked. Never infer a booking from an accepted request. Check status reads the queue once and does not wake the worker.

- The shared bus can now claim and complete reservation and result work. Keep its claim checks aligned with legacy worker changes, especially fee windows and skip rules. Test both paths. A browser status update is a signal to re-read the owner-scoped data. Preserve unsaved inputs.

- Native PushPress execution is separately registered and off by default. Follow docs/pushpress-executor.md. Scope it to reservations and never use Muse credentials, store provider payloads, replay uncertain writes or turn on access without provider permission and owner verification.

The owner may authorize today's gym import separately via OAuth. Keep this distinct from personal workout plans. Only return enabled, date-matched Pacific data through the bounded projection in agent_private.mcp_page. Missing data stays empty. Test with tests/delegated.test.js.

PushPress setup, read checks and revocation live in Admin → External Accounts. Keep member credentials in server secrets and preserve the live reservation recovery path.

Use docs/pushpress-executor.md for optional encrypted import and rotation. Never put Vault data or token inputs in status responses or client code.

For OAuth MCP v2 see docs/assistant-operations.md. Preserve separate read and add selections, owner isolation and read-only manual tokens. Exercise tests/delegated.test.js after changing these contracts.

## Synchronous score logging

The Studio owner’s Log action uses `olt-score`. Check scores reads and syncs the owner’s PushPress history without calling OpenAI. Keep typed rounds and extra reps independent of loads and notes. Read the live score types, row counts, units and divisions before matching. Use per-hand loads and one rep per prescribed carry row for a matched strength carry. Explicit sets override defaults. If only the metcon is clear, preserve ambiguous load details in the notes and state that the strength was not scored separately. Recheck the live options and existing scores on confirmation, then verify writes against readback. Run the score mapping, parts, rounds, synchronous and daily score tests. Deploy the function separately from the web client.

## Saved history and comparisons

Keep verified score snapshots authoritative. The optional history panel accepts only the signed-in athlete’s own structured results and calls workout_comparisons. The gym archive follows workout_feed. There is no external crawler or member directory. Do not import leaderboards, contact details or third-party notes. Turning off Workouts ends sharing. Test import validation, consent expiry and withdrawal in tests/training.test.js. See docs/assistant-operations.md for matching and rollout.
