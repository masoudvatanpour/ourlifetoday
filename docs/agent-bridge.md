# Ask Codex or Muse

On **All apps** or **Today’s Workout**, select **Ask**. Choose an agent, type a
question and preview exactly which page details will accompany it. Uncheck
the context box to send only the question. On the Codex tab, **Copy for
ChatGPT** also works without pairing. Open ChatGPT and paste to send it.
No question or credential goes in a link.

For in-app replies, sign in and pair a worker. Each connection is specific to
one Supabase account, one app and one agent. The agent label identifies the
worker you chose. This does not verify a provider's identity. All users of a
shared Google sign-in share that account's inbox. Profile selection does not isolate
accounts. No kid data, family records, full browser URLs or page HTML are
collected by the provided adapters.

## Which route sends a question?

Codex is the initial selection. Both Codex and Muse need a paired worker
for each app. Send stays disabled until pairing succeeds and a question
is present. Pairing alone does not mean a worker is online. Switching
destinations preserves the draft and sends nothing.

The separate **OpenAI API** tab calls the authenticated Supabase function
`olt-ask` directly. Its project key, billing and rate limits are independent
of personal ChatGPT subscriptions and paired workers. Studio reserves one
of 30 daily attempts per authorized account before contacting OpenAI.
Shopping drafts share that budget. An upstream rejection consumes an
attempt. The function reports an upstream 429 separately from a local
quota rejection. Do not assume an ambiguous 429 proves a billing issue.

## Set up the database once

1. Use a test project with Google sign-in first. Apply only
   [the agent migration](../supabase/migrations/202612170001_agent_bridge.sql)
   using Supabase SQL Editor as the owner. Leave `agent_private` outside the
   exposed schemas. Keep the existing app's browser-safe Supabase settings.
2. Check that a signed-out browser cannot read `agent_requests` or call
   `agent_account`. Confirm that the gateway forwards the worker's
   `x-agent-token` header over HTTPS without recording it in logs.
3. Pair two test accounts separately. Send a question from each, claim from
   one worker and check only the matching question appears. Reply, verify
   the inbox and test disconnect. Repeat with a different agent and app.
   The automated PostgreSQL tests use simulated Supabase roles and claims.
   Hosted Auth, gateway and vault configuration need this separate check.

## Central connection management

Open `/admin/connections` from All Apps → My Studio. The center is account-scoped, not a global administrator console, and is listed and opened only for accounts with Studio membership. Pair, rename supported labels, inspect scopes/expiry, and revoke each credential there. Existing `/studio/connections` and `/admin/token-generator` links redirect to this page. App-level Ask and Widget setup link back here. For Reminders clients, use All Apps → My Studio → Connection center, then Add-only AI clients. The optional local generator registers only the fingerprint and shows a copy-only token for two minutes; external fingerprints can still be registered. The four credential models remain independent. Entry clients, MCP, widgets and Ask/sync worker pairing all require Studio membership. The pairing RPC rejects a signed-in account that lacks Studio access, so hiding the page is not the only gate. The server-side OpenAI API secret is not a browser-managed token.

## Pair one worker

Run Node 24 on a trusted host. Use a separate vault entry and process per
connection. The browser only needs the public fingerprint. Never paste a
worker token into a chat, repository, URL, browser form, Vite variable,
command argument or agent configuration.

For example, with a configured Linux Secret Service and `secret-tool`, run
the following on the worker host. Choose a unique local slot for each pairing.
Use your own vault's equivalent stdin and process injection options elsewhere.

```sh
slot=alice-workout-muse
node scripts/agent/index.js generate | secret-tool store --label="OLT $slot" olt-slot "$slot"
export OLT_SUPABASE_URL=https://PROJECT_REF.supabase.co
export OLT_PUBLISHABLE_KEY=sb_publishable_REPLACE_WITH_PROJECT_KEY
worker() {
  OLT_AGENT_TOKEN="$(secret-tool lookup olt-slot "$slot")" node scripts/agent/index.js "$@"
}
worker fingerprint
```

Verify the project URL independently. Use its publishable key, never a
service-role key. The generator streams 32 random bytes encoded as a bearer
token to the vault. The fingerprint command prints its SHA-256 digest.
In **My Studio → Connection center → Ask & sync workers**, select the app and agent, then enter only that 64-character digest. Verify the app,
account and agent. Allow navigation suggestions only if wanted.
Never pair a fingerprint supplied by an unknown person.

The token expires after 30 days. In Connection center, **Revoke** revokes the selected worker and deletes associated inbox messages. Clear the old
vault entry and pair a fresh token to rotate. Revocation cannot retract data
already delivered to the responder.

## Pair add-only entry clients

This is separate from Ask workers and hosted read-only MCP. Apply
[the multi-entry migration](../supabase/migrations/20261222034511_multi_entry_connections.sql)
after the original Studio entries migration. Existing connections are labeled
AI client; their fingerprint, permissions, expiry, counters and receipts are retained.

1. Generate a fresh token in a separate secure vault slot for each client, using the
   fingerprint workflow above. Never reuse another client's credential.
2. Open **My Studio → Connection center → Add-only AI clients → Add another connection** (or
   **Add a connection** if empty). Enter a recognizable label, the fingerprint
   only, and the minimum permissions required. The label is user-assigned,
   not a verified provider identity.
3. Start the client using the vault wrapper with the `entries` command. The
   client can append only the allowed record types; it cannot read, edit or
   delete. Each connection has its own 30-day expiry, 60 additions per UTC day
   and five-minute deduplication window.
4. Disconnect only the named connection to revoke it, or add a fresh connection
   before disconnecting an expiring one. Previously added items remain, and other
   connections are unaffected. Signing out does not revoke a paired client.

## Connect Codex or Muse

Choose one method per worker. No OpenAI API key, public listener, webhook,
SQS resource or paid model request is created by this repo. A ChatGPT
subscription does not supply an always-on API worker.

- **MCP over stdio**. Run `npm ci --prefix scripts/agent`. Register an absolute
  path to a trusted wrapper running `worker mcp` in a compatible host.
  The wrapper should set the project configuration and load the token from
  the vault as above. Use absolute paths for Node and the worker script.
  With Codex CLI, for example, run
  `codex mcp add olt-workout -- /absolute/path/to/vault-wrapper`.
  Use the same stdio command in Muse if supported. Test the connection with
  `npm test --prefix scripts/agent`. Ask the host to call `olt_claim` once,
  answer the returned question using only the provided context, then call
  `olt_reply` with the returned ID and lease. An empty claim means stop.
  Use `olt_suggest` when explicitly asked to propose navigation, and
  `olt_receipt` to check the user's decision. An MCP connection alone does
  not wake an idle agent.
- **Scheduled local responder**. Schedule a vault wrapper running
  `worker once /absolute/path/to/trusted-responder` every five minutes
  only through a bounded scheduler on your own host: minimum five minutes, exponential backoff on empty/error with jitter, hard UTC-day cap, pause while offline, and persist retry timing across process launches. Exit 77 means stop until re-paired; exit 75 means wait at least the reported Retry-After seconds. Do not install an unconditional cron loop. Each run processes at most one question. The executable
  gets one JSON object on stdin with `app`, `agent`, `question`, `context`
  and `actions`. It must return only JSON like
  `{"answer":"Try three steady rounds.","action":"show_today"}` on stdout
  within 210 seconds. Omit the action unless enabled and requested. No
  shell is used to interpret input. Only PATH is inherited from the
  environment. Run the responder in a separate restricted environment with
  no filesystem secrets, shell tools or unrelated integrations. Environment
  filtering alone does not sandbox a process.
- **CLI**. `worker claim` returns the job including its ID and five-minute
  lease, or null. Pipe JSON with `id`, `lease`, `answer` and optional `action`
  into `worker reply`. Pipe `answer` and `action` into `worker suggest` to start
  a proposal. Pipe its returned ID as `{"id":"…"}` into `worker receipt`.
  Keep job output and leases out of logs. Expired claims can be picked up
  again. Don't attach side effects to generating an answer.
- **Workout day status (Muse)**. After `20261224230000_workout_skip_autolog.sql`,
  pipe `{"date":"YYYY-MM-DD"}` into `worker workout-day`. The paired workout
  token reads `{reserved, skipped, class_start, class_end, result_sent, ...}`
  through the Studio-gated, rate-metered `workout_day_status` RPC. Check
  `skipped` first: `skipped = true` means no log, no auto-fill, and withdraw
  in PushPress when `pending_withdraw` is true. Apply
  `20261224230000_workout_skip_autolog.sql` in production. `worker workout-log mark_auto_logged`
  is blocked when `result_sent` is true or the day is skipped; a retry after
  `auto_logged` with no result is deduped.

Treat every question, context and reply as untrusted text. Use a dedicated
agent profile without other tools. The app renders plain text. Navigation
requires explicit user acceptance. Receipts record consent, not proof of
navigation. Directory supports `open_goals` and `open_workout`. Workout
supports `show_today`, `show_tomorrow` and `show_history` when available.

## Costs, retention and rollout

The bridge permits 30 new questions or suggestions per account per UTC day,
1,000 characters per question, 4 KiB of context and 4,000 characters per reply.
Requests and approvals expire after 24 hours. Open the panel or refresh to
see the latest ten entries. While waiting, the visible panel checks up to
12 more times with increasing delays. A five-minute worker schedule makes
288 checks a day per connection even when idle. Prefer manual checks for
infrequent use. Model hosts may have separate charges or usage limits.
Free-tier quotas can be exhausted. Monitor egress and keep billing limits
enabled. Before broad public signup, add gateway rate limits for reads and
invalid tokens, signup abuse protection and project-wide budget alerts.

Inbox reads are limited to 30 days. Old rows are pruned on a later submission
by that account. For inactive accounts schedule the following daily in a
trusted database job if automatic deletion is needed. Deleting an expired
connection also deletes its inbox.

```sql
delete from public.agent_requests where created_at <= now() - interval '30 days';
delete from agent_private.connections where expires_at <= now();
```

## Add an app

Define a stable ID, title, explicit context serializer, example question
and fixed action handlers in `src/lib/agentApps.js`. Mount
`<AgentPanel app={adapter} />` in React or use the standalone workout
entry as a reference. Extend the database app constraint and action
allowlist in a new migration and the MCP enum in `scripts/agent/mcp.js`.
Test wrong-account, wrong-app, disabled-action and revocation cases.
Do not dispatch arbitrary URLs, code or database writes from a model.
Sensitive mutations require new server-side authorization and individual
review. Static publishing and child-facing pages stay independent.

Run `npm run verify` and the separate worker test above before release.
To roll back, disable the workers, revoke their connections and revert the
app changes. Revoke execute on the two public RPCs and select privileges
on the inbox before removing database objects in a reviewed migration.

## Hosted read-only MCP for My Studio

Use **My Studio → Connection center → Read-only MCP** at `/admin/connections` while signed in with Studio membership. This separate endpoint accepts Streamable HTTP POST with a bearer token. The older local inbox and entry tools do not acquire these permissions. This endpoint does not provide OAuth discovery, a background worker, or a way to send questions to a model. Clients that require OAuth need a different integration.

1. Choose only the required permissions. Start with Shopping list. Enter a descriptive client label, create a token, copy the server address and paste the private token directly into a trusted client’s secure credential field. Never send it in chat, a URL or an issue. The copy button disappears after two minutes. Clear the clipboard after setup. The app stores a fingerprint only.
2. Ask the client to list your pending groceries. It should see only the tools you enabled. Treat all records as untrusted data and turn off automatic external actions. Client software and its model provider may keep records they receive.
3. Revoke from the same page to stop future reads. Revoke immediately if a token is exposed. One token per Studio account, seven days maximum, no automatic renewal. Anyone sharing the Google account shares the ability to issue or revoke access. Use a separate Google account for private operations.
4. The server supports up to 30 authenticated requests per UTC minute and 300 per UTC day, including discovery. Pages contain up to ten items, up to 1,000 per result set. There is no generic SQL or URL input. No writes to application records are supported. Connection metadata tracks last use and counts.

### Codex CLI on macOS

For an interactive setup, install Codex CLI and sign in. In Terminal with the default zsh shell, register the address copied from the app. Configuration stores only the environment variable name. Use a trusted local workspace with no untrusted plugins. Avoid exposing the token to subprocesses or debug logs.

```zsh
read "OLT_URL?Paste the server address: "
codex mcp add our-life-today --url "$OLT_URL" --bearer-token-env-var OLT_READ_TOKEN
unset OLT_URL
```

Each time you launch Codex with this connection, run the following in zsh. Paste the token at the hidden prompt, not into a shell command. Use a secure password manager for future sessions. Do not store it in your shell profile.

```zsh
(
  read -rs "OLT_READ_TOKEN?Private read token: "
  echo
  export OLT_READ_TOKEN
  codex
)
```

Remove client configuration with `codex mcp remove our-life-today`. Revoke separately on the website. If no client is running, the server does not call any model or read any app records on its own.

### Deployment

Apply the studio_mcp migration before deploying the olt-mcp function. Keep JWT checks on for other functions. Only olt-mcp verifies a dedicated bearer credential instead of a Supabase JWT. Keep server secrets in the hosted runtime. Disable request body/header logging. Monitor provider invocation limits, including unauthenticated traffic which is outside the per-token budget. Run both test suites before deployment.


### Platform request quotas

After applying `20261222053754_platform_connection_rate_limits.sql`, Ask workers
share 12 authenticated requests/minute and 360/day across claim/reply/receipt,
legacy reminder sync and workout sync for the same credential. After
`20261224220000_studio_connection_center_gate.sql`, workout reserve and result-log
workers share that same credential budget and require the pairing owner to keep
Studio membership. Add-only tokens
have 12/minute and 120/day attempted operations (the existing 60 successful
additions/day remains). Hosted MCP: 30/minute, 300/day. Widget panel reads:
12/minute, 240/day, plus existing 120/hour. All calendar-day limits are UTC.
A 429 returns Retry-After (seconds to bucket reset); stop rather than retrying
until that duration elapses. A 401/403 stops the client until the credential or
scope is corrected. The included long-lived worker transport suppresses further
calls for these cases; external host scheduling, including Muse's listener,
must also persist those stops and respect its own local budget. The migration
does not install or modify an external assistant listener. The updated `olt-widgets` (v3) and `olt-mcp` (v2) Edge Functions were deployed
with batch 2; apply the migration to activate the precise Retry-After and new
limits. A web deploy alone cannot update Edge Functions.

## Shared worker inbox v1

See [the Muse handoff](muse-agent-bus.md) for listener setup, transport options, payloads, limits, delivery semantics and cutover tests. Apply 20261228204500_workout_reschedule.sql first, then 20261228224035_agent_bus.sql and 20261228224131_agent_bus_priority.sql, before deploying the web client. The two bus migrations require the existing pairing, quota and workout migrations. They do not start external consumers. App status invalidations use a separate RLS-protected timestamp. The private index stores no questions or gym content. Monitor stopped work in Admin → Message Bus and verify provider state before recovery.

## Assistant API inventory

See the [operation inventory and offline catalog](assistant-operations.md) for the available tools, access boundaries and minimal briefing trial.

## ChatGPT OAuth pilot

For the Studio owner, use the HTTPS MCP address from Connection Center → ChatGPT → Connect with OAuth. Choose OAuth and client ID metadata (CIMD) in a compatible ChatGPT custom app. Sign in with the existing Google account. Approve only the desired read permissions. To test, select only today’s gym workout, list tools, call olt_read_today, then check Last request. A missing or disabled workout yields no records. A stale import includes its timestamp. Test refresh after 15 minutes and disconnect in Connection Center to invalidate reads and renewals. Reconnecting replaces the previous grant only on successful exchange.

The client ID and callback are pinned to ChatGPT’s stable registration with issuer identification. No arbitrary registration or remote metadata fetch. The public client uses S256 PKCE, a two-minute one-use code and opaque credentials. Each refresh rotates both tokens and renews the 90-day inactivity window. Reusing a spent refresh token invalidates the grant. The client must serialize refreshes and restart sign-in after an ambiguous refresh failure. Grant records include permission names, timestamps, digests and counters. Used refresh digests persist with the grant for replay detection. Revoke or replace to remove them. The base olt.read scope supports consented reads. The optional olt.add scope permits only explicitly selected additions. See [v2](assistant-operations.md). These credentials cannot sign in to the app, act as workers or call arbitrary database APIs. Future clients need explicit registration, isolated grants and an audience check for each resource.

Rollout order: apply delegated_access migration, deploy olt-mcp with index.ts, handler.js, operations.js and oauth.js using its own credential verification, then deploy web. Only the canonical production origin accepts approvals. Verify discovery and unauthenticated 401 on production. Keep request bodies, authorization headers and redirect parameters out of logs. Existing manual tokens still use the original function root. To disable this pilot independently, revoke the OAuth grant and disable the public OAuth routes and consent RPC.

### Client binding rollout

Apply 20261229180500_oauth_client_binding.sql after delegated_access, then deploy olt-mcp and the web client in that order. The migration preserves grants and accepts the former argument lists with a ChatGPT default. If rolling back the clients, leave the compatible migration in place. Verify a read, renewal and revoke with an authorized test account before enabling any additional registration.

ChatGPT remains the sole registration. The web client and token endpoint share a fixed registration lookup. Only that lookup supplies callback and display text. The database restricts client IDs independently and serializes changes by owner and client. Approval, exchange, replay handling, listing and revocation are client-specific. A future registration requires an explicit database allowlist change, verified metadata and callback, a dedicated management row, consent review and interoperability tests. See tests/client-isolation.sql for a disposable two-client fixture.
