---
name: olt-family-storybooks
description: "Maintain account-owned family storybooks, private illustrations, story reader, classic encrypted storybooks, narration and retired public story URLs."
---

# Family Storybooks

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Use `src/pages/FamilyBooks.jsx`, `src/pages/FamilyBooks.css`, `supabase/migrations/20261219193853_private_family_storybooks.sql`, `public/stories/index.html`, `public/studio-assets/narration.js` and `tests/family-books.test.js`. `/family-books` redirects to `/studio/family-books`; classic stories are an encrypted Studio package, not a public or shared gallery.

- Custom books use `family_storybooks` and `family_storybook_art` with per-owner RLS and existing delete cascade; browser reads/deletes approved rows, not a general ingestion writer. Fetch shelf metadata separately from individual pages; abort stale requests, clear previous artwork and validate image MIME/data URLs. Keep title page index zero, keyboard navigation/focus restoration, alt text and explicit irreversible deletion prompt.

- Never put identifiable faces, children's names, family narratives, recordings, personal photos or unencrypted illustrations in the public Git history, games, static assets, logs, tests, or public preview. Use a private account-authorized ingestion path with synthetic fixtures. Do not delete historical releases, storage or content without the owner's explicit approval; removing links alone does not purge old deployments or Git history.

- Classic narration is browser-local on the current origin/profile; recording starts only on request with permission and can be erased. Do not claim it syncs or upload audio without a separately reviewed consent flow. For packaged classics read `olt-studio-access`.

- Run `node --test tests/family-books.test.js tests/arcade.test.js tests/public-review.test.js`; check signed-out retired URLs, account isolation, missing/invalid illustration, rapid page turns, keyboard/mobile reading and deletion cascade with test books.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
