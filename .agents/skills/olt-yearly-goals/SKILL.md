---
name: olt-yearly-goals
description: "Maintain 2027 Goals yearly OKRs, cadence targets, Pacific ISO weeks, pace, scorecard, logs or the read-only yearly widget."
---

# 2027 Goals

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/YearlyGoals.jsx`, `src/lib/yearlyGoals.js`, `supabase/migrations/20261231204500_yearly_goals.sql`, `src/lib/returnRoute.js` and the `/2027-goals` catalog entry. This app is separate from daily Counters and Family Goals chores. Each goal belongs to a signed-in account and stores a per-period target; yearly totals are derived from cadence.

- Cadence is yearly, quarterly, monthly or weekly. Weeks are ISO weeks (Monday–Sunday) in `America/Los_Angeles`. A goal year includes every ISO week that overlaps that calendar year, including partial weeks at the edges. Logs use Pacific dates, default to today, and may be backdated only inside the goal year and not after today.

- Use `log_yearly_goal` and `undo_yearly_goal_log` for atomic inserts and deletes. Serialize taps per goal. Never retry a log that may already have committed. Archive or edit without deleting logs.

- Pace is Ahead / On pace / Behind from the count expected by today. Tolerance is `max(1, 10% of the yearly target)`. Periodic goals also show periods hit out of the year's period count.

- The iPhone widget is read-only. The existing widget API accepts GET only and has no safe interactive write path, so there is no Home Screen +1. Goal titles, progress and pace may appear on a paired widget after explicit scope opt-in. Notes stay in the app.

- Run `node --test tests/yearly-goals.test.js tests/yearly-goals-rls.test.js tests/iphone-widgets.test.js`. Test Pacific midnight, DST, week/quarter edges, pace tolerance, period hits, archive-with-logs, cross-account denial and widget bounding.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
