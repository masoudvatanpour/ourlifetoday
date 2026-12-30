---
name: olt-rental-brain
description: "Modify Rental Brain properties, tenants, rent, maintenance, reminders, expenses, income, appliances, portfolio calculations or rental MCP entries."
---

# Rental Brain

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start with `src/pages/Rentals.jsx`, `src/pages/Rentals.css`, `src/lib/rentals.js`, `src/lib/dateUtils.js`, and `src/components/Editor.jsx`. Routes under `/rentals` include properties/detail, reminders, maintenance and finances; update the return-route allowlist for new destinations.

- Use `supabase/migrations/20261218162000_rental_workspace.sql` and `supabase/migrations/20261218171000_workspace_access.sql` together: the later migration permits each signed-in Google account to initialize its own empty `rental_owners` row. `rental_properties` and `rental_entries` remain owner-scoped with composite property references. Do not loosen RLS or use a UI gate as the boundary.

- Keep property data, tenant details, addresses and finances out of source, public bundles, examples, logs and review records. Validate property references server-side and avoid implicit conversions of missing amounts into income. Preserve entry kinds, completion state, date logic and the distinction between actual monthly cash flow and scheduled rent or reminders. Do not delete properties/entries without explicit user confirmation.

- For cross-app add-only entry changes read `docs/agent-bridge.md` and the `olt-agent-integrations` skill; verify exact unique property selection and account scope, never auto-select ambiguous address prefixes.

- Run `node --test tests/rental.test.js tests/mcp.test.js`; check clean-account enrollment, another account's IDs, property/detail navigation, confirmed writes, deletion confirmation, actual versus scheduled finance totals and failure recovery.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

For OAuth MCP v2 see docs/assistant-operations.md. Preserve separate read and add selections, owner isolation and read-only manual tokens. Exercise tests/delegated.test.js after changing these contracts.
