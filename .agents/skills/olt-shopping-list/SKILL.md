---
name: olt-shopping-list
description: "Maintain Studio Shopping list, photo/text/dictation drafts, AI extraction, saved groceries, completion and read-only shopping MCP."
---

# Shopping list

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/Shopping.jsx`, `supabase/functions/studio-list/index.ts`, `supabase/migrations/20261218174000_studio_list.sql`, `supabase/migrations/20261218030923_olt_direct_ai_owner_quota.sql` and `docs/agent-bridge.md`. `/studio/list` requires Google sign-in and Studio access.

- Prepare images in-browser and send only the explicitly selected, resized image and text when the user chooses AI draft. Plain-line entry must work without the provider. Keep generated output editable and do not persist draft items until explicit Save; provide truthful failure/unknown cost states. Never store source photos, voice, prompts or model outputs in usage logs. Use the current server-side quota and membership checks; the browser may see only its own `studio_list` and usage counters.

- Keep provider secrets out of client bundles; enforce validation, size limits, bounded output and safe rendering server-side. The hosted MCP shopping scope is read-only and separate from the add-only entry bridge. Don't expose groceries to generic Ask context or public cards.

- Run `node --test tests/mcp.test.js tests/agent.test.js tests/public-review.test.js` and full verification. Exercise no-photo/plain lines, cancel/denied permission, corrupt file, provider failure/quota refusal, edit draft, save once, check/uncheck and cross-account/nonmember access. Mock provider calls; do not spend credits or upload actual private material to test.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

For OAuth MCP v2 see docs/assistant-operations.md. Preserve separate read and add selections, owner isolation and read-only manual tokens. Exercise tests/delegated.test.js after changing these contracts.
