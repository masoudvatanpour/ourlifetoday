# Platform hardening roadmap

Updated 2026-12-21. Status is evidence-based; a merged web build is not evidence
that a database migration, edge function, external listener, or phone script
has been installed. Never include account IDs, titles, tokens or payloads here.

| Requirement | Status | Remaining acceptance work |
|---|---|---|
| 1 · Bounded API usage | In progress — batch 1 web polling and replacement widget script | Server-wide per-token minute/day caps and Retry-After; external worker scheduling; multi-tab/device concurrency; actual signed-in offline/revoke test |
| 2 · Reporting | Not started | Daily/7d/30d counters, errors, quota alerts, metadata-only write audit, row counts and deployment status |
| 3 · Lifecycle | Partial (existing Connection center) | Existing expiry metadata is not a heartbeat; 24h warning, 7d expiry alert, renewal preserving identity/scopes, real calls |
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
Migration: **none** in batch 1.

## Proposed (not implemented)

None. New proposals will be documented here separately from approved requirements.
