---
name: olt-agent-integrations
description: "Maintain Muse or Codex connectivity, app Ask, agent inbox/leases, pairing token generator, add-only client, read-only hosted MCP, direct OpenAI calls or status polling."
---

# Agent bridge and connections

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Use `docs/agent-bridge.md` as the setup/operations source of truth. Inspect `src/components/AgentPanel.jsx`, `src/lib/agentApps.js`, `src/lib/pairingToken.js`, `src/pages/Connections.jsx`, `scripts/agent/`, `supabase/functions/olt-ask/`, `supabase/functions/olt-mcp/`, `supabase/migrations/202612170001_agent_bridge.sql`, `supabase/migrations/20261218173000_studio_entries.sql`, `supabase/migrations/20261219052100_studio_mcp.sql` and relevant later migrations.

- Keep the credential boundaries separate: Ask worker (claim/reply/propose with a leased request and app/agent-scoped pairing); Studio entries (add-only allowlist and deduplication); hosted Studio MCP (read-only Streamable HTTP with separate short-lived token, bounded scopes/pagination/rate, no writes); direct AI (authenticated, administrator-granted quota, server-only provider secret); widgets (separate read-only token). Do not share credentials or backdoor access between these systems.

- Entry clients are multi-connection per account: see `supabase/migrations/20261222034511_multi_entry_connections.sql`. The fingerprint uniquely authenticates one connection; its UUID keys receipts, quota updates and revocation. The owner remains the server-derived account. Preserve existing fingerprints, scopes, expiry, counters and receipts on migrations. New pairing uses insert, never owner-keyed upsert or delete; list only ID, label, scopes and expiry. Each connection has independent five-minute dedupe and 60 additions per UTC day.

- Raw token generation is local; register only fingerprints, store raw values in the agent's secure vault, transmit only via required headers, never URLs or logs. Worker must not supply another user ID, app or arbitrary actions; bind claim/reply to ID and lease, reject stale/revoked/expired/invalid credentials. Treat questions, context, model output, provider data and MCP records as untrusted text; keep side effects explicitly authorized. Read receipts are not proof an action occurred.

- Add a new Ask app via explicit context serializer/action map in `src/lib/agentApps.js`, corresponding mounted panel and DB/MCP enum changes; don't dump all apps' private data into context. Persist answer history only under existing user opt-in. Unknown/failed provider quotas must fail closed; distinguish API billing from ChatGPT subscription. A paired connection or polling endpoint does not itself run a background assistant; report actual worker/poll status and count semantics.

- Run `npm ci --prefix scripts/agent && npm test --prefix scripts/agent` and `node --test tests/agent.test.js tests/mcp.test.js tests/pairing-token.test.js` plus full verification. Test cross-account/wrong-app/wrong-scope, duplicate entries, quotas, invalid JSON, leases, nonconsented actions, revoked/expired credentials and context minimization without making paid calls or touching real records.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

- The private Connection center at `/admin/connections` is the sole management surface, listed only in the authorized My Studio catalog and gated by Studio membership on entry. It aggregates already authorized metadata for add-only clients, widgets, Ask/sync workers and hosted MCP. Do not request fingerprints, tokens, message content or the private connection table in inventory reads. Pair using a client-generated fingerprint or ephemeral browser generation in `connectionManagement.js`; register only fingerprints, keep raw secrets transient for two minutes, clear on navigation. Add-only and MCP labels can be renamed without rotating tokens; widget permissions may be edited using exact owner and expiry. Do not change scopes on other credential types or widen grants. Ask workers keep their per-account/app/agent identity; Connection Center and `agent_account` pairing require Google Studio membership on the server. Apply `supabase/migrations/20261224220000_studio_connection_center_gate.sql` so non-Studio accounts cannot pair, sync, or keep live worker tokens after membership is revoked. Legacy URLs redirect to `/admin/connections`. Pairing validity is not a heartbeat; last inbox event is not last poll. Add-only last activity is not exposed by the existing schema. Warn within seven days of expiry. Disconnect with exact connection identity and confirm the consequence, especially deletion of Ask inbox requests.

- Open Ask inboxes use the bounded browser scheduler: 15-second automatic minimum, 120 attempted refreshes per UTC day per tab (two reads per refresh at most). No background inbox polling after close. External workers still require server-enforced ceilings and host-side bounded scheduling; never interpret a successful pairing as an active listener.

- Platform quota migration `20261222053754_platform_connection_rate_limits.sql` adds row-locked UTC minute/day request budgets for worker (12/360, shared with legacy sync), add-only (12/120, plus existing successful additions ceiling), widget (12/240 plus hourly ceiling), MCP (30/300 existing). `20261224220000_studio_connection_center_gate.sql` applies the same worker budget to `workout_reserve_worker` and `workout_log_worker`. Keep old operation bodies inaccessible to clients, return 429 with Retry-After without rolling back counters, and stop on auth failure. Connection Center's owner-only snapshot is numeric metadata and last admitted request, not a live listener ping. Deploy both matching Edge Functions after migration; web deployment alone does not activate server caps. External schedulers must persist retry/stop state, and never retry unconditional cron processes after exit 75/77.

- Connection Center review view: compact grouped cards show permission chips, expiry, last authenticated request, daily UTC quota and visible threshold/stale warnings. Native, initially collapsed Manage connection disclosure contains minute usage, precise expiry, inbox event, rename/settings, MCP address copy and confirmed revoke. Never treat unknown usage as zero or reveal a raw token in the inventory. Report the metadata check timestamp; it accepts both ISO strings and epoch milliseconds. Keep narrow-screen controls readable and preserve group hash links.

Apply 20261226203000_managed_connections.sql after Studio builders. Super admins assign connections via Manage admins. Admins can activate a seven-day offer once with a local fingerprint, and see their own connections only. Never transfer an owner token. Require revocation and reassignment to change scopes. Assigned workers are directory replies only. Keep direct SQL write restrictions and worker pairing guards covered in tests/studio-connection-gate.test.js.

- Keep the shared browser subscription scoped to one client and owner. The worker uses a single wake/retry/recovery timer. Run tests/bus-updates.test.js and tests/bus-worker.test.js for lifecycle and expiry behavior.

- Shared bus v1 uses agent_bus and the private routing index. See docs/muse-agent-bus.md. Keep the legacy workers and the existing credential boundaries. A wake signal is never authorization. Preserve the shared per-pairing counters, stale-lease rejection, late-cancel policy and signal-only payloads. Verify both worker tests and simulated Postgres bus tests. Listener registration does not mean an agent is online.

- The PushPress worker is a service-bound reserve-only consumer, separate from the bearer-based workers. Keep the owner check, nonce validation, lease and pre-write receipt together. See docs/pushpress-executor.md and test both migration and provider logic.

Owner OAuth pilot: see docs/agent-bridge.md. Keep the registered client, resource, callback, S256 binding, consent and scoped credentials separate from app sessions. Do not broaden manual pairings. Test rotation and revocation with tests/delegated.test.js and check both HTTP transports after deploying olt-mcp.

Keep provider controls in Admin → External Accounts and queue controls in Admin → Message Bus, both owner-only. Connection Center handles clients and grants. Preserve the original worker, owner and expiry on recovery. Never expose a lease or enable generic replay of provider effects. Test the bus control migration in tests/workout-skip-autolog.test.js.

Keep Vault resolution service-only, use the active nonce run or verified owner, and never return token data to the browser. Delay only pending, unclaimed Ask and result work via agent_bus_schedule. Preserve the 24-hour Ask deadline, active pairing and existing worker quotas.

For delegated access, follow the client binding rollout in docs/agent-bridge.md. Preserve client-specific consent, exchange, renewal, replay handling and revocation. Run tests/delegated.test.js and tests/ai-boundary.test.js. Review docs/ai-boundaries.md before expanding AI integrations.

MCP v2 supersedes the read-only OAuth guidance only for explicitly selected additions. Manual MCP remains read-only. Keep registration pinned and new permissions off by default. Run tests/delegated.test.js and the worker catalog suite when editing operations.js, authorization or receipt semantics. See docs/assistant-operations.md for the rollout and limitations.

### Workout tools

The six additional training reads require separate owner OAuth selections. Keep scopes aligned in operations.js, the grant validator, consent form, scope labels, agent catalog tests and docs/assistant-operations.md. Individual and group sharing are independent, live checks. Never add a member lookup by ID, expose a private note to a partner or grant the tools to an existing connection automatically. Run tests/training.test.js and the offline MCP SDK suite.
