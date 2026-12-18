# Our Life Today

A public app directory and family goal tracker for kids and parents. The browser app uses React/Vite and
the existing Supabase project for Google sign-in and family data.

## Build

Use Node 24 and the checked-in npm lockfile. No private package registry is needed.

```sh
npm ci
npm run build
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in an untracked `.env.local`
for development and in Vercel for the desired deployment. Use the browser-safe
publishable/anonymous key only; never set a service-role key as a Vite variable.
Use a test backend when exercising writes.

## CI and deployment

Run `npm ci` and `npm run verify` on Node 24 to reproduce the pipeline.
GitHub Actions runs **Test and build** for pull requests to `main`, pushes to
`main` and manual runs. Open a ready pull request from a branch
in this repository as an owner, member or collaborator to release automatically.
After tests and a successful Vercel preview, a separate job uses the temporary
GitHub token to squash the tested commit into `main`. Forks and other external
contributions require manual merging. If `main` advances, update the PR branch
to retest. Direct pushes to `main` bypass the PR merge step.

The existing Vercel Git integration handles previews and production. Keep
the linked project on Node 24 with `main` as its production branch. Vercel
runs `npm run verify` independently before publishing, so a failing test,
Vite build or missing rewrite target or bundled app asset stops that deployment.
A manual GitHub Actions run only verifies the code.

For manual preview review, open a draft PR and only mark it ready after review. Check `/login`, `/apps/`, `/games/`
and `/stories/`. The build can pass in offline mode, so verify Supabase settings
and sign-in separately as described below. Merging to the configured production
branch triggers Vercel. If a release fails after publication, roll back to the
last working deployment in Vercel and revert the change through a pull request.

## Restore an existing deployment

1. In Vercel, confirm the project linked to this repository and the existing
   custom domain. Check the pending preview before promoting it. Do not replace
   or move a live domain solely because the repository name matches.
2. Confirm that the environment variables point to the existing Supabase
   project. Check Google's provider settings, Supabase Site URL and redirect
   allowlist for the exact app origin. If using a separate preview, authorize
   that exact preview intentionally rather than broadening the allowlist.
3. Build with `npm ci` and `npm run build`; Vercel serves `dist` with a rewrite
   for client-side routes. Verify direct navigation to `/login` and the original
   domain's Google return path.
4. Verify account sign-in with an authorized account. Use a test family/backend
   to verify writes. Confirm that sign-in opens All apps and Family Goals opens the family picker.

## Shared account and rentals

Google SSO identifies the account. Family Goals at `/goals` uses a shared profile picker.
Anyone signed into that account can manage the family, see school items and use Reminders.
A profile is a view of the account. Sign out before handing a device to someone outside the household.

Rental Brain runs at `/rentals` on this same origin. Only a Google account provisioned in
`rental_owners` can read or change its own properties and entries. Browser users cannot enrol
themselves. Keep addresses and tenant data out of source, bundled fixtures and migration files.

For a new installation run the base schema, then the rental workspace and shared goals
migrations. On existing installations apply only pending migrations. Deploy the matching client before applying the retire profile codes
migration, which removes the two obsolete PIN columns. Clients built around the old PIN columns are incompatible.

## School Week board

Parents get a 🎒 School tab (`/parent/school`): a Monday–Sunday board for
forms due, outfit themes, lunch plans, pickups, and classes, with a
"Coming up" strip that flags overdue items. One-off items can be checked
off; weekly items (pickups, classes) repeat on their weekday.

The signed-in account saves the board in Supabase. Device-only items from
older versions lack an account identifier and are never automatically uploaded.

## Reminders

Parents get a 🔔 Reminders tab (`/parent/reminders`, also in All apps →
Family apps): the items Muse tracks, grouped "Waiting on you", "Upcoming",
and recently completed. This repository is public, so reminder data is
**never committed here** — it lives in Supabase behind row-level security,
readable only by the signed-in family account.

One-time setup:

1. In the Supabase dashboard → SQL Editor, run
   `supabase/migrations/202612180001_reminders.sql` (after the agent-bridge
   migration). Until then the page shows "No reminders synced yet".
2. Pair Muse for this app, same flow as the workout bridge
   (`docs/agent-bridge.md`): generate a worker token on a trusted host,
   paste only its 64-character fingerprint into Ask → Muse → Connect on
   the Reminders page, and store the token in Muse's secure vault (never
   in chat, the repo, or the browser). Pairing expires after 30 days;
   disconnecting revokes it.
3. Muse then syncs the full tracked-item list via
   `POST /rest/v1/rpc/reminders_sync` with the publishable key and the
   `x-agent-token` header (`{"args": {"items": [...]}}`, full replace,
   max 100 items), and re-syncs whenever tracked items change.

## Little Wins Arcade
Run `npm ci && npm run dev` and open `/games/` for 34 arcade, logic, word, and family games, including Dino Egg Adventure and Three Heroes Star Adventure. The tabletop shelf includes Four in a Row, Checkers, Reversi, and Minesweeper. The sports and skill shelves include Court Basketball, Ten-Pin Bowling, Free Kick Football, Parking Practice, Sailing Regatta, and Lake Fishing. The arcade needs no account, PIN, backend, or goals. Memory Match has both untimed and optional five-minute modes. The whole `public/games/` directory can be served as a standalone static site.

## Little Wins Storybooks

Open `/stories/` for six illustrated stories featuring Ava, Amy, Elijah and Mom.
On each page, including the title page, a reader can record audio or choose an
audio file under **Record a family voice**. Listen plays consecutive recorded
pages. Audio stays in IndexedDB in the current browser for the current origin.
Everyone using that browser profile can play it. Clearing site data erases it.
Recording requires a secure context and microphone permission.

Run `npm run build` to build both entry points; the static arcade is copied into `dist/games/`. See [release review](docs/release-review.md) for verified flows and current limits.

## Today's Workout

Open `/workout/` for a visual view of today's and tomorrow's CrossFit
Kenmore workouts, plus a History tab of past days: a short summary up top,
then a card per movement with an illustration, total reps/load, and a
plain-English description. Static like the arcade — no account. Content
lives in `public/workout/data.json` (`days` for today/tomorrow, `history`
append-only newest-first, deduped by date) and is refreshed by the daily
workout routine (7 AM and 4 PM pulls), which commits and deploys data
updates without per-update approval (Masoud's standing authorization,
Dec 17, 2026). Movement illustrations are embedded in
`public/workout/index.html` keyed by slug; unknown slugs fall back to the
hero image.

## App directory

On ourlifetoday.vercel.app and kids.ourlifetoday.com, `/` opens the public
`/apps/` directory. Games, stories, workouts and business demos open directly.
Family Goals, Reminders and Rental Brain route signed-out visitors to
`/login`. Google sign-in returns to the requested app via an allowlisted
path. Signing in from the directory returns to All apps. Rental Brain
also requires a matching Google identity in `rental_owners`.
The separate Family OS and Meal Planner links appear after sign-in and
their own hosts control access. Pulse uses ChatGPT sign-in. The separate
www homepage is managed elsewhere.

## App demos

Open /apps/ for Storekeeper (Grocery-Store/dist), Auto Service Copilot
(auto-service-copilot/dist), Turnkey Clean (Vite build with --base=./) and
Pete’s Handyman Help (professional-business-copilot/public adapted to hash
routes and sessionStorage). These static demos are accessible without family
sign-in. Use fictional data only. The handyman demo has no server, real admin
authentication or message delivery. Keep its demo adapter when refreshing assets.

See the [app directory review](docs/app-directory-review.md) for the app inventory, Arcade categories and navigation checks.

## Ask Codex or Muse

All apps and Today’s Workout share a context preview, an inbox and optional
navigation suggestions. Git still publishes the workout. See the
[agent setup guide](docs/agent-bridge.md) for the separate Supabase migration,
vault-backed worker, MCP tools, usage limits and adding another app.
