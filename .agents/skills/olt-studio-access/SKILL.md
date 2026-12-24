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
