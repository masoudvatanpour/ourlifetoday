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
In **Ask → Codex or Muse → Set up**, enter only that 64-character digest. Verify the app,
account and agent. Allow navigation suggestions only if wanted.
Never pair a fingerprint supplied by an unknown person.

The token expires after 30 days. Under connection settings, **Disconnect and
erase inbox** revokes access and deletes associated messages. Clear the old
vault entry and pair a fresh token to rotate. Revocation cannot retract data
already delivered to the responder.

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
  on your own host. Each run processes at most one question. The executable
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


## Read the notification snapshot

Notifications in All apps displays the combined number of open notifications,
including reminders due in the future. The inbox distinguishes urgent items
(due today, overdue, undated, or a new workout) from upcoming reminders.
Completion at the source removes an item; a workout is acknowledged by viewing
that exact workout or choosing Mark read. A substantive update gives the workout
a new version and can notify again. Merely changing an import timestamp or
Today/Tomorrow label does not. Old workouts are not alerts.

The signed-in directory and notification center call the same
`POST /api/notifications` endpoint every minute while visible and on focus.
The app icon also gets a numeric badge in supporting installed browsers,
when the page can refresh; it clears on sign-out. This is **not** a closed-app
push service. Source edits refresh a supported installed badge as well.
No notifications are fetched by signed-out directory visitors or persisted
in browser storage.

The snapshot derives personal and rental reminders (not historical
maintenance or finances), unread current/future personal and opted-in gym
workouts, and unfinished one-off School Week reminders (not recurring
classes or daily goals). It includes a schema version, generation timestamp,
local date, app availability, exact aggregate and per-app counts, and the
first 50 notifications with stable IDs, dates, status and fixed internal
destinations. The `truncated` flag indicates more alerts. The `partial` flag
means the gym import could not be read; do not report its count as complete.
Workout and school alerts use generic titles, never plans, child names,
school details or profile IDs. Reminder titles are untrusted user content.
The endpoint authorizes the caller in Supabase before reading the gym
import; personal plans override an imported workout on the same day.
A per-account receipt identifies the workout's content version. No workout
plan, private addresses or financial data are sent as structured fields.

**Add an app adapter:** give it a stable app ID; derive notifications from
authoritative owner-scoped records; use one stable ID per outstanding item
or semantic version; exclude resolved items and recurring background state.
Add an app availability row, explicit assistant read scope and source-link
allowlist. Keep the source data in its existing system of record. Extend
the SQL/aggregation tests to verify counts, deduplication, account isolation,
clear behavior, and source failures. Apps with no actionable or newly
published items do not generate artificial notifications.

The notification migration is additive and must be applied before deploying
a frontend that calls it. Do not add OAuth agents to the existing Supabase
project without first checking that third-party access tokens cannot access
unrelated Data API tables, storage or RPCs under the existing RLS rules.

For a trusted MCP client, generate a **new** token directly into its vault
with the same generator described above. Do not reuse an inbox or write
token. Pair its fingerprint in **All apps → Notifications → Connect an
assistant**. Select the intended client and explicit read scopes, then
authorize. In the client wrapper use `worker notifications-mcp` to expose only
`olt_notification_snapshot`, or run `worker notifications` for a single live
JSON result. Both call the app's authenticated aggregation endpoint, including gym releases. Install the worker dependencies as documented above. The
server derives the owner and scopes from the token; clients cannot supply
an account ID. Each labeled client has its own expiry and revocation.

For ChatGPT or a hosted assistant, use a separately authenticated hosted
MCP connection or a supported secure tunnel to this read-only server. The
stdio command is **not** a public ChatGPT connector. Do not put a bearer
token in a URL or make this endpoint public without authentication. Verify
that the target host can invoke the read tool, then set up a periodic summary
(task cadence suggested: hourly or daily, and notify only when action is
needed). A scheduled task or always-on trusted host is needed to poll when
a chat is idle; a tool connection alone never wakes an assistant. No model
calls are made by the app's one-minute polling loop.

Before release: run the verification and worker tests; apply and verify the migration with synthetic test identities and verify signed-out, two-account, wrong-scope, expired
and revoked-token behavior over the live gateway. Check notification
center and badges on desktop and mobile. Verify provider retention and
rate limits before running unattended polling. Revocation blocks future
reads, not previously received data.
