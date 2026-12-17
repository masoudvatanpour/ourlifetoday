# Little Wins Club: release review
The goal tracker and Arcade are separate entry points: the tracker requires family Google sign-in, while `/games/` is a standalone static app. Memory Match has all eight original pairs, untimed play by default, an optional five-minute challenge, and unlimited replays. It reads no family data, writes no rewards, and makes no backend requests. Old goal history and rewards remain in the tracker; this release does not run a migration.

## Verified
- Clean install and production build; local-date tests for Pacific evening and daylight-saving transitions.
- Mobile Chromium with a synthetic backend: invalid child link, incorrect and correct child PIN, rejected goal check-in and successful retry, daily star and weekly trophy, history, stats, report and rewards.
- Mobile Chromium with a synthetic backend: rejected parent edit and retry, child profile add/edit/delete, goal add/edit/pause/resume/delete, report and parent PIN change with confirmation. Protected parent URLs still require the PIN.
- Standalone Arcade at 320 px: full match, incorrect pairs, quick repeated taps, win, restart, optional timer and expiry. No external requests. Physical iPhone Safari and real Google-account sign-in were not tested in the review.

## What to tackle later
- The family Google account is the server-side access boundary. Child and parent PINs are household navigation controls, not separate database identities. True role isolation would need separate credentials and server-side authorization. Keep the actual Google account with the adult.
- Reports infer past completion using currently active goals. Exact historical completion across pauses/edits needs time-versioned goal schedules. Viewing or changing a goal does not automatically backfill those timelines.
- Cross-device views load a snapshot at sign-in or reload; this release does not implement realtime sync or offline edits.
