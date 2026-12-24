---
name: olt-library-tracker
description: "Maintain Library Tracker loans, library holds, pickup dates, overdue reminders, manual entry, attention badges or library widget summary."
---

# Library Tracker

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/LibraryTracker.jsx`, `src/lib/libraryTracker.js`, `src/pages/AllApps.jsx` and `supabase/migrations/20261219220950_library_tracker.sql`. `/library` is sign-in protected; `library_tracker_items` is owner-scoped.

- The current integration is a manual tracker, not a live library sync. Distinguish checked-out loans (`loan`), waiting and paused holds, and ready holds (`ready`). Ready holds always need attention; dated records need attention at or before three days out, including overdue. Keep list sorting, deadline labels and `libraryCountFilter` aligned. Use Pacific date-only helpers instead of parsing midnight as a browser-local instant. `libraryToday` delegates to the shared `dateUtils.today()` helper.

- Never seed or store actual library card numbers, PINs, email bodies or session cookies in this repository, client storage or fixtures. Do not automate sign-in or imply books are renewed/synced unless a separately authorized connector actually confirms it. Keep manual editing and provider links usable if no integration exists.

- If changing the widget, keep library data aggregate-only; use the `olt-iphone-widgets` skill and check both the SQL projection and normalized card.

- Run `node --test tests/library-tracker.test.js tests/library-tracker-rls.test.js tests/iphone-widgets.test.js`. Test ready without a deadline, waiting/paused without a date, overdue/due soon, Pacific midnight, failed writes and cross-account denial.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
