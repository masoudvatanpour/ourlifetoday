---
name: olt-home-dashboard
description: Maintain Home Dashboard, local preferences, city forecasts, daily cards and shared display.
---

# Home Dashboard

Read AGENTS.md and the app shell, public review and applicable source app guides. Start in src/pages/HomeDashboard.jsx and src/pages/home/. Keep /home distinct from the child dashboard. Keep the directory entry signed-in only and the account-keyed route lazy. No new credentials, broad queries with service privileges or private content in search, notifications, Ask or public assets.

Use the existing account session and row policies. Check Studio membership before shopping and gym imports, the workout preference before training reads, and decrypted catalog grants before reading local planners. Reuse the apps' Pacific date, score, approved log and deadline semantics. Treat the Home allowlist as a privacy boundary for visible cards. Display mode must remount directly into Home with no personal fetches. It is still a signed-in browser with an exit button.

Store only per-user layout, city preset and weekly pickup weekdays in local preferences. Do not ask for precise location. The forecast endpoint accepts known cities only, calls fixed NWS paths with a timeout, and caches only public weather. Use synthetic fixtures for network tests. Use bounded polling for refresh and never automatically replay a mutation. Preserve keyboard and touch alternatives to dragging.

Run node --test tests/home-dashboard.test.js tests/route-loading.test.js and npm run verify. Check signed-out return, empty and unavailable states, account switches, edits and narrow layouts. Check requests in /home#display and sign-out before release.

Preserve the exact display, home and family fragments through sign-in. Verify the display return without personal requests. The forecast cache and outage cooldown are scoped to one warm instance. Check platform traffic separately.
