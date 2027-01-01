# AI integration audit · 2026-12-29

Scope covers repository code at 5963187. Deployment state, usage and spend need separate evidence.

## Decision

Freeze expansion of general assistant infrastructure. Maintain existing features and fix defects. For personal summaries, research, daily planning and email interpretation, try an external workflow first. Keep shared records, owner controls and reliable execution in the product. A family subscription must work independently of any one person's assistant account.

| Existing path | Decision and next review |
|---|---|
| Ask (AgentPanel, agentApps, olt-ask) | Directory and workout questions can use a paired worker or direct OpenAI. Keep explicit context and action consent. Check actual use of both paths before adding more panels. |
| Mira (Mira.jsx, olt-mira) | Interactive Nuance voice sessions overlap Ask for factual summaries. Maintain opt-in voice and scoped reads. Defer proactive planning, memory and background sessions. |
| Shopping (studio-list) | Keep text and photo drafts in the shopping flow. Delegate broader meal planning. |
| Finglish (olt-finglish) | Keep transcription and transliteration for immediate use. No general chat history. |
| Family OS (familyPlanner.js) | Local plans stay local. Weekly synthesis can use user-selected inputs. No new sync or assistant store. |
| Hosted MCP (olt-mcp) | Reuse existing read projections and scoped discovery. Manual and OAuth credentials retain separate lifecycles. Do not give assistants service-role credentials. |
| Bus (agent_bus, agent_bus_schedule, scripts/agent) | Retain leases, delivery and recovery for existing jobs. Keep reminder recurrence deterministic. Avoid adding generic assistant routing, cron or memory services. |
| External Accounts (olt_pushpress_credential, olt-pushpress) | Keep direct gym transactions and reconciliation. Require a supported data source before adding library account credentials. Library notices alone cannot establish current inventory. |
| Usage and owner alerts (weekly_usage, owner_alerts) | Keep aggregate facts and operational status. Delegate personal narrative reports. |

## Change review

Before expanding, identify the user action, which household records must persist, why a connected app or workflow cannot handle it, and who owns retries, consent, retention and cost. Document the decision here. Reuse a scoped operation when possible. Review permissions and failure behavior independently of the model.

The verification suite flags additional literal provider calls and API key references in application code. This is a review prompt. Dynamic URLs, new SDKs, changes to prompts or orchestration inside existing calls and external automations still need human review. Removing an integration is allowed. Check active consumers and recovery paths first.

## Workout Log · 2026-12-30

The Studio owner explicitly submits a score from Workout. Immediate feedback and provider reconciliation require a synchronous call. A connected chat would require a separate session. On each supported free-text Log, one OpenAI chat completion interprets the typed or dictated entry, selected division and programmed scoring fields. The provider receives no stored results, account identifiers or PushPress credentials from the adapter. The model has no tools. Check scores and manual option confirmation skip AI. The server parses labeled rounds and extra reps independently of notes. The server builds a numeric form from the live program before matching. The response schema is built from the live part indices and named fields. The server validates all scores and builds the mutation itself. Missing values can be supplied in the draft. Direct numeric entry via Check scores bypasses AI and verifies the form revision before submitting. Explicit lifts and matched programmed carries retain separate scores. Unresolved strength loads can remain in a verified metcon note.

The project pays for up to 24 runs per rolling day including reads. OpenAI storage is disabled for completions. Provider retention policies still apply. PushPress stores the submitted note and score. Private operational metadata is pruned after 30 days on subsequent starts. The executor checks owner, permission, active binding and input values, skips existing scores and never retries a write. Review ambiguous or partial outcomes in the app before a manual retry. No automatic Muse handoff.
