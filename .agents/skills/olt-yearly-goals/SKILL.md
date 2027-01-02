---
name: olt-yearly-goals
description: "Maintain Yearly Goals yearly OKRs, cadence targets, Pacific ISO weeks, pace, scorecard, logs or the read-only yearly widget."
---

# Yearly Goals

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/YearlyGoals.jsx`, `src/lib/yearlyGoals.js`, `supabase/migrations/20261231204500_yearly_goals.sql`, `supabase/migrations/20261231233000_yearly_goals_daily_and_milestone.sql`, `supabase/migrations/20261231235900_yearly_goals_scorecard_hidden.sql`, `src/lib/returnRoute.js` and the `/2027-goals` catalog entry. This app is separate from daily Counters and Family Goals chores. Keep the public directory card in Family Apps (`personalApps` in `directoryCatalog.js`) for guests and signed-in users. Do not repeat it in Kids Apps or create a Public group or filter. It requires Google sign-in. Each account owns its own goals and the app derives yearly totals from cadence.

- Cadence is milestone (shown as By year end), daily, weekly, monthly, quarterly or yearly. Daily totals use the actual number of days in the goal year. Weeks are ISO weeks (Monday–Sunday) in `America/Los_Angeles`. A goal year includes every ISO week that overlaps that calendar year, including partial weeks at the edges. Logs use Pacific dates and the UI logs today only. Milestone goals also count +1 taps and can be marked complete with `completed_at`.

- Use `log_yearly_goal` for +1 on every cadence, including milestone, and `undo_yearly_goal_log` for deletes. Use `set_yearly_goal_completed` only for milestone goals. Serialize taps per goal. Never retry a log that may already have committed. Archive and ordinary edits keep logs. Only Edit goal in `src/pages/YearlyGoalEditor.jsx` offers permanent deletion. Explain that logs are included, default focus to Keep goal, require a separate confirmation, and verify the returned ID before removing local state. Owner RLS and the existing foreign key handle deletion in one request.

- Pace is Ahead / On pace / Behind from the count expected by today. Tolerance is `max(1, 10% of the count expected by today)`. Show current period counts in the active year. Daily goals also show the current streak. Milestone goals have no pace badge and are met when marked complete or count >= target. A By year end goal with target 1 is one-time: show Done or Not done, never 0/1, and use a single Done/Undo control. The widget shows Done or To do for those goals. Targets above 1 keep count/target.

- Built-in areas are Family & Relationships, Health & Fitness, Work and Personal Growth. `normalizeArea` maps the legacy labels Family, Health and Personal to those names for grouping and display. Saving or editing a legacy goal writes the new name. Do not migrate stored area values separately. Group My goals by the normalized area. Show the scorecard illustrated scenes on My goals, the scorecard and the Add/Edit image picker. `goalArtId` uses a stored scene key, maps a legacy emoji to the closest scene, and otherwise falls back to the title and area scene. Never render the raw emoji. Saving writes the scene key into `icon`. Keep Scorecard as a single read-only list in that order, with each saved area tagged beside its title. Use the same display-only `goalScorecard` snapshot for the screen, Share and Save PDF. Generate the PDF on the device in `src/lib/yearlyGoalsPdf.js` and revoke the download URL on changes or unmount. The editor’s Include on scorecard checkbox controls `scorecard_hidden`. Preserve device fallback for a missing column. Exclude hidden and archived goals from scorecard totals and exports. Keep notes and individual log records out of both exports. Hiding does not affect logs, private progress or widget data.

- The iPhone widget is read-only. The existing widget API accepts GET only and has no safe interactive write path, so there is no Home Screen +1. Goal titles, progress and pace may appear on a paired widget after explicit scope opt-in. Notes stay in the app. Show `Met` or `Done` whenever a goal is met, including a By year end goal whose count is already at or above the target. Do not display a count above the target on the widget, goal card or scorecard.

- Run `node --test tests/yearly-goals.test.js tests/yearly-goals-rls.test.js tests/iphone-widgets.test.js`. Test Pacific midnight, DST, week/quarter edges, pace tolerance, period hits, archive-with-logs, cross-account denial and widget bounding.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

Read the year through yearlyGoalData.js with stable paged queries. Preserve legacy local exclusions on the dashboard too. When one-time Undo encounters multiple entries or notes, direct the user to Edit and History for individual review. Run tests/yearly-goal-data.test.js alongside the goal tests.
