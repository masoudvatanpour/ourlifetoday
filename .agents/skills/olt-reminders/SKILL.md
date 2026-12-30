---
name: olt-reminders
description: "Maintain personal Reminders, due labels, completion, entry integrations, reminder counts and notification-related app behavior."
---

# Reminders

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/Reminders.jsx`, `src/lib/reminders.js`, `supabase/migrations/20261218172000_personal_reminders.sql` and `supabase/migrations/20261218173000_studio_entries.sql`. `/parent/reminders` is an independent signed-in page; do not require loading the Family Goals snapshot.

- The visible list is `personal_reminders`, not the older paired-worker full-replacement `reminders` table from `supabase/migrations/202612180001_reminders.sql`. Do not use a wholesale sync to update user-created rows. Write one item, await a confirmed row, refresh on focus; preserve completed/active status and due-date semantics. Treat missing due date as undated rather than overdue.

- Keep add-only client credentials separate from inbox/read/widget tokens: exact fingerprint, explicit scopes, expiry, revocation and deduplication are part of the contract. Read `docs/agent-bridge.md` and `olt-agent-integrations` before changing scopes/writes. Current widget summary exposes counts only, not titles. Do not call a badge or polling view an operating-system push notification.

- The Studio Connection center (`/admin/connections#entries`) lists and manages multiple labeled connections; open it via All Apps → My Studio. Keep the Reminders screen focused on reminders, without connection controls or a separate Studio access lookup for a connection shortcut. Active reminders and the compact title/date form share a panel. Completed reminders appear separately below in completion order with Undo and delete. Show grips only among multiple active siblings in the active panel. Move a parent and its nested subtasks as one unit. Keep completed subtasks below active siblings under their parent. The order and parent columns use 20261226160000_reminders_order_subtasks.sql. The page falls back to base columns before migration. The refresh control is a top-right icon (pull-to-refresh also works), no refresh-status section. On phones (≤640px), keep the grip to the left of the first title line, with due dates under the title and action buttons below. Desktop keeps one row. Drag lifts the row (shadow, follows pointer, siblings slide to open a gap, commit on drop), is scoped by section+parent, clamps at section boundaries, cancels on pointercancel/Escape, persists only changed sort_order rows and reverts+surface error on failure; grip ArrowUp/Down reorders by keyboard. Pre-migration base-column fallback triggers only on missing-column errors (42703/PGRST204), never on RLS/network errors. Keep failed refresh warnings and retry controls visible. The 30-day expiry and scopes are per connection. Add another connection without replacing existing rows, and disconnect by connection UUID (not account ID or expiry). The upgrade in `20261222034511_multi_entry_connections.sql` preserves existing credentials and migrates their receipts. Run `node --test tests/rental.test.js` for migration, per-connection dedupe/quota, scope, expiry and revocation regressions.

- Run `node --test tests/reminders.test.js tests/agent.test.js tests/mcp.test.js tests/iphone-widgets.test.js`; also run `npm test --prefix scripts/agent` for connector changes. Verify complete/undo, no date/today/overdue, account switch, rejected writes and revoked credentials. Test dashboard counts without exposing titles.

Delete only the selected slug after inline confirmation. Migration 20261226193000_reminder_delete.sql enables owner-only deletion and promotes surviving children to top-level reminders. Keep the three-dot grip keyboard accessible.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

Scheduled reminders use reminder_schedule and a private cron worker. Keep wall-clock Pacific scheduling, at most 20 schedules, no duplicate active repeats, and retain created reminders on cancellation.

For OAuth MCP v2 see docs/assistant-operations.md. Preserve separate read and add selections, owner isolation and read-only manual tokens. Exercise tests/delegated.test.js after changing these contracts.
