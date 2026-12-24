---
name: olt-daily-counters
description: "Maintain generic daily Counters, label-only input, legacy person identities, atomic plus/minus, history, copying yesterday, date handling or counter widget rows."
---

# Daily Counters

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/Counters.jsx`, `src/lib/counters.js`, `supabase/migrations/20261221211551_daily_counters.sql`, `src/lib/returnRoute.js` and the `/counters` catalog entry. Each row belongs to a signed-in account and Pacific date with a label and legacy optional person key. The UI accepts only a label and new rows write person = ''. Flatten the list with `displayCounters`: legacy person keys become label suffixes, collisions remain distinct, and IDs/counts/underlying identities are never merged or migrated. The add form precedes the selected-day navigator; routine refresh is compact.

- Use date-only `counterToday` and `counterDayOffset`; never use UTC slicing for today's Pacific day. `counterToday` delegates to the shared `dateUtils.today()` helper so Counters, Family Goals, Library and Benefits share one calendar day. Preserve case-insensitive normalized label/person/day identity. Copy only missing identities from yesterday with total zero; do not copy counts or mutate history.

- Use the `adjust_daily_counter` RPC for +1/-1 atomic updates; keep row-level authorization and clamp 0 through `MAX_COUNT`. Do not implement read-modify-write in the browser. Maintain ordered queued taps, optimistic preview from confirmed total, pending indicators, safe reload/removal and reconciliation after failures. Protect pending writes on pull-to-refresh or navigation.

- Counter labels and person names may be sensitive. Do not expose them in public assets or Ask. Read-only iPhone widget access exists only via explicit counters opt-in to a separate scoped token (see `olt-iphone-widgets`); never auto-grant it to old tokens.

- Run `node --test tests/counters.test.js tests/counters-rls.test.js tests/iphone-widgets.test.js tests/pull-to-refresh.test.js`. Test rapid mixed taps across two clients, zero/max clamp, duplicate labels, copy with existing rows, Pacific midnight, queued failure, removal, signed-out and another account.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
