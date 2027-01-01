---
name: olt-iphone-widgets
description: "Maintain iPhone Scriptable widgets, universal dashboard, counters/workout/reminders/library scopes, widget pairing, server layout and additional widget-capable apps."
---

# iPhone widgets

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/Widgets.jsx`, `src/widgets/our-life-today.js.txt`, `api/widgets.js`, `supabase/functions/olt-widgets/handler.js`, `supabase/functions/olt-widgets/index.ts`, `supabase/functions/olt-widgets/layout.js`, `supabase/functions/olt-widgets/normalize.js`, `supabase/migrations/20261221073721_iphone_widget_connections.sql` and `supabase/migrations/20261222000406_universal_widget_counters_scope.sql`. The newer migration adds Counters; do not treat the older README description as the current schema.

- One Scriptable script supports `dashboard` (Counters, Workout, Reminders) or comma-separated ordered views including Library; `parseView` rejects unknown, repeated or oversized keys. Keep one fixed origin, schema-versioned data-only cards, supported deep links and bounded text/row counts. Never fetch or execute remote code. Retain the existing Keychain entry during script replacement.

- Pair and revoke at `/admin/connections#widget` through Studio membership; `/studio/widgets` is installation/layout instructions only. Generate a dedicated random 256-bit token, store only its hash plus explicit scopes in `widget_connections`; the token lives in Scriptable Keychain, expires and can be revoked. Existing tokens retain scopes; new scopes require explicit consent. Service-role-only read RPC derives account and Pacific date from credential; never accept caller owner/date. No-store responses, no logs of headers, no implicit authorization and no arbitrary row reads. Missing scope must only mask that panel, not leak it or break authorized panels.

- Counters may reveal labels/person nicknames/values; reminders and library show counts only; workouts show bounded summaries only and honor enabled status/matching fallback date. Keep token and app content out of URLs, logs, snippets and fixtures. Signing out of the site is not token revocation; Home Screen contents may be visible and iOS controls refresh scheduling.

- To add a widget, coordinate opt-in scope UI/SQL constraint, service projection and allowlist, normalizer/layout metadata, client renderer/parameter help, deep-link route and tests. Apply only pending migrations and deploy the matching edge function and Vercel wrapper before claiming it works; do not rotate existing users' tokens merely for a script upgrade.

- Run `node --test tests/iphone-widgets.test.js tests/counters-rls.test.js tests/library-tracker-rls.test.js tests/workout-feed.test.js`. Test expired/revoked/missing scopes, 401/429/503, mixed/unavailable panels, dashboard and single views, bounding, and on-device small/medium/large layouts; do not claim device verification unless performed.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

- Updated Scriptable code shares a token-bound Keychain snapshot across layouts; 30-minute attempt TTL, error backoff, stale timestamp, no display after 24h, stop on all-denied/auth failure, clear on token replacement/forget. No stale fallback for a denied panel. iOS scheduling and simultaneous independent script processes are outside the script's atomic control. Document manual script upgrade; server quotas remain necessary.

- Treat Scriptable `large`, `extraLarge` and `extraLargePortrait` as large layouts. A single-kind parameter, including `yearly_goals`, must render that card at small, medium and large; never fall back to Counters or show the “Use large size” hint on a large family. Yearly Goals cards use a met headline such as `0 of 12 met`, no descriptive subtitle, height-fitted rows with `+k more`, and `Met`/`Done` when a milestone is complete or count >= target.
- The large default dashboard stacks Counters, Reminders and Library beside a tall workout tile, then fills the rest with Yearly Goals. Goal rows deep-link to `/2027-goals?goal=` plus the goal id. Medium and small dashboards keep the earlier compact layout. Custom parameters keep their selected order; medium/small and individual modes remain supported. Use only known app routes and native stack URLs. Workout line data is bounded and contains only actual authorized plan text, cap and movement prescriptions, no raw notes or inferred reps; accept the older normalizer detail or cached summary when line data is missing. A phone script replacement is needed for visual changes, preserving the existing Keychain token and snapshot. The new per-movement normalization requires deploying the matching Edge Function for live imported workouts; the layout handles existing deployments meanwhile.
