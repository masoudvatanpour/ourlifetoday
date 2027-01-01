# Our Life Today

## Public app review

For every new feature or material change, use the [public-app-review skill](.agents/skills/public-app-review/SKILL.md) during planning and before finishing. This includes code, content, forms, assets, pricing, dependencies, integrations, authentication, configuration and changes to who can see an app.

Identify **each** affected app and its signed-out surfaces, including deep links, the directory, sign-in, static files and embedded games. Reassess all 20 checks separately per affected app. Follow the skill even when a private feature can affect a shared bundle, a redirect, an API or a public card. When there is no public effect, record the boundary you verified. Keep unrelated apps unchanged.

Update [the review record](docs/public-app-review.md) when its evidence, coverage, decisions or outstanding work changes. Run `npm run verify` and report the relevant findings, fixes and remaining uncertainties. Automated tests check coverage and specific behaviors. Human review is still required. Never put personal data, secrets or sensitive reproduction details in review documents.

## App-specific maintenance skills

Use the applicable skill(s) below **in addition to** the public-app-review skill, not instead of it. For cross-app changes, read each affected app's skill and the shared app-shell or integration guide as needed. The skills record engineering contracts; check the current implementation, migrations and tests before changing them.

| Area | Skill |
|---|---|
| Directory, in-app notifications, Google login, route return, badges, mobile refresh | [olt-app-shell](.agents/skills/olt-app-shell/SKILL.md) |
| Home Dashboard, layout, forecast and shared display | [olt-home-dashboard](.agents/skills/olt-home-dashboard/SKILL.md) |
| Family Goals, progress, rewards, parent tools | [olt-family-goals](.agents/skills/olt-family-goals/SKILL.md) |
| Little Wins Arcade and individual games | [olt-arcade](.agents/skills/olt-arcade/SKILL.md) |
| Dice Roller | [olt-dice-roller](.agents/skills/olt-dice-roller/SKILL.md) |
| Rental Brain | [olt-rental-brain](.agents/skills/olt-rental-brain/SKILL.md) |
| Library Tracker | [olt-library-tracker](.agents/skills/olt-library-tracker/SKILL.md) |
| Benefits Hub | [olt-benefits-hub](.agents/skills/olt-benefits-hub/SKILL.md) |
| Counters | [olt-daily-counters](.agents/skills/olt-daily-counters/SKILL.md) |
| Yearly Goals | [olt-yearly-goals](.agents/skills/olt-yearly-goals/SKILL.md) |
| Reminders and schedules | [olt-reminders](.agents/skills/olt-reminders/SKILL.md) |
| Family Storybooks and classic narration | [olt-family-storybooks](.agents/skills/olt-family-storybooks/SKILL.md) |
| Meal Planner, recipes and backups | [olt-studio-access](.agents/skills/olt-studio-access/SKILL.md) |
| Family OS, local planner and backups | [olt-studio-access](.agents/skills/olt-studio-access/SKILL.md) |
| My Studio catalog, access and encrypted packages | [olt-studio-access](.agents/skills/olt-studio-access/SKILL.md) |
| External Accounts, Today’s Workout and scheduled gym feed | [olt-workout-feed](.agents/skills/olt-workout-feed/SKILL.md) |
| iPhone/Scriptable widgets and scope updates | [olt-iphone-widgets](.agents/skills/olt-iphone-widgets/SKILL.md) |
| Muse/Codex, Ask, MCP, pairing, AI provider, Message Bus, agent polling | [olt-agent-integrations](.agents/skills/olt-agent-integrations/SKILL.md) |
| Mira live assistant | [olt-mira](.agents/skills/olt-mira/SKILL.md) |
| Shopping list | [olt-shopping-list](.agents/skills/olt-shopping-list/SKILL.md) |
| Finglish | [olt-finglish](.agents/skills/olt-finglish/SKILL.md) |
| Piano Coach | [olt-piano-coach](.agents/skills/olt-piano-coach/SKILL.md) |

When adding an app or materially changing its contracts, create or update its focused skill under `.agents/skills/`, keep this routing table aligned, and extend the existing review record as required. Do not duplicate the 20-point review, store private data in skills, or overwrite unrelated guides. Keep agent guidance in version control with the code it describes.

## AI infrastructure

Follow [the AI integration decisions](docs/ai-boundaries.md). Maintain existing paths. Defer new general-purpose assistants, memory stores, workflow engines and credential stores unless the task explicitly revisits that decision. Prefer a personal workflow for reasoning and existing application services for household state and transactions.
