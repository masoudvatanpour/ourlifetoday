# Assistant operation inventory

Use the existing hosted MCP server for personal briefings. It already handles scoped discovery, bounded reads, rate limits and stale gym data. A second adapter would duplicate the proxy and access checks. No new write endpoint, service account, schedule or token store is needed for a briefing.

## Inspect the interfaces offline

From the repository root with Node 24, run `npm ci --prefix scripts/agent`, then `npm run --silent --prefix scripts/agent catalog`. The JSON output contains tool names, descriptions, annotations and input schemas grouped by transport. It uses synthetic scopes and credentials with local handlers and stdio discovery. It cannot tell which grants are active on a live account. Always use the connected client's tools/list for actual availability.

## Hosted reads

OAuth uses /mcp through api/mcp.js and olt_delegated_read. Manual tokens go to the olt-mcp function root and olt_mcp_read. Both use agent_private.mcp_page after authorization. Request only relevant tools. A read response has records and nextOffset, with up to ten records per page. An empty page, a missing grant and a failed request have different meanings.

| Tool | Source and useful fields | Planning limit |
|---|---|---|
| olt_read_reminders | personal_reminders, active title and due_date | Date only, no completion history |
| olt_read_today | workout_feed with workout_settings enabled, Pacific date, parts, updated_at and stale | OAuth only. Programming cannot confirm a booking or attendance |
| olt_read_workouts | workout_days, day, title and plan | Personal plans, separate from the gym feed |
| olt_read_rentals | rental_entries, open maintenance and reminder titles, dates and priorities | Cannot infer payment or tenant status |
| olt_read_shopping | studio_list, title and checked | Exclude checked items from outstanding errands |
| olt_read_goals | families, kids, goals and goal_logs, active goals and seven-day counts | UTC window. Avoid names in shared summaries |
| olt_read_history | studio_answers, saved questions and abbreviated answers | Sensitive, omit from routine briefings |

## Separate capabilities

| Interface | Operations | Boundary |
|---|---|---|
| Add-only stdio via add_entry | olt_add_reminder, olt_add_goal, olt_add_rental_reminder, olt_add_expense | Separate pairing and explicit intent. A reminder takes a title and optional date. Expense records do not transfer funds |
| Ask worker stdio via agent_worker | olt_claim, olt_reply, olt_suggest, olt_receipt | App-specific worker with leases. Receipts refer to proposals |
| Gym worker CLI | workout_day_status, workout_reserve_worker, workout_log_worker | Dedicated worker credentials. Keep reservation changes and result logging in the existing execution flow |
| Message bus | agent_bus, agent_bus_control, agent_bus_schedule | Delivery, recovery and deferral. A wake grants no access |
| Signed-in app | reminder_schedule, notification_feed, weekly_usage | Application and role checks remain in force. No hosted MCP tools for these operations |

Benefits, library inventory, counters, Family OS plans and event calendars are outside this hosted catalog. Use a separately authorized calendar connection or user-supplied context for fixed appointments. Report missing sources. Do not fall back to privileged database access.

## Minimal briefing trial

1. Where OAuth is available, select active reminders and today's imported gym program only. A manual connection can cover reminders alone.
2. Ask for three priorities and calendar conflicts. A missing calendar leaves availability unknown. A stale import must be labeled. Do not infer a class time.
3. Keep write tools disconnected. A capture request can produce a draft until the user explicitly authorizes a separate addition.

The worker suite exercises the official SDK against the real proxy and handler with synthetic database responses. It checks discovery, pagination, stale data and denied operations. It does not establish live provider support, account linkage or successful production refresh. See [agent setup](agent-bridge.md) for the OAuth pilot and [worker delivery](muse-agent-bus.md) for job handling.
