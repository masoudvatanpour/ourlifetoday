# Our Life Today

## Public app review

For every new feature or material change, use the [public-app-review skill](.agents/skills/public-app-review/SKILL.md) during planning and before finishing. This includes code, content, forms, assets, pricing, dependencies, integrations, authentication, configuration and changes to who can see an app.

Identify **each** affected app and its signed-out surfaces, including deep links, the directory, sign-in, static files and embedded games. Reassess all 20 checks separately per affected app. Follow the skill even when a private feature can affect a shared bundle, a redirect, an API or a public card. When there is no public effect, record the boundary you verified. Keep unrelated apps unchanged.

Update [the review record](docs/public-app-review.md) when its evidence, coverage, decisions or outstanding work changes. Run `npm run verify` and report the relevant findings, fixes and remaining uncertainties. Automated tests check coverage and specific behaviors. Human review is still required. Never put personal data, secrets or sensitive reproduction details in review documents.
