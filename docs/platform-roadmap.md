# Platform hardening roadmap

Updated 2026-12-21. Status is evidence-based; a merged web build is not evidence
that a database migration, edge function, external listener, or phone script
has been installed. Never include account IDs, titles, tokens or payloads here.

| Requirement | Status | Remaining acceptance work |
|---|---|---|
| 1 · Bounded API usage | In progress — batch 1 web/widget; batch 2 server guard migration pending | Apply migration (both Edge Functions deployed); verify live HTTP status/caps; external worker scheduling; multi-tab/device concurrency; signed-in offline/revoke test |
| 2 · Reporting | Partial — current minute/day headroom and 50/80/100% status in Connection center after migration | Per-app and 7d/30d history, denied/error metrics, persistent alerts, metadata-only write audit, row counts, deployment status |
| 3 · Lifecycle | Partial — 24h last-active warning and seven-day expiry/countdown; agent heartbeat requires batch 2 migration | Renewal preserving identity/scopes, real authenticated calls and proactive alerts |
| 4 · Two-way sync | Not started | Explicit read/update/complete scopes, deltas, bounded pages, audit and wrong-scope regression tests; retain add-only defaults |
| 5 · Ask responsiveness | Partial | Bounded open-inbox watcher; existing SQL claim lease and 24h question limit; distinct claimed/expired UI, notification and concurrent SQL verification pending |
| 6 · iOS performance | Partial (previous route code splitting) | Measure route image/JS and TTI, installable shell, offline cache policy and idempotent queued writes; real iPhone testing |
| 7 · Feature recipe | Not started | Recipe, feature flags and clean throwaway example |
| 8 · Safety defaults | Partial (existing revocation confirmation and stale indicators) | All screens/RPC boundaries, soft delete, undo, migration re-run tests and signed-in error UI tests |

## Batch 1 — bounded browser refresh and shared widget snapshot

Before: repeated focus events restarted directory/reminder/library requests;
Ask refresh restarted its watcher; widget layouts fetched independently even
during the refresh window. After: one sequential, abortable controller per
resource, finite UTC-day attempted-read budgets, exponential error/empty
backoff (up to 64x interval, additive jitter up to 20%), stop on recognized
auth failure, pause after two consecutive failures until recovery or an
explicit retry. Offline and hidden tabs do not start reads. The browser budget
persists across rerenders and same-tab reloads through **sessionStorage**,
with only numeric timing/count metadata; no payload, credential, owner ID or
record is persisted. Explicit refresh/navigation has a five-second minimum;
automatic refresh intervals below still apply. New sessions/other tabs can
have independent budgets; a server quota is necessary for global enforcement.
Library, Reminders and Ask display last successful check and stale/error text.

| Browser resource | Automatic minimum | UTC-day attempted reads per tab |
|---|---:|---:|
| Directory library + benefits (separate budgets) | 60 sec | 240 each |
| Directory Studio + workout (separate budgets) | 300 sec | 48 each |
| Library page | 60 sec | 240 |
| Reminders focus/resume (not periodic) | 60 sec | 240 |
| Ask open inbox with pending work | 15 sec | 120 (up to 2 RPC/table reads each) |

Upper bound per tab: 1,176 attempts (1,296 underlying browser reads or more
when a Studio attempt also retrieves its encrypted static package); direct
user writes, initial access checks, Supabase SDK auth refresh, other one-shot
reads and external clients are not included. No paid model calls introduced.

Widget script: one shared protected Scriptable Keychain snapshot for all
supported layouts, 30-minute minimum between network attempts, at most 48
layout requests per 24 hours (up to 192 underlying panel reads); error backoff
up to 16 hours, jitter, stale data labeled with original timestamp and not
displayed after 24 hours, authorized scopes enforced server-side. Denied
panels never fall back to old content; all-denied/401/403 stops future script
requests until re-pair. Forget/replace token clears the snapshot. Scriptable
may launch independent processes concurrently: the reservation is best-effort
across simultaneous launches, and iOS may retain rendered views. Current
device must install the updated script manually. No remote executable code.
Keychain includes the token-bound snapshot, which can contain private widget
projection data; do not use on shared devices without accepting this visibility.

Acceptance (local synthetic): 24-hour cap + 100 remounts/focus events; hidden
and offline suspension/resume; two consecutive network failures; auth stop
including remount; empty exponential jitter; retry-after helper; widget
cross-layout TTL, transient error stale timestamp and revoked token discard.
Full production acceptance still requires actual authenticated fault injection,
a real iPhone/Scriptable and server-side rate enforcement. Existing hosted
MCP limits 30/minute and 300/day; widget 120/hour; entry 60 successful additions/day;
Ask worker claim currently lacks a per-token request budget. These existing
limits are not equivalent to the requested hard per-token attempt caps.
Migration: **none** in batch 1. PR #31 merged; GitHub CI and Vercel preview/production passed (merge SHA `6119b21549e2c14029ac9b3ca33c5f506a0c90fa`). Local verify: 105 tests, build, 36 rewrite checks.

## Batch 2 — server request budgets and current usage/last activity

Before: Ask/legacy sync credentials lacked a request ceiling, entry tokens
only limited successful additions, widgets limited hourly reads, and hosted
MCP returned 429 without a reset delay. After the migration: row-lock-protected
UTC minute/day buckets count admitted requests including empty claims, duplicate
and denied/invalid operations; the existing successful-entry and hourly limits
remain. Error responses do not roll back the counter. Invalid/revoked/expired
credentials fail closed before a read/write. Authenticated tokens can still
reach the quota check; rate limiting is not an upstream DDoS protection.

| Connection | Requests/min | Requests/UTC day | Additional ceiling |
|---|---:|---:|---|
| Ask, legacy Reminders sync, Workout sync (shared per worker token) | 12 | 360 | existing 30 account submissions/day |
| Add-only entries | 12 | 120 | existing 60 successful additions/day |
| Widget | 12 | 240 | existing 120/hour |
| Read-only MCP | 30 | 300 | existing bounded read pages |

Server returns 429 and Retry-After with bucket reset seconds; direct worker
RPCs use PostgREST response settings (see [PostgREST transaction docs](https://docs.postgrest.org/en/v14/references/transactions.html)).
Edge adapters forward reset delay; Vercel returns overall 429 if every panel
is limited, and keeps independently authorized panels in mixed layouts.
External CLI processes report a retry delay (exit 75) or stop for auth (exit
77); a long-lived included transport refuses repeated calls before that delay
or after 401/403. External scheduling is still the host's responsibility.

Connection Center reads an owner-only numeric usage snapshot during the
existing refresh; displays minute/day admitted counts, daily headroom and
50/80/100% warnings. Last activity is the last admitted authenticated call,
not proof a listener is currently running. Warn after 24 hours without activity
and seven days before expiry; display countdown. No extra heartbeat polling.
Unknown/absent migration is explicitly unavailable, never treated as zero.
No historical usage, event persistence, write audit, email or renewal yet.

Local acceptance: real migration functions run in PGlite with synthetic accounts;
12-call worker burst/13th 429, shared legacy route quota, independent token,
wrong-scope denial counted, entry day threshold, worker day threshold,
widget/MCP day threshold and Retry-After, revoke/expire, inaccessible operation
bodies, owner-only snapshot, anonymous denial, re-run twice, mocked edge and
Vercel response forwarding, worker stops and quota thresholds. Production
schema prerequisite metadata confirmed (all four worker/entry/sync RPCs,
widget/MCP readers, multi-entry IDs and labels exist). No production data read
or written. Actual HTTP concurrency and 24-hour production reconciliation
remain pending; quota counters do not track denied attempts after cap is reached.

**Migration required:** `supabase/migrations/20261222053754_platform_connection_rate_limits.sql`.
Apply after all preceding migrations. The updated `olt-widgets` and `olt-mcp`
Edge Functions have already been deployed from the merged repository; no
additional adapter deployment is needed. The Vercel web build does not apply
SQL or redeploy Supabase Edge Functions. Before the migration, the UI continues
existing connection management and explicitly marks reporting unavailable.
Migration has a single transaction, preserves credential fingerprints, scopes,
expiry, existing records and RPC argument signatures; local re-run verified.
Release evidence: PR #32 merged (SHA `d82ccc6cea2051d62d1feb606f2f5694928d7de9`), CI and Vercel preview/production succeeded. Local `npm run verify`: 110 tests, build and 36 rewrite checks; separate worker test suite: 3 pass. Production signed-out directory and direct Admin login boundary checked in browser; updated widget/cache disclosure also verified for batch 1. Supabase Edge versions: `olt-mcp` v2 and `olt-widgets` v3 active, deployed files matched the checked-in source exactly, existing custom bearer authentication mode retained. Production SQL is intentionally pending operator application. No authenticated production quota test or physical iPhone test performed.

Operator activation: open the linked migration file in the public repository, run the **complete transaction** in the existing Our Life Today Supabase project's SQL Editor, then refresh Admin → Connection center. Quota headroom should load instead of the migration-unavailable message. Do not rotate existing tokens. Update Scriptable using the copy button in My Studio → iPhone widgets; old Keychain token remains. Verify a real authorized request updates last active; do not deliberately exhaust a production token. Test burst, concurrent clients, revoke and expiry with disposable synthetic credentials in a non-production environment.

Do not roll back by dropping connection records. A corrective migration can
restore the old RPC bodies and grants if needed, with no credential rotation.

## Proposed (not implemented)

- **Emergency pause for all external agent traffic:** an account-wide safety switch that pauses external integration access without deleting credentials or data. Require explicit confirmation and clear status.
- **Synthetic connection diagnostics:** an opt-in, bounded test request for each connection that confirms its scope and latency without reading or writing real family records.

Both are proposals only. Neither is implemented or scheduled without operator approval.

### 2026-12-22 — Connection Center status/readability follow-up

Grouped the four credential types into individual review cards, added connection and known-warning counts, shortened permission descriptions into scoped app chips, presented daily quota/headroom and last request prominently, and moved minute details, renaming, settings, MCP setup and revoke behind per-connection Manage disclosures. Fixed the refresh timestamp to handle epoch milliseconds. Preserved existing pairing/auth/revoke behavior, routes, and credential scopes; no migration. The widget implements the requested last-success cache already (30-minute TTL, explicit stale timestamp, maximum 24-hour stale age, cleared on credential denial). No new background calls or usage-cap changes. Synthetic rendering and pure status tests cover card hierarchy, collapsed management, unknown data and warnings; real iPhone/AT layout testing remains pending.

### 2026-12-23 — production schema inspection and notification release gate

Read-only production metadata inspection confirmed both connection-meter snapshot wrappers, the old-operation worker/entry/workout metering wrappers, all 12 request-bucket columns across worker/entry/widget connections, the workout feed table and reservation table. The migration-history list does not include the manually run metering SQL, workout feed, or reservations. The schema is present; do not indiscriminately replay those migrations or insert migration-history rows until exact deployed definitions/history are reconciled. Real concurrent cap tests and authenticated device checks remain open. Notification snapshot is a separate draft release: no notification RPC was present at inspection. New design uses an explicitly opted-in, metered existing MCP boundary and independent read-only clients; no new unmetered credential.

Next steps (not yet implemented): bounded notification worker scheduling and authenticated QA; historical usage/expiry alert history; explicit scoped update/complete operations with per-item optimistic concurrency, idempotency and audit; KCLS sync via a separately approved provider/read-only connector with no card/PIN in code, browser storage or logs. Keep manual library tracker working if sync is unavailable. No historical deployment or content deletion without specific approval.
