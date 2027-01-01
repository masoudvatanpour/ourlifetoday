---
name: olt-yearly-goals
description: "Maintain 2027 Goals yearly OKRs, cadence targets, Pacific ISO weeks, pace, scorecard, logs or the read-only yearly widget."
---

# 2027 Goals

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/YearlyGoals.jsx`, `src/lib/yearlyGoals.js`, `supabase/migrations/20261231204500_yearly_goals.sql`, `supabase/migrations/20261231233000_yearly_goals_daily_and_milestone.sql`, `supabase/migrations/20261231235900_yearly_goals_scorecard_hidden.sql`, `src/lib/returnRoute.js` and the `/2027-goals` catalog entry. This app is separate from daily Counters and Family Goals chores. Listed in the public directory section so anyone can find it; creating goals requires Google sign-in (no Studio gate) and each goal belongs to that signed-in account and stores a per-period target; yearly totals are derived from cadence.

- Cadence is milestone (shown as By year end), daily, weekly, monthly, quarterly or yearly. Daily totals use the actual number of days in the goal year. Weeks are ISO weeks (Monday–Sunday) in `America/Los_Angeles`. A goal year includes every ISO week that overlaps that calendar year, including partial weeks at the edges. Logs use Pacific dates and the UI logs today only. Milestone goals also count +1 taps and can be marked complete with `completed_at`.

- Use `log_yearly_goal` for +1 on every cadence, including milestone, and `undo_yearly_goal_log` for deletes. Use `set_yearly_goal_completed` only for milestone goals. Serialize taps per goal. Never retry a log that may already have committed. Archive or edit without deleting logs.

- Pace is Ahead / On pace / Behind from the count expected by today. Tolerance is `max(1, 10% of the count expected by today)`. Periodic goals also show periods hit out of the year's period count. Daily goals also show current and best streaks. Milestone goals have no pace badge and are met when marked complete or count >= target.

- The scorecard is the shareable view: plain category titles with one illustrated tile per goal (trail, court, strength, hydration, music, etc.), progress bars, and totals recomputed from visible goals only. The small × sets `scorecard_hidden` (device-local fallback until that migration is hosted) and the hidden tray restores it; hiding never archives, deletes, or changes logs/widget data. Share text and print exclude hidden goals and all controls.

- The iPhone widget is read-only. The existing widget API accepts GET only and has no safe interactive write path, so there is no Home Screen +1. Goal titles, progress and pace may appear on a paired widget after explicit scope opt-in. Notes stay in the app.

- Run `node --test tests/yearly-goals.test.js tests/yearly-goals-rls.test.js tests/iphone-widgets.test.js`. Test Pacific midnight, DST, week/quarter edges, pace tolerance, period hits, archive-with-logs, cross-account denial and widget bounding.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
