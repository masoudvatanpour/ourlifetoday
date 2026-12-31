# Assistant operation inventory

Use the existing hosted MCP server for personal briefings. It already handles scoped discovery, bounded reads, rate limits and stale gym data. A second adapter would duplicate the proxy and access checks. Briefings require no write permissions.

## Inspect the interfaces offline

From the repository root with Node 24, run `npm ci --prefix scripts/agent`, then `npm run --silent --prefix scripts/agent catalog`. The JSON output contains tool names, descriptions, annotations and input schemas grouped by transport. It uses synthetic scopes and credentials with local handlers and stdio discovery. It cannot tell which grants are active on a live account. Always use the connected client's tools/list for actual availability.

## Hosted reads

OAuth uses /mcp through api/mcp.js and olt_delegated_call, with olt_delegated_read enforcing access and request limits. Manual tokens go to the olt-mcp function root and olt_mcp_read. Both use agent_private.mcp_page after authorization. Request only relevant tools. A read response has records and nextOffset, with up to ten records per page. An empty page, a missing grant and a failed request have different meanings.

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

## OAuth MCP v2

The hosted server supports 17 reads and four additions. The original seven permissions are unchanged. Existing clients gain nothing until the owner reconnects. Read-only manual tokens, local entries and worker credentials keep their prior boundaries.

| New tool | Selection and meaning |
|---|---|
| olt_get_workout | Pacific date, imported programming only. Check stale and updated_at |
| olt_get_workout_status | Pacific date, recorded booking state, start/end, skip, withdrawal and result state. No provider action |
| olt_gym_overview | Gym, freshness, program archive and scheduled classes with reported availability. Class times are a snapshot. |
| olt_training_summary | Logged days, scored parts, division counts, monthly frequency, common programmed movements and recorded personal bests |
| olt_workout_history | Search scores, sets and private notes by workout, movement, division or date |
| olt_workout_progress | First, best, previous and latest comparable attempts, including changes since the previous result |
| olt_compare_athlete | Omit alias to see consenting aliases. Supply one exact alias to compare scores on shared dates. |
| olt_gym_benchmarks | Median, applicable mean and tie-adjusted percentile with five or more other opt-in athletes per matching result |
| olt_list_properties | Paginated IDs, addresses, occupancy and lease dates. No tenant contacts |
| olt_rental_summary | YYYY-MM month and optional exact property_id. Counts properties, includes maintenance in expenses and estimates full-month rent for currently leased properties overlapping the month. No proration, historical rent schedule or bank confirmation |
| olt_add_reminder | title and optional date |
| olt_add_shopping_item | title of one unchecked item |
| olt_add_expense | property_id, title, date and positive USD amount with at most two decimals |
| olt_add_rental_reminder | property_id, title and date |

All additions accept an optional source_ref. Use one stable opaque reference per action, for example the upstream event ID plus an action index. Never include a message body, credential or personal detail. The same account, operation and reference deduplicate across OAuth clients for 30 days. A changed payload for that reference yields source_conflict. Without a shared reference, identical normalized payloads are suppressed for five minutes when at least one reference is absent. Different nonempty references denote distinct actions. Legacy entry receipts remain separate. Avoid dual-writing.

Results are added, already_added, source_conflict, invalid_target, invalid_input or daily_limit. Never assume success on timeout. Keep the original route for reconciliation. The private activity table records operation outcomes without payloads for admitted tool calls. Housekeeping runs on subsequent usage. Limits are 30 requests/minute and 300/day per grant, plus 60 successful additions per owner and registered client per UTC day.

### Release and acceptance

Apply 20261229230000_mcp_operations.sql after oauth_client_binding. Deploy olt-mcp including operations.js with internal token verification before updating the web client. Clients request olt.read and optionally olt.add. Additions require both the add request and a separate owner checkbox per operation. Never reuse another client's registration. Only ChatGPT is enabled. Keep Muse on its existing route until its exact client metadata, redirect, PKCE, refresh and scope support can be verified.

1. Verify an existing grant still lists only the original tools. Reconnect and reselect desired permissions. A read-only request must hide addition checkboxes.
2. In a test account select only reminders addition. Verify discovery excludes reads. Submit one synthetic reminder twice with the same reference. Expect added then already_added and a single item in Reminders. Remove the item manually.
3. Check a known class against the Reserve and Log views. Compare an individual rental month and the property count with Rental Brain. Do not test expenses against real ledgers.
4. Confirm renewal after 15 minutes and refusal after disconnection. If rolling back, disable new additions in the handler first and revoke grants containing them before reverting the client. Preserve the additive migration.


### Workout comparison guide

Apply 20261231220751_workout_intelligence.sql after the score and OAuth operations migrations. Deploy olt-mcp, then the app. The owner reconnects from the assistant, keeping desired existing permissions and selecting individual new reads. No addition permissions are necessary. The MCP has no membership, invitation, import or sharing writes.

Use inclusive Pacific dates in from and to. Search workout names without worrying about capitalization or punctuation. For example, ask “When did I last do Sprint, and how did my time change?” Check history as well as progress when titles match across different versions. Inspect match_basis before making claims. A name alone cannot establish that the prescription was identical. Progress separates score formats, units, divisions, rep sequences and available programming or entered variants. The workout archive preserves the last observed version per day. Programmed movements do not prove performance.

Time is minutes and seconds. Positive changes mean seconds faster, additional reps or higher top-set load. Rounds compare whole rounds first and then extra reps without assuming a round length. Notes, unknown formats and ambiguous duplicate attempts are excluded from numerical comparisons. History reads the latest synced scores and includes older standalone log notes. An import with the same date, normalized title, type and division yields to a synced score. Counts reflect available coverage only. Use nextOffset on paged results. Gym overview accepts a separate program offset in tens. Use smaller date windows for more than 50 classes.

The signed-in workout panel accepts the athlete’s own CSV in batches of 500 with a 20,000 result limit per account. Use the blank template and preview, and repeat an optional variant label only for the same prescription. Deleting imports leaves synced results intact. This path makes no external provider requests.

One owner-issued invitation lasts 24 hours and can be used once. Confirm the display name out of band. Adults can share direct and group results separately for 90 days. The recipient’s authorized clients can compare on matching workout dates. Direct responses contain an alias and numeric results. Pool results exclude the viewer and suppress groups smaller than five. Percentile gives half credit for ties. No tool returns peer notes, account IDs or a gym roster. A small participating sample can be recognizable and does not represent the whole gym. Revocation or disabling Workouts ends access to future queries. Previous answers can remain with recipients. Review permission, privacy notices and retention before any broader rollout.
