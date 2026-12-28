---
name: olt-family-plus
description: Maintain the public pricing preview, discovery pages and isolated Stripe sandbox.
---

Read AGENTS.md, the public review and app shell guides. Compare scripts/public-pages.js, vercel.json, route allowlists and scripts/check-build.js. Only generic public pages belong in the sitemap. Keep pricing category-based. Never imply that a plan grants Studio roles.

Use an isolated preview database and synthetic Google test accounts. See docs/family-plus.md. Server checks use the authenticated user and the restricted customer mapping. Entitlements are distinct from record ownership. Do not enable sandbox access on production. Run tests/plus.test.js and npm run verify. Test renewal, cancel, invalid signatures, portal ownership, account switching and stale webhooks before release.

Stripe snapshots arrive at the sandbox-only family-plus-webhook function. Preserve the signature check, project and price restrictions, and revision-checked reconciliation shared with the Vercel API. Keep API and signing secrets in their respective server environments.
