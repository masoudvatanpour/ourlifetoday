# Agent Skills

Industry convention: `.agents/skills/<skill-name>/SKILL.md` (Agent Skills format: YAML frontmatter `name` + `description`, then instructions). Any agent (Muse, ChatGPT, Grok) can load these; personal data, tokens, and account specifics live in Supabase behind RLS / secure vault, never in this public repo.

## Daily agent workflows

| Skill | Cadence | Owner |
|---|---|---|
| [crossfit-workout](crossfit-workout/SKILL.md) | Daily 7:00 AM pull/sync/art; result checks 3× after class | Agent + mechanical executor |
| [school-calendar-sync](school-calendar-sync/SKILL.md) | Mon–Fri 7:15 AM | Agent |
| [reminders-sync](reminders-sync/SKILL.md) | On demand, add-only | Agent → app |
| [email-triage](email-triage/SKILL.md) | Proactive checks | Agent |
| [rental-bill-monitoring](rental-bill-monitoring/SKILL.md) | Proactive checks; bill alert 1–2 days after due-miss | Agent |

App-feature skills (`olt-*`) describe building/maintaining Our Life Today features. Workflow skills above describe recurring agent jobs that use the app/bus. Line: Our Life Today owns family state, deterministic workflows, and UI; AI providers are interchangeable brains plugged in via Agent Bus / MCP.
