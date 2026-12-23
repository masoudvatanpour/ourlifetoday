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
