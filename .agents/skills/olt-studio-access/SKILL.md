---
name: olt-studio-access
description: "Maintain My Studio access, encrypted app packages, private catalog, classic storybooks or adding a Studio destination."
---

# My Studio and private packages

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Inspect `src/lib/studio.js`, `src/pages/Studio.jsx`, `src/pages/AllApps.jsx`, `scripts/package-studio.js`, `public/packages/`, `src/App.jsx`, `src/lib/returnRoute.js` and `supabase/migrations/20261218171000_workspace_access.sql`. `studio_access` is granted by an administrator and RLS restricts package-key reads; a Google session alone must not grant membership.

- Keep the private catalog and packed sources separate from public catalog metadata. `studioFile` imports the key directly into Web Crypto AES-GCM, uses package ID as additional authenticated data, and fetches encrypted bytes with no-store. Rebuild only with the trusted source directory outside this checkout, as described by `README.md`; never commit the key, unencrypted sources, or sensitive metadata. Do not weaken encryption or persist the key/plaintext in local storage.

- The browser can access its own authorized plaintext; do not promise DRM or secrecy from the authorized account. Distinguish encrypted packages from React Studio tools with explicit server-side data permissions (piano, shopping, widgets, connections) and the account-owned custom storybook route. Connection center is a Studio catalog card and requires Studio membership on entry and on the pairing RPC. Review each new card's signed-out, nonmember and member behavior.

- Run `node --test tests/arcade.test.js tests/family-books.test.js tests/public-review.test.js` plus `npm run verify`. Check no key/no access, corrupt package, wrong ID, aborted loads, direct private links, and built static files. Don't repack or delete existing content solely to test access.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

## Builder access

Apply 20261226190000_studio_builders.sql once on the single-owner installation, after the connection gate. Use Connection center → Manage admins for an existing confirmed Google user. The owner is the sole Super admin. Each builder is an Admin. Never duplicate an existing package key or provision a builder by hand. Only numbered app packages reviewed for embedded data are eligible. The browser makes independent AES-GCM copies and a filtered catalog. Refresh replaces all selections and rotates the copy key without touching pairings. Revoke removes Studio membership, copies and paired credentials. It cannot recall downloads or remove a normal Google account.

Test owner, builder and outsider separately with tests/studio-connection-gate.test.js. Keep shared copies sandboxed without same-origin access. Check storage-dependent app behavior with synthetic data before sharing. Gym feed and schedule reads are shared, gym worker publication is owner-only. Never seed personal records from all Studio members. Development contributions should use reviewed fork PRs. The website role grants no repository, database console or deployment privileges.

Manage admins lists accounts and shared apps. Saving a selection replaces the package set while preserving connections. Admin removal revokes membership, connections and offers. Keep management separate from recipient activation.

### Weekly reports

Keep Usage Reports at /admin/usage in the owner-only Admin menu and behind OwnerOnly, separate from Connection Center. Apply the weekly_usage migration before rollout. The RPC independently checks auth.uid() against studio_access and returns aggregate counts only. Weeks are completed Monday–Sunday Pacific periods with an optional viewer exclusion. Do not treat current records as an immutable event history. Test anonymous, builder and owner access with tests/weekly-usage.test.js.

### Family OS

Keep /studio/family-os in Family Apps. Map legacy catalog entries with plannerCard for both the card and direct route. Only the owner or an explicitly entitled catalog may open it. Keep browser plans keyed by account. The retired origin cannot be read here. Import only user-selected JSON with confirmation. Run tests/family-planner.test.js and test guest, outsider, owner and account changes.

### Meal Planner

Use mealCard on both the directory and /studio/meal-planner. Only owners and catalog recipients may enter. Keep local plans scoped to the account. Never ship household data in starter recipes. Validate and confirm JSON restores, including legacy mp_* arrays. Run tests/meals.test.js and check storage errors and switching users.

Cookbook notes are limited to one row per owner and published chapter. Extend the database chapter constraint before adding a new chapter ID. Run the cookbook tests and check hosted readiness with scripts/check-rollout.sql. An unavailable notes query must not appear empty.
