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

## Public app review

Use the [20-point review skill](.agents/skills/public-app-review/SKILL.md) for feature work.
The [current review](docs/public-app-review.md) covers the landing pages, account entry,
Arcade and Storybooks. Keep its evidence current when behavior changes. The test suite
checks coverage of the catalog and the 20 questions. Legal and accessibility decisions
still require review of the actual experience.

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
Anyone signed into that account can manage the family and use Reminders.
A profile is a view of the account. Sign out before handing a device to someone outside the household.

Rental Brain runs at `/rentals` on this same origin. Each Google account initializes its own
`rental_owners` row on first open. RLS and composite keys restrict all records to that account. Keep addresses and tenant data out of source, bundled fixtures and migration files.

For a new installation run the base schema, then the rental workspace and shared goals
migrations. On existing installations apply only pending migrations. Deploy the matching client before applying the retire profile codes
migration, which removes the two obsolete PIN columns. Clients built around the old PIN columns are incompatible.

## Reminders and MCP

The signed-in Reminders page stores individual items in `personal_reminders`.
The old full-list sync is independent and unnecessary. Install the agent bridge,
workspace access, personal reminders, Studio entries and [multi-entry connections](supabase/migrations/20261222034511_multi_entry_connections.sql) migrations in order.

For an optional add-only MCP client, follow the vault setup in
[the agent guide](docs/agent-bridge.md) with a fresh token. Open My Studio → Connection center → Add-only AI clients,
choose Add a connection (or Add another connection),
enter a label and its fingerprint, and grant only the
desired scopes. Start the MCP server with `node scripts/agent/index.js entries`
using the vault-injected environment. The server accepts personal reminders,
daily goals by exact profile name, and rental reminders or expenses by
unique address prefix. It cannot read lists, edit or delete items. Identical
requests within five minutes are deduplicated per connection. Each connection lasts
30 days, is independently limited to 60 additions per UTC day, and can be
revoked in Connection center without affecting other clients or saved items.
Keep this separate from Q&A workers.

## Little Wins Arcade
Run `npm ci && npm run dev` and open `/games/` for 35 arcade, logic, word, and family games, including Dino Egg Adventure and Three Heroes Star Adventure. The tabletop shelf includes Four in a Row, Chess, Checkers, Reversi, and Minesweeper. The sports and skill shelves include Court Basketball, Ten-Pin Bowling, Free Kick Football, Parking Practice, Sailing Regatta, and Lake Fishing. The arcade needs no account, PIN, backend, or goals. Memory Match has both untimed and optional five-minute modes. Serve the built `dist/games/` folder at `/games/` to include Chess and the 3D renderers. Chess and Checkers both support two players on one device. Optional two-device matches use the existing public Supabase build variables and Realtime Broadcast. No database migration is needed. Keep the host and guest tabs open. The first guest takes the second seat. The link contains the match key, so share it only with that player.

## Little Wins Storybooks

Open Family Storybooks in My Studio after signing in. The illustrated reader uses account-owned records; the classic collection is encrypted with the Studio account key. Public story URLs are retired.
On each page, including the title page, a reader can record audio or choose an
audio file under **Record a family voice**. Listen plays consecutive recorded
pages. Audio stays in IndexedDB in the current browser for the current origin.
Everyone using that browser profile can play it. Clearing site data erases it.
Recording requires a secure context and microphone permission.

Run `npm run build` to build both entry points; the static arcade is copied into `dist/games/`. See [release review](docs/release-review.md) for verified flows and current limits.

## App directory

The public directory offers games. The My apps links request
Google sign-in and restore an allowlisted path. Keep the same browser and
origin to reuse a session. Studio membership belongs to an account and is
shared by anyone using its login. The external sites manage their own access.

To turn on Workouts, open App settings & status below the app directory and choose Enable Workouts. Then open Today's Workout in My apps. Personal entries live
in Supabase. The scheduled gym feed also lives in Supabase
(`public.workout_feed`, one jsonb document mirroring the old `data.json`
shape): the twice-daily pull publishes it through the `workout_sync` RPC
with the paired Muse worker token (app `workout`), so routine updates
need no Git push and no manual approval. Reads stay Studio-gated by RLS.
`public/workout/data.json` remains only as a bundled fallback until the
`20261219233000_workout_feed.sql` migration has run and the first sync
lands; never add personal entries to it. Builds omit the static feed and
serve the fallback through a Studio-authorized function on Vercel.

Only an authorized Studio account can read the package key through RLS.
Source files and the 32-byte key must stay outside this public checkout.
Rebuild with `node scripts/package-studio.js /path/to/private-source`.
The private catalog lists app metadata and relative source folders.
Never store sensitive data in a demo. Treat older Git revisions as public.

## Ask Codex or Muse

All apps and Today’s Workout share a context preview, an inbox and optional
navigation suggestions. The paired workout token also publishes the gym
feed to Supabase (see above); Git is only for app code and illustrations.
See the
[agent setup guide](docs/agent-bridge.md) for the separate Supabase migration,
vault-backed worker, MCP tools, usage limits and adding another app.

### Shopping list pilot

Open My Studio → Shopping list with the authorized Google account.
Typing and keyboard dictation produce text. Select Photo to choose or
capture an image. Draft with AI sends the text and a resized JPEG to the
`studio-list` Supabase function. It checks Studio membership and the daily
AI budget, then returns an editable draft. Only Save writes list items.
Use my lines bypasses the AI service. Usage shows estimated daily list
costs using $0.40 per million input and $1.60 per million output tokens.
These estimates exclude other apps and are separate from provider billing.

For deployment, apply the Studio list migration and deploy the function
with JWT verification and the same API secret as `olt-ask`. Only token
counts are logged in the usage table. No AI agent pairing is required.

### Piano Coach pilot

Open My Studio → Piano Coach. Hear it plays the current exercise at the
selected tempo. Practice with the on-screen piano, a computer keyboard,
Web MIDI where available, or microphone input over HTTPS. The microphone
starts only on request. Leave space between notes and release the sustain
pedal. Pitch estimation expects one note at a time. The tempo estimate
uses the median time between correct notes on a clean run.

The browser keeps the sound and exercise state in memory. The pilot makes
no audio uploads, AI calls or practice-history writes. Switching exercises,
hiding the page, finishing a run or leaving stops active listening.
The app checks Studio membership before mounting practice. As with the
other client code in this repository, the algorithm and exercises are public.

## iPhone Home Screen widgets

Open My Studio → Connection center → iPhone / Scriptable widgets to pair and manage the read-only Scriptable client. Choose the desired scopes (Counters, Workout, Reminders, Library and/or Yearly Goals). Open My Studio → iPhone widgets to copy the script and configure the dashboard or app parameters. The widget token is separate from Google or MCP credentials and expires after 90 days. Revoke the selected connection from My Studio → Connection center. The script requests a refresh after 30 minutes; iOS determines actual scheduling. Widget displays can be visible to others. The server reports Pacific dates and honors the workout setting. With no live feed, the protected bundled workout fallback is used only for the matching date; missing plans show empty. Deploy the iphone_widget_connections migration and olt-widgets edge function with its own scoped token verification before publishing the Vercel app.

## Yearly Goals

Open Public → Yearly Goals to track year-long OKRs. Anyone can open the listing; creating goals needs Google sign-in, and each account sees only its own goals. Each goal stores a target for a By year end, daily, weekly, monthly, quarterly or yearly cadence; counting totals are derived. Daily totals use the actual day count for that year. By year end goals also use +1, and I did it can mark them complete before the count reaches the target. One tap logs +1 for today in Pacific time. Scorecard groups goals under plain category titles with one illustrated tile per goal and progress bars; the small × hides a goal from the scorecard, share text and print only, and the hidden tray restores it without touching the goal or logs. Apply `supabase/migrations/20261231204500_yearly_goals.sql`, `supabase/migrations/20261231233000_yearly_goals_daily_and_milestone.sql` and `supabase/migrations/20261231235900_yearly_goals_scorecard_hidden.sql` before release; until the last migration is hosted, hide/restore persists on that device. The optional widget scope is read-only and does not include a Home Screen +1.

## Counters

Open My apps → Counters to create daily counters with a label and optional person nickname. Each day is independent (Pacific calendar date). Plus/minus taps use an account-scoped atomic update; totals cannot go below zero. Copy yesterday’s missing labels at zero or navigate to prior dates. Remove a row to delete that day’s count. The daily_counters migration must be applied before release. No counter data is included in Ask, widgets or public assets.

### Finglish (private Studio)

Open My apps → Finglish (visible only for Studio members, immediately after enabled Workouts). Record up to 45 seconds, or type Persian/mixed text, then convert and copy the editable result. The end-user JWT, Studio membership and existing AI quota gate the `olt-finglish` function. Deploy with JWT verification enabled and the existing server-side OpenAI key. The optional `OPENAI_FINGLISH_TRANSCRIBE_MODEL` environment setting can select a supported transcription model; the default is `gpt-transcribe`. No new migration is needed. Only explicitly saved spelling pairs are stored locally per account (not synced); messages and recordings are not stored by the app. Conversion sends content to OpenAI; verify actual Persian speech recognition, browser audio permissions and copy on iOS with consented samples before relying on results.
