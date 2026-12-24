---
name: olt-family-goals
description: "Modify the Family Goals app, child profile picker, daily goals, parent administration, progress, rewards or history."
---

# Family Goals

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Routes are `/goals`, `/today`, `/history`, `/dashboard`, `/report`, `/rewards`, `/parent` and its kids, goals and report subroutes. Inspect the corresponding `src/pages/` components plus `src/lib/db.js`, `src/lib/storage.js`, `src/lib/progress.js`, `src/lib/dateUtils.js` and `src/lib/AuthContext.jsx`.

- One Google account owns a family; child and parent profiles are views within that account, not separate security principals. Do not reintroduce PINs or claim a picker protects data from other users of the same Google login. Use `supabase/schema.sql`, `supabase/migrations/20261218163000_shared_goals.sql` and `supabase/migrations/20261218163100_retire_profile_codes.sql` for the contract.

- Supabase is authoritative. The in-memory snapshot updates only after confirmed writes. Preserve ID relationships and owner RLS; never upload old unscoped device data, seed real child data, or use browser storage as authorization. Keep daily goal log uniqueness and reward idempotency. Progress uses the current active goals throughout the requested window; unfinished today need not erase yesterday's streak.

- The School Week board is retired from the app. Do not restore `/parent/school`, School navigation, or client reads/writes of `school_items` unless a later change explicitly reintroduces that feature. Existing table RLS stays in place. Compute "today" with the shared `dateUtils.today()` helper (`America/Los_Angeles`), matching Counters, Library and Benefits. Daily stars and weekly trophies must keep the stable `reward:{kidId}:{type}:{period}` IDs in both `storage.addReward` and `db.addReward`.

- Run `node --test tests/progress.test.js tests/dateUtils.test.js tests/rental.test.js tests/removed-nav.test.js`. Verify two families cannot access each other, profile switching, duplicate taps, failed write/reload and month/year boundaries. Use synthetic names only.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
