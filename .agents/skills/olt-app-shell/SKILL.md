---
name: olt-app-shell
description: "Maintain Our Life Today navigation, app catalog, Google SSO, account switching, app badges, protected routes, mobile pull-to-refresh and deployment."
---

# App shell and access

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/lib/apps.js`, `src/pages/AllApps.jsx`, `src/App.jsx`, `src/lib/returnRoute.js`, `src/lib/AuthContext.jsx`, `src/pages/Login.jsx`, `src/lib/supabase.js`, `vercel.json` and `vite.config.js`.

- Keep the landing experience public; `/apps/` is usable with no session. Generic sign-in links may be public, but `privateOnly` cards, Studio names, personal counts and private content must not leak in signed-out renders or shipped bundles. Load Studio's catalog only on authorized access. A session gate is UX, not a substitute for RLS.

- For each new internal destination synchronize catalog, route, return-path allowlist, navigation/back links, hosting rewrites and public review inventory. Connection center lives at `/admin/connections` with legacy redirects and no signed-out card. Keep OAuth return targets exact and same-origin; reject absolute URLs, arbitrary redirect parameters and unknown paths. Static `/games/` and `/workout/` have distinct entry points.

- Separate session failure from data failure; preserve retry rather than resetting data. Key account-specific components by user ID, abort stale requests and clear family snapshots on account changes/logout. Don't read private counters/badges for an anonymous visitor; use null/unknown on fetch failure rather than reporting zero.

- Respect `src/lib/pullToRefresh.js`: commit only a released downward gesture at the top, never during editing/modal/scroll/multitouch/offline or after navigation. Dispatch cancellable `olt-pull-refresh` first so a page can safely refetch; do not interrupt piano, widget/token setup or unsaved data. Keep feedback local.

- Run `node --test tests/arcade.test.js tests/rental.test.js tests/pull-to-refresh.test.js tests/public-review.test.js`; exercise signed-out deep links, OAuth return, a second account, sign-out, unavailable Supabase and mobile gestures. Follow the CI and deployment instructions in `README.md` and `.github/workflows/ci.yml`.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

- Directory resource state is separate from authentication. Use `src/lib/directoryStatus.js` for loading, ready, error, last successful check and unavailable/stale count labels; a missing count is not zero. Signed-in reads abort on account change, count polling runs only with a visible document, and failed Studio checks hide the decrypted catalog. Manual refresh and pull refresh the current directory without changing its search. Public search and launch remain usable with no session.

- Standalone private route modules are lazy-loaded only after authentication, via `DeferredPage` (shared accessible skeleton and recoverable render/chunk failure boundary). Keep the account-and-page boundary key and existing per-account content keys. Do not mistake this fallback for app-specific data loading/error/empty states. Pull refresh production feedback is visual only, without sound or vibration; existing draft and practice safeguards remain.

- Use `src/lib/boundedPolling.js` for repeated browser resource reads; never start raw API intervals from a React effect. Its per-tab attempt budget persists only numeric metadata, enforces minimum intervals, pauses hidden/offline, backs off and stops on auth failure. Keep degraded/offline status visibly actionable; normal directory checks and last successful time remain available in the collapsed App status & refresh disclosure after the app tiles. The local budget does not replace server quotas.

- Keep the app directory focused on launching apps: search stays at the top, enabled Workouts leads My apps, followed by Finglish only after the authorized Studio catalog resolves. Finglish remains Studio-gated at its original route. All groups share card geometry and two-column mobile tiles that grow to accommodate text. Known positive current counts appear as numbered badges; stale or failed counts remain explicitly unavailable. The workout visibility preference is secondary, in the status disclosure. Preserve existing group ordering, including Admin, and existing access/preference checks.
