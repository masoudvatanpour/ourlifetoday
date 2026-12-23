# Authentication, domains and navigation review

Date: 2026-12-19. Baseline: main source tree 05171edb6f74ff8d76472a35082455b3c5c3dfa8.
This is a source-based review, not a penetration test or a live OAuth/DNS audit.

## Simplified entry flow

- Root redirects to the public directory, except during a pending Google return.
- All Apps → any public game: no sign-in.
- All Apps → private app: central session check → Google only when necessary → exact allowlisted destination. The login URL carries the destination through refresh. The callback returns to the original origin (existing provider allowlist); same-origin, tab-local pending state expires after 15 minutes.
- Family Goals: profile selector only when necessary, then intended child page; direct parent routes do not require a child selection. Choosing a profile is not an authorization boundary. Parent and child features are intentionally shared by a Google account.
- Sign out → directory. Profile exit is separate from Google sign-out. Abort old family data requests and clear the in-memory family snapshot on account change.
- Google callback, directory and private SPA routes share one session provider. Static Workout must continue to perform its own session gate across documents.

## Path inventory

| Surface | Paths | Access |
|---|---|---|
| Entry | /, /apps, /apps/, /apps/index.html | Public; directory |
| Login | /login?next=… | Public; only known internal destinations allowed |
| Arcade | /games/, directory-listed game pages, /game legacy redirect | Public, standalone |
| Help | /privacy/, /stories/ retired story notice | Public, no private stories |
| Family | /goals, /today, /history, /dashboard, /report, /rewards | Google session and loaded account snapshot; select profile for child screens |
| Parent | /parent, /parent/kids, /parent/goals, /parent/report, /parent/school | Same family account |
| Reminders | /parent/reminders | Google session; not dependent on family snapshot |
| Rentals | /rentals, /rentals/properties, /rentals/properties/:uuid, /rentals/reminders, /rentals/maintenance, /rentals/finances | Google session; existing rental owner and row policies |
| Library | /library | Google session; existing owner row policies |
| Counters and Benefits | /counters, /benefits | Google session; existing owner row policies |
| Connections | /admin/connections | Google session; per-connection permissions and Studio checks retained |
| Studio | /studio/list, /studio/finglish, /studio/widgets, /studio/piano, /studio/family-books, /studio/classic-stories, /studio/:numeric-id | Google session; existing component-specific row/access checks |
| Workouts | /workout/, /api/workout | Google session; personal settings, Studio membership for legacy gym feed |
| Compatibility | /pin/:kidId, /parent/login, /family-books, /workout, /studio/connections, /admin/token-generator | Route to supported entry; no obsolete PIN form |
| Unknown paths | unmatched SPA routes or unsupported Studio/rental paths | Return to directory |

Vercel currently declares explicit static rewrites and a final SPA fallback. Keep static game/payload/API routes out of that fallback; build verifies all 36 distinct targets. No route or DNS migration is needed to ship the source change.

## Domain inventory and recommended rollout

The prior review recorded these domains. The Vercel dashboard subsequently confirmed separate landing and app projects, external DNS, and the apex redirect to www. The Supabase redirect allowlist now also includes the apex, current kids host and exact refactor preview host. The production site URL remains unchanged.

| Host | Recorded role | Recommended action |
|---|---|---|
| ourlifetoday.com | Redirects to www in prior review | Use ourlifetoday.com as the canonical public host after verifying the migration |
| www.ourlifetoday.com | Separate homepage outside this repository | Audit/migrate independently; keep links to active paths |
| kids.ourlifetoday.com | Current main app deployment | Retain as supported address until canonical migration is verified |
| ourlifetoday.vercel.app | Deployment alias | Retain for preview/support, eventually redirect public traffic to approved canonical host |
| family and meals subdomains | Prior review found redirect to kids | Preserve redirects; verify destination and no old private content |
| Legacy rental subdomain | Prior review found separate Vercel sign-in | Do not redirect or remove until independent project and data boundaries are confirmed |

Supabase Edge Functions have differing origin lists (olt-ask includes root and www; studio-list only the app hosts). Before canonical migration, align the Google redirect allowlist, Supabase site URL, function origin allowlists, cookies/session expectations and DNS. Sessions are per origin; do not assume login on one hostname logs in on another. Preserve deep links and query parameters across redirects. Verify new origin first; do not change the production DNS or delete historical deployments from this PR.

## Prioritized remaining review

- High: test expired/denied login, second account, sign-out and browser restoration on Vercel preview. The initial Google OAuth return and navigation between Library Tracker, All Apps and Family Goals worked. Run with two synthetic identities, not household records. The repository's CI auto-merges non-draft PRs after a successful preview, so leave this PR draft until the manual gate passes.
- High: historical public Git revisions and old deployments may still expose previously published assets or workout source; build output exclusion is not Git-history privacy. Confirm what can be archived or removed with the owner; do not destroy content or rewrite history here.
- High: independently inspect production database RLS and Edge Function settings, especially tenant/child data, owner-only Studio, agent scopes and revocation. Existing schema tests pass but are not production authorization verification.
- Medium: choose canonical host, establish redirect map, align OAuth and Edge Function allowlists, and verify all legacy domain destinations.
- Medium: verify the authenticated directory and Studio catalog under partial failures and mobile layout; separate catalog delivery from account entitlement in a future migration.
- Medium: eventually replace the standalone workout/static shell with shared React navigation if backward compatibility can be maintained; keep game assets standalone.
- Medium: further modularize large page components and lazy-load more private screens after authenticated UI regression coverage exists.
- Lower: review public game accessibility and each dependency/vendor independently. Existing review has specific 20-check findings.

## Verification

`npm run verify`: 56 tests passed, Vite production build passed, 36 rewrite targets and 3 app assets validated. Existing schema isolation tests use local test data. Google OAuth and authenticated navigation were verified on the original Vercel preview; the updated branch integrates the workout-feed and token-generator changes from main and still requires preview verification. No production records, passwords, DNS, database migrations or historical content were changed; exact redirect URLs were added in Supabase without removing existing entries.

### December 23 reconciliation

Reconciled with the latest main: preserved route error boundaries, lazy page loading, bounded directory polls, compact directory header, centralized Admin connections, all newer private routes, workout reservation logic and visual-only mobile refresh. OAuth targets are canonical allowlisted paths; callback state expires after 15 minutes; signed-out pages do not load family data. Session failure masks authenticated directory content rather than reusing the prior snapshot. No domain, database, data, provider or historical deployment changes. Preview and real two-account OAuth checks remain release gates.
