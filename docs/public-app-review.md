# Our Life Today public app review

### Dashboard, sign-in, Yearly Goals and Cookbook · 1 January 2027

Rechecked all 20 items for each surface against its existing review. The directory, Arcade, static links, hosting rewrites and workout and widget APIs are unchanged. Guest deep links still require sign-in. No new vendor, identifier, permission, asset or transaction.

- **Google sign-in** — Checks 3, 6, 7 and 20 retain only the known dashboard views in the existing tab return key. The login heading and provider notice remain. Checks 1–2, 4–5 and 8–19 retain the sign-in findings. Verify a real Google round trip with browser storage restrictions.
- **Home Dashboard** — Checks 3, 7, 14, 16 and 20 cover the exact shared-display return, account-specific card selection, older device exclusions and explicit exit to the signed-in account. Synthetic Chromium sign-in at 390 and 1200 CSS pixels opened display without personal reads. Checks 1–2, 4–6, 8–13, 15 and 17–19 retain the Home findings. Verify physical wake lock and assistive technology.
- **Forecast** — Checks 3, 7–9, 16 and 20 cover only preset cities, fixed upstream paths, no redirects, concurrent request sharing and a per-instance cooldown. No IP or account key is stored. The cache does not enforce a deployment-wide budget. Verify provider availability, host retention and real traffic. Checks 1–2, 4–6, 10–15 and 17–19 retain the forecast findings.
- **Yearly Goals** — Checks 3, 6–7, 10, 13–14, 16 and 20 cover stable year paging, explicit read failures, preserving history on one-time Undo and device exclusions in the dashboard. Tests cover late-page errors, missing columns and denied reads. Screen, Share and PDF still use the same visible snapshot. Checks 1–2, 4–5, 8–9, 11–12, 15 and 17–19 retain the yearly findings. Verify cross-device visibility after saving a legacy exclusion.
- **Meal Planner and Cookbook** — Checks 1–4 and 6–9 retain sign-in and existing owner-only note purposes. Queries are limited to the published chapters. Checks 10–14 and 16 distinguish failed reads from empty notes in text, with a status region. Checks 5, 15 and 17–19 retain the existing findings. Check 20 adds a database chapter constraint without deleting older notes. Local database tests cover guest denial, separate owners and invalid chapters. Verify hosted grants and device rendering.

### All Apps icon colors · 1 January 2027

Reviewed checks 1–20 for All Apps, including the guest, member and authorized Studio views. The change is confined to directory icons. Each linked app retains its previous findings for all 20 checks. No changes to routes, access, requests, storage, tracking, vendors, assets, permissions or claims. For 10–14 the same native links and text labels remain, decorative icons stay hidden from assistive technology and grouping is independent of color. The eight accents have calculated icon contrast above 6:1 in sRGB with a dark ink fallback. Verify physical displays and forced colors separately.

### Yearly Goals in Family Apps · 1 January 2027

Rechecked the 20 items in the All Apps and Yearly Goals columns separately. All Apps lists the public card once under Family Apps for guests and members. Kids Apps still includes Arcade and Dice. Yearly Goals retains the Sign in label for guests and the session check at `/2027-goals`. No goal data appears in the directory. Checks 1–9 and 15–20 retain the existing findings for both surfaces. For 10–14 the native link, title, decorative icon and styling are unchanged. Directory tests cover guest and member grouping. Physical device and screen reader checks remain open.

### Home Dashboard · 1 January 2027

New private /home entry for signed-in household accounts. Reviewed All Apps, Google sign-in, the authenticated dashboard and the public forecast endpoint separately below. The existing private shell rewrite handles /home. The child dashboard, search catalog, Ask context, games, Studio packages and source app routes are unchanged. No credentials, database migrations, billing or device location permissions are added.

| Check | All Apps | Google sign-in | Home Dashboard | Forecast endpoint |
|---|---|---|---|---|
| Privacy policy | Observed · No guest card or counts | Observed · Existing sign-in notice | Verify · City and local storage explained at selection, confirm notice coverage | Verify · Provider and host logging retention |
| Terms | Observed · Existing directory | Observed · Same Google flow | Observed · Existing account terms | Verify · Monitor NWS service requirements |
| Cookie policy | Observed · No additional storage | Observed · Existing return key | Observed · Account-specific layout, city, weekly pickups on device and tab poll budgets. Clear via reset, city removal, off or site data | Observed · Public weather cache only |
| Cookie consent | N/A · No optional tracking added | Observed · Existing user action | Observed · City selection before requests, no GPS | N/A · No tracking cookies set by function |
| Refunds | N/A · No purchase | N/A · No purchase | N/A · No purchase | N/A · No purchase |
| Form consent | N/A · Launcher | Observed · Existing notice | Observed · Labeled controls, optional preset, no marketing | N/A · City enum only |
| Necessary data | Observed · Signed-in title and link | Observed · Exact return path | Observed · Source account policies, visibility gates, no persisted card rows | Observed · Public city centers, reduced weather fields |
| Analytics | Observed · No new SDK | Observed · Unchanged | Observed · No added analytics | Verify · Host logs |
| External embeds | N/A · None added | Observed · Existing OAuth | Observed · Local assets and same-origin weather | Observed · Server calls fixed NWS origin without user credentials |
| Accessibility | Observed · Existing card pattern | Observed · Existing login template | Verify · Browser reflow and automated checks, physical devices and screen reader still open | N/A · JSON |
| Alternatives | Observed · Text title | Observed · Named destination | Observed · Readable chart values and icon labels | N/A · JSON |
| Contrast | Observed · Existing directory tokens | Observed · Existing palette | Verify · Automated light and dark checks, clock gradient requires device review | N/A · JSON |
| Keyboard | Observed · Link | Observed · Existing sign-in button | Observed · Arrow buttons alongside drag, native controls | N/A · JSON |
| Labels | Observed · Home Dashboard | Observed · Destination heading | Observed · Accessible actions, shared display exit warning | Observed · Generic error responses |
| Reviews | N/A · No reviews | N/A · No reviews | N/A · No reviews | N/A · No reviews |
| Claims | Observed · Descriptive link only | Observed · No added claims | Observed · Approximate daylight, weekly collection presets, dated workouts | Observed · Forecast, no current observation claim |
| Business details | Verify · Existing owner review | Verify · Existing owner review | Verify · Existing owner review | Verify · Existing owner review |
| Rights | Observed · Existing icon set | Observed · No new art | Observed · Original SVG landscape, existing fonts and Lucide, NOAA solar approximation | Observed · NWS source identified in UI |
| Local laws | Verify · Existing operator review | Verify · Existing operator review | Verify · Family and child privacy obligations with operator | Verify · Regional provider and log review |
| Other risks | Observed · No guest access to rows | Observed · Unknown return destinations rejected | Verify · Display hides personal cards but anyone can exit. Use only on trusted devices | Verify · Fixed inputs and bounded requests, monitor service quotas |

Source boundaries reviewed for checks 1–20 per app. Reminders updates one active slug, Shopping updates one unchecked Studio row, and Counters uses the existing atomic RPC for today's row. Library Tracker reads titles and deadlines. Family Goals reads profiles, current goals and approved progress. Yearly Goals excludes hidden and archived entries. Workouts requires the preference and limits gym data to Studio. Family OS and Meal Planner use authorized device data. Each retains its existing public surface, terms, storage and policies. New presentation and action review is in the dashboard column above. No read or write path was added to Daybook, Benefits, rentals or the child dashboard.

Evidence from synthetic Chromium sessions includes signed-out redirection, 320–1440 px layouts, light and dark scans, reorder, resize, hide, reload, mock mutations and an unconfirmed save, and display reload without personal card requests. Network tests use fixtures. Live sign-in, production records, NWS and wake lock on physical hardware require further verification. Reference material includes the [NWS API](https://www.weather.gov/documentation/services-web-api) and [NOAA solar equations](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF).

### Large widget fit · 1 January 2027

Affected surface: the optional Scriptable large widget. Rows now stay inside the widget width, and a target of 1 shows To do or Done instead of 0/1. No new data or scope. Reassessed checks 1–20: (1–9, 15–20) unchanged. (10–14) Verify · a physical large widget check remains open. No personal data was used.

### Large home-screen widget · 1 January 2027

Affected surfaces: the optional Scriptable widget and signed-in Yearly Goals deep links at `/2027-goals?goal=`. The large layout shows Counters, Reminders, Library, the workout, and yearly goals. Goal rows open that goal. No new scope, token, or stored field. Reassessed checks 1–20: (1–9, 15–20) same widget opt-in and bounded titles. (10–14) Verify · row links are ordinary URLs; a physical large widget remains open. No personal data was used.

### Yearly Goals one-time goals · 1 January 2027

Affected surfaces: signed-in Yearly Goals at `/2027-goals` and the optional read-only widget. By year end goals with a target of 1 show Done or Not done instead of 0/1. The card uses one Done/Undo control. No new data, permission or migration. Reassessed checks 1–20: (1–9, 15–20) unchanged collection and widget scope. (10–14) Verify · the Done control stays 44px and uses Opens Jan 1 before the year opens; device checks remain open. No personal data was used.

### Yearly Goals logging controls · 1 January 2027

Affected surface: signed-in Yearly Goals at `/2027-goals`. The visible “Logging opens January 1” line is gone. Before the year opens, +1 and Done stay disabled and use the accessible name Opens Jan 1. No new data, vendor or permission. Reassessed checks 1–20: (1–9, 15–20) unchanged. (10–14) Verify · disabled controls keep an accessible name; device checks remain open. No personal data was used.

### Yearly Goals illustrated images · 1 January 2027

Affected surface: signed-in Yearly Goals at `/2027-goals`. All Apps, sign-in, Privacy & help and the widget keep the previous findings. Goal cards, the scorecard and Add/Edit now use the existing illustrated category scenes. Stored emoji are mapped to those scenes and are not shown. New and edited goals store the scene key in the existing icon column. No new recipient, permission, vendor or migration. Reassessed checks 1–20: (1–9, 15–20) no new collection or sharing. (10–14) Verify · image choices are radio buttons with visible labels and 44px targets; device and screen-reader checks remain open. No personal data was used.

### Yearly Goals iPhone widget layout · 1 January 2027

Affected surfaces: signed-in Yearly Goals at `/2027-goals`, the optional read-only iPhone widget, and Studio widget setup. All Apps, Google sign-in, Privacy & help and unrelated apps keep their previous findings. Signed-out `/2027-goals` still goes to login. Reassessed checks 1–20: (1–9, 15–20) no new collection, vendors, tracking, purchases, audience or widget scopes; the widget still shows titles, progress and pace only after the existing opt-in. (10–14) Verify · widget rows keep a single-line name and a Met/Done or capped count; VoiceOver and a physical iPhone remain open. The goal card and scorecard no longer show a count above the target. No personal data was used.

### Yearly Goals names and areas · 1 January 2027

Affected surfaces: All Apps, Google sign-in, Privacy & help, signed-in Yearly Goals at `/2027-goals`, and the optional read-only widget label. The route, tables and widget scope stay `yearly_goals`. Built-in areas now read Family & Relationships, Health & Fitness, Work and Personal Growth. Legacy Family, Health and Personal labels group under those headings and are rewritten only when a goal is saved. Reassessed checks 1–20: (1) Observed · the notice uses the Yearly Goals name and the same stored fields. (2–9, 15–20) no new collection, vendors, tracking, purchases or audience change. (10–14) Verify · labels changed; device and screen-reader checks remain open. No personal data was used.

### Yearly Goals scorecard and PDF · 31 December 2026

Rechecked all 20 items below for Yearly Goals and separately for Privacy & help. The public notice describes visible goals, area names and saved copies. Its other findings stand. The directory, deep link, sign-in requirement, account access and widget scopes are unchanged. The public build contains the generator and dependency notices only. No new data recipient, permission, cookie, tracker, network service, payment or public goal data.

Chromium with synthetic goals verified eight short titles at 375 × 812, 390 × 844 and 402 × 874, large text reflow, custom tags, a local PDF download, multipage output, hidden and archived exclusions, and removal of the old download URL when switching years. The accessible HTML list remains available. PDF labels outside the built-in font use browser-rendered images. Physical iOS, VoiceOver, PDF assistive technology, live account switching and previous operator and jurisdiction checks remain open.

### Yearly Goals and All Apps layout · 31 December 2026

Reviewed checks 1–20 separately for the All Apps directory and signed-in Yearly Goals against the matrix below. The card sits beside Arcade for guests and members. The standalone Public filter and heading are gone. Google sign-in, the Arcade and Dice destinations, and the optional widget retain the previous access rules. The privacy notice distinguishes permanent deletion and archive. No new recipients, permissions, vendors, tracking, payments or assets.

Chromium with synthetic sessions and goals covered the guest directory and sign-in redirect, search, narrow and desktop widths, separate goal and scorecard views, editing, cancel, history, visibility, Share and print filtering, archive/restore, failed saves and confirmed deletion. PostgreSQL tests cover owner-only deletion and log cascade. No live personal records used. Physical iPhone, VoiceOver, live Google account switching and hosted database policies remain unverified. The operator’s existing contact and jurisdiction checks remain open.

### Yearly Goals public listing and compact scorecard · 31 December 2026

Affected surfaces: All Apps Public section, Google sign-in return to `/2027-goals`, signed-in Yearly Goals scorecard, Privacy & help. Arcade, Dice Roller and unrelated apps keep previous findings. The card is now listed publicly so anyone shared the site can create their own goals; signed-out visitors see a Sign in lock, the deep link goes to login and returns to `/2027-goals`, and goals remain owner-only under RLS with no Studio gate for this app. Scorecard category headers are plain titles with the illustrated tile once per goal, no stat chips or nested cards. Reassessed checks 1–20 in the new Yearly Goals column below; hosted migration, second-account and device checks remain open. No personal data was used.

### Yearly Goals shareable scorecard · 31 December 2026

Affected surfaces: signed-in Yearly Goals at `/2027-goals` and Privacy & help. All Apps, sign-in, widget and unrelated apps keep previous findings. Reassessed checks 1–20: (1) Observed · notice names scorecard-hidden state, device copy, and visible-only Share/Print. (2–5) Verify or N/A · no new terms, cookies, consent banner or purchase. (6) Observed · Share/Print and hide/restore are explicit user actions; hidden goals leave scorecard totals, share text and print. (7) Observed · owner RLS plus column grants for `scorecard_hidden`; device fallback stores goal IDs only. (8–9) Verify · no analytics, vendors or external artwork; category scenes are original inline SVG. (10–14) Verify · progress bars expose values, hide/restore/close/share/print have accessible names, status is text plus color; phone and screen-reader checks remain. (15–20) no reviews, claims, operator change, audience change or widget change. Hosted migration and device checks remain open; no personal data was used.

### Yearly Goals restyle, daily cadence and By year end · 31 December 2026

Affected surfaces: signed-in Yearly Goals at `/2027-goals`, Privacy & help, and the optional read-only Yearly Goals widget. All Apps, sign-in and unrelated apps keep their previous findings. Reassessed checks 1–20: (1) Observed · the shared notice now names cadence, targets, dates, notes and a By year end completion mark. (2–5) Verify or N/A · no new terms, cookies, consent banner or purchase. (6) Observed · every goal uses one-tap +1 for today; milestone goals also have I did it and Undo. Date and note fields are gone from the UI. (7) Observed · owner RLS, nullable `completed_at`, and a completion RPC that rejects non-milestone goals and another account. (8–9) Verify · no new analytics or vendors. (10–14) Verify · explanatory copy is gone, + and I did it stay disabled before 1 January with an accessible Opens Jan 1 name, controls reuse shared 44px primitives, History/Edit scroll with a 72px offset, Escape closes the card menu, and closing History or cancelling Edit returns focus to that card’s more button. Pace remains text for counting goals and now uses a tolerance based on the count expected so far; milestone goals show count and Met. (15–20) no reviews, new claims, operator change, new artwork, audience change or widget write path. Device, screen-reader and hosted migration checks remain open. No personal data was used.

### Yearly Goals review fixes · 31 December 2026

Affected surface: signed-in Yearly Goals at `/2027-goals`. All Apps, sign-in, Privacy & help and the widget scope keep the earlier Yearly Goals findings. Reassessed checks 1–20: (1–9, 15–20) no new collection, storage, vendors, purchases or claims; log reads are now limited to the selected year. (10–14) the progress ring label is available to assistive technology, History and Edit open inside the card, and each history row has one Remove control that stays disabled while a request is in flight. A successful reload clears a failed +1 lock. Device and screen-reader checks remain open.

### Yearly Goals · 31 December 2026

Affected surfaces: All Apps, Google sign-in, Privacy & help, signed-in Yearly Goals at `/2027-goals`, and the optional read-only iPhone widget scope. Arcade, Dice Roller and unrelated private apps keep their previous routes. Signed-out `/2027-goals` goes to login and does not show goal titles or counts. All Apps gains a locked My apps card. Privacy & help now names yearly titles, areas, targets, log dates, optional notes and the optional widget projection.

Reassessed checks 1–20 for Yearly Goals: (1) Observed · shared notice and a Yearly Goals paragraph describe stored titles, areas, targets, dates, notes and optional widget titles/progress/pace. (2) Verify · existing shared-account terms apply. (3) Observed · existing sign-in session only; no new browser store. (4) Verify · no new optional tracker in source; host settings remain a separate check. (5) N/A · free personal organizer; no purchase. (6) Observed · explicit create, log, archive and delete controls. (7) Observed · owner RLS, column grants, no client owner_id, notes excluded from the widget. (8) Verify · no analytics in feature source; provider log retention unverified. (9) Observed · existing Google/Supabase only; optional Scriptable client. (10) Verify · semantic headings, 44px +1 and form controls, text pace, reduced-motion CSS; screen reader and phone checks remain. (11) Observed · decorative icons hidden; titles, counts and pace are text. (12) Verify · pace uses text plus color chips from the shared palette. (13) Verify · native inputs, selects and buttons; keyboard pass on device remains. (14) Observed · Add goal, Log, History, Edit, Archive, Undo, Delete and Year scorecard name the action. (15) N/A · no reviews or ratings. (16) Observed · score and pace are derived from saved logs; no outcome guarantee. (17) Action · existing operator/contact verification remains open. (18) Observed · existing icon library and optional user-chosen emoji only. (19) Verify · adult personal tracking; jurisdiction review remains with the operator. (20) Verify · shared login sees the same goals; widget titles may be visible on a Home Screen. The widget remains GET-only; there is no Home Screen +1. Device, screen-reader and live RLS checks remain open. No personal data was used.

### Piano Coach practice library · 30 December 2026

Rechecked items 1–20 for Piano Coach. The new original notation and shorter pitch sampling windows run locally in the existing Studio practice view. No new external assets, rights dependencies, recording, audio transfers or retention. Microphone and MIDI remain user initiated and stop on hide or exit. No change to signed-out routes, access checks or directory. Synthetic inputs cover short notes and releases. Physical piano and phone testing remains open.

### Help dialogs and task controls · 30 December 2026

Reviewed 1–20 for Finglish, Shopping, Library Tracker, Dice Roller, Rentals, Piano Coach, Widgets, Benefits Hub, Workouts, Connections, External Accounts and reports. Help opens on request in labelled dialogs with a close button. Existing disclosures and links are retained. Reviewed the same checks for All Apps, Daybook, notifications, Ask, Counters, Reminders and Family Goals. Refresh uses existing reads and error recovery. Admin panels refresh in place to protect pending setup. Benefits tasks keep their status and actions together in reading order. No changes to access, storage, providers, payments or data sent. Other findings below stand. Physical phone checks remain open.

### Workout branding and Daybook access · 30 December 2026

Reviewed checks 1–20 for each app in the shared navigation inventory below. Only All Apps provides Daybook actions, with the existing access check. Opening other app menus no longer requests Studio ownership for Daybook (7, 20). Today’s Workout uses the existing local Manrope font and a decorative house matching the shared brand, with the app name in text (10–14, 18). No new data, services, forms, purchases, access grants or claims. Other findings stand. Physical iPhone verification remains open.

### Shared app menu · 29 December 2026

Reassessed items 1–20 for each surface in the navigation review below. The visible header contains the title, a directory return when applicable and a menu. Account email, sign-out, authorized Daybook access and page actions are inside. Notifications remain in the directory menu.

- 1–4, 7–9, 20 · Existing session and owner checks only. Dice remains public with optional account context. Standalone app menus defer session lookup until opened and discard account text on close. The script-free privacy page links to the directory account menu. No new stored fields or vendors.
- 10–14 · Menu buttons have accessible names and 44px targets. React menus close on Escape or outside focus. Standalone pages use native popovers. Verify signed-in actions, device safe areas and screen readers on hardware.
- 5–6, 15–19 · Existing findings stand for each app. No changes to forms, purchases, claims, media, audiences or terms.

### Shared app navigation · 29 December 2026

Rechecked items 1–20 separately for All Apps, sign-in, Family Goals, Rental Brain, Reminders, Counters, Library Tracker, Dice Roller, Today's Workout, Little Wins Arcade, Weekly family planner, Privacy & help, the retired story link, Studio and its package viewer, Family Storybooks, Family OS, Finglish, Shopping list, Piano Coach, Mira, Benefits Hub, Widgets, Usage Reports, Message Bus, External Accounts and Connection Center.

- 10–14 · Observed in source and representative Chromium layouts from 320 to 1440px. The directory brand aligns left. App names and Back to All Apps occupy opposite ends of the header. Secondary controls can wrap below. Existing keyboard links and focus styles remain. Verify physical iOS safe areas, signed-in account controls and screen reader behavior on device.
- 1–9 and 15–20 · Existing findings unchanged per surface. The link goes to the public directory without user data. Studio titles are rendered as text after access checks. No new storage, third parties, purchases, media or access grants. In-game exits and embedded dialog controls retain their existing destinations.

### Directory and sign-in · 29 December 2026

Reviewed checks 1–20 for each header. The house and Our Life Today name share one keyboard-accessible link to the existing public All apps route. Directory activation clears the category and search and closes the menu. Sign-in uses the existing return destination. Checks 10–14 cover the link name, decorative icon and 44px minimum height. Verify focus and reflow on a phone. Checks 1–9 and 15–20 remain unchanged for both surfaces. No new data, providers, artwork, access or purchase paths.

**26 December 2026 · Shared privacy navigation · Engineering review**

### Reminders · 26 December 2026

Mobile follow-up (checks 1–20). The signed-in row groups the 44px drag handle with the first title line. Long titles wrap, and actions remain underneath. Keyboard reordering and labels are unchanged (10–14). All other findings remain unchanged, including the signed-out route boundary. Physical iPhone verification remains open.

Reassessed checks 1–20 on the signed-in list. For 10–14, separate active and completed lists, labeled inputs and a named submit control replace the detached form. Only active peers can reorder by grip or keyboard. Parent groups move with their children. Verify physical iPhone touch and native date behavior. Checks 1–9 and 15–20 remain unchanged. No new public content, account permissions, data, storage, vendors or migration.

### Current link placement

This supersedes prior notes about per-game links, catalog and app footers, and the duplicate directory menu link. The All Apps footer links to the public notice for guests and signed-in accounts. Storage, terms and help remain in its section navigation. Sign-in links directly to the explanation of Google account sharing.

| Surface | Route to help and local guidance |
| --- | --- |
| Arcade and each of the 37 games in the inventory below | Exit to Arcade and use Back to apps. No floating link covers controls. Online invitations retain sharing guidance. |
| Dice Roller and retired Storybooks | Return to All Apps. The retirement page contains no book data. |
| Library Tracker, Finglish, iPhone widgets | App header returns to All Apps. Keep the card-number warning, OpenAI disclosure and cached widget explanation respectively. |
| Family Storybooks and Connection Center | Return via All Apps. Shared-device advice and connection management remain available. No changes to Studio packages or permissions. |

For each surface above, including All Apps, sign-in and the shared notice, the existing 20 checks were reassessed for this change. Checks 1, 6, 10–14 cover link placement, named return controls, keyboard navigation and action-specific explanations. Checks 2–5, 7–9 and 15–20 retain their recorded findings. No changes to collection, storage, providers, purchases, media, claims or audience. Verify physical-device and authenticated flows separately. Revisit direct notices before adding any new collection to a public route.

Use all 20 questions when features change. The shared privacy and help page explains the current data flows. Important explanations also appear beside sign-in and recording. No checkout, advertising pixel, client analytics or testimonial section appeared on the tested public app paths. The current evidence does not justify adding a blanket consent banner or refund policy. Confirm the hosting settings, audience, jurisdictions and legal obligations separately.

### Benefits Hub · 2026-12-26 · private layout review

Only the signed-in plan view changes. The existing session gate and guest catalog exclusion passed the focused source and directory tests. The owner policies passed the two-account and anonymous migration test. Recheck the deployed route, actual admin sessions and iOS before treating these as production evidence.

| Check | Status and evidence |
| --- | --- |
| 1 Privacy | Observed · All apps retains the same privacy and help destination. |
| 2 Terms | N/A · No changes to account agreements. |
| 3 Storage | Observed · Disclosure state stays in React or native controls. |
| 4 Consent | N/A · No new storage purposes. |
| 5 Refunds | N/A · No purchases. |
| 6 Forms | Observed · Existing save action remains explicit. |
| 7 Minimization | Observed · No additional fields or recipients. Owner policies tested locally. |
| 8 Tracking | Observed · No new tracking code. |
| 9 Embeds | Observed · References remain outbound links. |
| 10 Accessibility | Observed · Synthetic Chromium view fit 320, 390 and 1200 CSS pixels. Verify screen readers. |
| 11 Alternatives | Observed · Info and refresh controls have accessible names. |
| 12 Contrast | Verify · Check device colors. Both badges also use text. |
| 13 Keyboard | Observed · Enter toggled help and disclosures. Invalid employer field reopened its section. |
| 14 Labels | Observed · Household inputs grouped by benefit. |
| 15 Reviews | N/A · No testimonials. |
| 16 Claims | Observed · Assumptions remain available and calculations unchanged. |
| 17 Contact | Observed · Existing directory support link retained. |
| 18 Rights | Observed · Existing icon library used. |
| 19 Jurisdiction | Verify · Existing scope unchanged. No new audience. |
| 20 Other risks | Verify · Production account isolation and browser behavior require live checks. |

## Remaining decisions

1. **Site owner** — Verify a public operator identity and monitored privacy, support and removal channel. Confirm provider logging, retention, subprocessors, audience ages and jurisdictions before finalizing legal notices. Check historical logs for past form behavior.
2. **Content owner** — Confirm rights for names, likenesses, stories, illustrations, recordings, music and fonts. Verify origins, releases, attribution and permissions separately.
3. **Accessibility** — Test nonvisual game state, keyboard completion, motion, touch zoom and screen readers on real devices. Recheck for every new title.
4. **Separate homepage** — The root domain redirected to `www`, outside this checkout. Reconcile the links and review its independent deployment and older destinations.

## Twenty checks by surface

**Observed** means the stated behavior was seen. **Action** identifies a gap. **Verify** means evidence or a decision is missing. **N/A** includes the current reason. Reopen it if the feature changes. The directory and login are reviewed separately because they process different information.

| # | Check | All Apps | Google sign-in | Little Wins Arcade | Dice Roller | Retired Storybooks URL | Separate www homepage | Privacy & help | Family Storybooks (private) | Library Tracker (private) | Counters (private) | Benefits Hub |Reminders · add-only pairing | Family Goals · entry API | Rental Brain · entry API | Finglish (private) | Yearly Goals |
|---|---|---|---|---|---|---|---|---|---|---|---| --- |---|---|---|---|---|
| 1 | Privacy policy | Observed · Shared notice covers search, hosting and sign-in. | Observed · Explains shared access and recipients before Google. | Observed · All Apps links to family guidance. Exit a game to Arcade, then use Back to apps. | Observed · Page notice and shared privacy page say choices, holds and the running average stay in this session only. | Observed · Static retirement notice returns to the directory with shared help. No private content. | Action · No visible policy link found. Cover fonts and destination sites. | Observed · Describes current app flows. | Observed · Owner-only illustrated records and encrypted classic collection; Studio-only directory entry. | Observed · Source adds a just-in-time notice and private record disclosure to existing privacy page. | Observed · Account-only dates, nicknames, labels and counts; optional scoped widget export, notice and row removal documented. | Observed · Account-owned voluntary payroll, election, eligibility and task data; static and just-in-time notice; deletion of annual plans and tasks. | Observed · Shared notice and pairing text describe per-client labels, fingerprint, permissions, expiry and revocation; existing items remain. | Observed · Shared notice describes explicitly selected append-only goal access; no new read access. | Observed · Shared notice explains explicit append-only rental scope; no additional read access. | Observed · Just-in-time disclosure before conversion and shared privacy notice describe OpenAI processing, local preferences, clipboard and microphone revocation. | Observed · Notice describes saved fields, device fallback, archive retention, goal and log deletion, visible-only sharing and local PDF copies. |
| 2 | Terms and conditions | Verify · Site use guidance available. Confirm legal terms. | Verify · Rules on shared sign-in and age need review. | Verify · Family use, age expectations and reuse of games. | Verify · Family use and age expectations need the same operator review as other public tools. | N/A · No public reading, submission, account input or transaction. | Verify · Identify which terms cover linked sites. | Verify · Usage guidance only. Review terms with counsel. | Verify · Family account use and rights to any future personal artwork. | Verify · Manual personal account tracking only. No automated portal access; review provider terms before integration. | Verify · Free personal organizer for account holders; existing shared-account terms and child privacy review apply. | Verify · Free personal organizer, not a benefits administrator; existing account terms and plan documents apply. | Verify · Existing shared-account rules apply; client provider terms and age scope unresolved. | Verify · Existing family account and trusted client terms; child privacy review remains open. | Verify · Existing account and trusted client terms; review rental-data obligations. | Verify · Private Studio tool; existing account usage rules and provider terms apply. Do not broaden audience without review. | Verify · Existing shared-account terms apply; age rules need operator review. |
| 3 | Cookie policy | Observed · Shared notice explains browser sessions. | Observed · Tab return, persistent session and Google cookies explained. | Verify · No game storage found. Check hosting logs. | Observed · Average, holds and totals stay in page memory; no extra cookie or browser store. | N/A · No script or browser storage. | Verify · No cookies observed on the first visit. Check providers. | Observed · Documents storage, sign-out and clearing. | Observed · Existing login session only; private reader has no reading cache or recording store. | Observed · Uses existing account session; no additional browser storage in tracker source. | Observed · Existing auth session; no new browser persistence; optional widget token held in Scriptable Keychain. | Observed · Existing sign-in session only; no additional browser persistence. | Observed · Existing session only; pairing component adds no browser persistence or raw-token input. | Observed · No new browser storage or UI changes in Goals. | Observed · No new browser storage or Rental Brain UI changes. | Observed · Existing auth storage plus explicit account-keyed local spelling pairs; messages and audio are held in memory only. | Observed · Existing sign-in session only; scorecard-hidden device fallback stores goal IDs. |
| 4 | Cookie consent | Verify · No optional tracker seen. Classify any host tools. | Verify · Distinguish requested login storage from optional tracking. | Verify · No remote fonts observed. Check new features before release. | Verify · No optional tracker in source. Host settings remain a separate check. | N/A · No optional storage or trackers. | Verify · Assess external fonts and optional scripts before adding a banner. | N/A · No storage script or optional vendor. | Verify · No new optional trackers or storage in source; recheck host settings. | Verify · No new trackers or optional cookies in source. Existing host settings need review. | Verify · No new optional cookies or trackers; existing hosting settings remain to be checked. | Verify · No new optional cookies or trackers in source; hosting configuration remains open. | Verify · No new optional cookies or trackers in source; host configuration remains open. | Verify · No new trackers or optional storage; existing host settings unresolved. | Verify · No new trackers or optional storage; existing host settings unresolved. | Verify · No new analytics, advertising or optional cookies; check host and provider settings. | Verify · No new optional tracker in source; host settings remain a separate check. |
| 5 | Refund policy | N/A · Free directory. | N/A · No paid registration. | N/A · No purchases found. | N/A · Free public tool; no purchase or subscription. | N/A · No purchases. | N/A · No sale on the landing page. | N/A · No sale. | N/A · No checkout, payment or subscription. | N/A · Free tracker; no purchase or subscription. | N/A · Free, no purchases or subscription. | N/A · No purchases, refunds, subscriptions or payroll changes. | N/A · No sale, subscription or checkout in pairing. | N/A · No transactions added. | N/A · No checkout or money movement added. | N/A · No user checkout or subscription added; AI requests use existing account quota. | N/A · Free personal organizer; no purchase. |
| 6 | Form consent | Observed · Search filters locally. No marketing form. | Observed · Data sharing explained before login. No marketing flow. Playback does not require login. | Observed · Story Builder handles sentences locally. Avoid soliciting personal details. | N/A · No personal form, recording or permission request. Count and die type stay local. | N/A · No form, input, recording or permission request. | N/A · No input or form observed on landing. | N/A · No form. | Observed · No upload or recording control; deletion asks for confirmation. | Observed · Explicit Save item, nickname and title input; no login credentials or email bodies requested. | Observed · Explicit Add row and Copy actions, optional nickname, and a confirmation before deletion. | Observed · Explicit save, edit and deletion controls; no credentials or health details requested. | Observed · Explicit label, fingerprint and scope choices; cancel and named disconnect confirmation. | Observed · Explicit goals scope selected in Reminders; not automatically granted to another client. | Observed · Explicit rental reminders and expenses selection in Reminders; owner setup required. | Observed · Explicit microphone tap, separate conversion action, discard, denied-permission text fallback; browser permission required. | Observed · Explicit actions for logging, visibility, archive, sharing, download and deletion. Permanent deletion requires a second confirmation. |
| 7 | Only necessary data | Observed · No account needed for browsing or search. 22 Dec: Finglish comes only from the existing authorized Studio result; no new reader, card exposure or changed workout preference. 24 Dec: Connection center is listed only after the same authorized Studio catalog check; signed-out and nonmember directories omit the card. Pairing RPC rejects signed-in accounts without Studio membership. | Verify · Confirm Google scopes, account fields, access and retention. | Observed · The fallback omits typed sentences from submission. | Observed · No account, names or saved records. Leave or reset the average discards the session. | Observed · No personal names, illustrations, manuscripts, or audio controls in the static response. | Verify · Justify remote fonts and server logs. | Observed · Static text with local links. | Observed · Only authenticated owner can select books or art; delete cascades. Server role test denies a second account and anon. | Verify · Owner-scoped RLS with constrained fields and delete policy; verify separate accounts and anon at runtime. | Observed · Constrained input and date, no account ID accepted by client writes; local synthetic role test and deployed grants verified. | Observed · Only owner records via RLS and column grants; manual amounts, dates and labels; no personal data in source. | Observed · Column grants expose only ID, label, scopes and expiry; owner RLS, independent receipts and quotas tested using synthetic accounts. | Observed · Server derives owner and exact unique profile match; wrong-scope, invalid owner and cross-account checks tested. | Observed · Server derives owner and unique property match; wrong scope and spoofed owner rejected in synthetic regression. | Observed · Server validates JWT, Studio membership, shared quota, canonical WAV duration, text length and 40 short spelling pairs. No transcript or recording database writes. | Observed · Owner-scoped deletion returns the selected ID. The foreign key removes associated logs. Share and Save PDF omit hidden and archived goals, raw logs and notes. |
| 8 | Analytics tracking | Verify · No client analytics seen. Check Vercel settings. | Verify · Check provider logs and ensure callback URLs are redacted. | Verify · No analytics found in the game source or launch tests. | Verify · No analytics in feature source. Host logs unverified. | Verify · No client telemetry in the replacement; host logs still require review. | Verify · Font hosts contacted. No analytics identified on load. | Verify · No client tracking. Confirm host logs. | Verify · No new client analytics in source; host and database log settings need review. | Verify · No new analytics in source; confirm infrastructure logging and retention. | Verify · No analytics or telemetry in the feature source. Provider logs and retention remain unverified. | Verify · No analytics, telemetry or additional vendors in feature source; verify host and database log retention. | Verify · No new telemetry in source; check gateway header redaction and host/provider retention. | Verify · No new analytics in source; gateway logs and retention require review. | Verify · No new telemetry in source; check gateway redaction and retention. | Verify · No content logging or added analytics in source. Check provider security log retention and gateway settings. | Verify · No analytics in feature source; provider log retention unverified. |
| 9 | Third-party embeds | Observed · No external requests on clean directory load. | Observed · Google via Supabase starts on request. Provider flow untested. | Observed · Local frames and artwork. Optional Chess, Checkers and Splendor invitations use Supabase Realtime after a separate choice. | Observed · Local React page, shared fonts and icon library. No third-party embed. | N/A · No iframe, external assets or provider calls. | Action · Review Google Fonts and the four outbound domains. | N/A · No embeds. | Observed · Existing Supabase/Google and authenticated Studio package key; no new vendors. | Observed · Existing Supabase/Google; KCLS is an outbound link, not an embed or automated request. | Observed · Existing Google/Supabase; optional scoped Scriptable client, no embeds or AI. | Observed · Existing Google and Supabase only; IRS links are outbound; no AI, widgets, MCP or payroll access. | Observed · Existing Google and Supabase; optional trusted client, no embedded vendor or new model requests. | Observed · Existing optional client and Supabase only; no new embed or recipient. | Observed · Existing optional client and Supabase only; no new embed or recipient. | Observed · Existing Supabase/Google and OpenAI only on explicit conversion; no embedded third-party scripts. | Observed · Google, Supabase and optional Scriptable widget unchanged. PDF code loads locally with no external generator. |
| 10 | Accessibility | Verify · Search announces result count; 22 Dec equal two-column mobile tiles reflow for narrow screens/large text, and numeric count badges carry exact screen-reader wording. 24 Dec shared 44px controls, visible focus and reduced-motion press styles. Test actual devices and AT. | Verify · Test error, pending and return states with a screen reader. 24 Dec sign-in uses the shared header and 44px controls, including the Privacy & help link. | Verify · 22 Dec compact Arcade heading/count and native collapsed category links retain card names and launch controls. 24 Dec games share 44px chrome, visible focus, squishy press styles and reduced-motion overrides. Polish keeps hero focus rings, hover lift only on hover pointers, reduced-motion guards for decorative canvas motion, 44px Privacy chips, shared parking exit chrome, Four in a Row press feedback, Court Basketball and Chess action-row clearance, and a labeled reduced-motion 2D map. 25 Dec Splendor setup stays unscaled so buttons, selects and inputs keep a 44px rendered height on narrow phones, the host room sheet closes on Start match, reserved-count text wraps instead of clipping, and dock gem/action buttons use the shared press style with reduced-motion reset. Existing zoom remains; check touch, reflow, nonvisual state and timing. | Verify · Native buttons, live total, hold names, Space shortcut, tray tap, 44px setup pills, focus retained during a roll, Reset returns focus to Roll, and reduced-motion skip. 24 Dec shared reduced-motion reset also clears dice-choice press transforms. Device and screen-reader checks pending. | Verify · Simple semantic content, no motion or interaction other than links; 24 Dec `app-static` body class so shared stylesheet and reduced-motion rules apply. Check device reflow. | Action · Scanner flagged viewport restrictions. Test magnification. | Observed · Semantic sections and reflow checked. 24 Dec shared app tokens, focus ring, 44px All apps control, `app-static`, a shell header with home mark and All apps control, and 44px On this page links. | Verify · Semantic headings, page controls, zoom, reduced motion and large-text setting implemented; test actual devices and screen readers. | Verify · Labeled controls, text status, semantic list and responsive grid; run device and assistive tech review. | Verify · Semantic lists, labeled native controls, date input, status announcements, large tap targets; screen-reader and device checks pending. | Verify · Native labeled fields, semantic headings, text urgency, responsive layout, accessible button names; device and screen-reader testing pending. | Verify · Native details, fieldset, labeled inputs, status and error; device and screen-reader checks pending. | Verify · 24 Dec parent goal and profile icon buttons, pause/resume, chips and pickers use 44px targets. Pairing accessibility checks pending. | Verify · 24 Dec reminder complete control is a 44px target. Pairing accessibility checks pending. | Verify · Labeled controls, explicit recording state, status feedback and typing alternative implemented; real iPhone, zoom and screen reader verification pending. 22 Dec: launcher moved to My apps from the authorized Studio result only. | Verify · Flat scorecard, labeled progress, area text, keyboard focus and mobile reflow checked with synthetic data. VoiceOver and iPhone checks remain. |
| 11 | Alt text | Observed · Text names apps. Decorative icons are hidden. | Observed · The garden and Google icon are decorative beside text. | Verify · Card titles and descriptions remain text, illustrations decorative. New game stills have empty alt text. Provide equivalent state for canvas games. | Observed · Decorative die drawings are hidden; values and Held labels are text. | N/A · No image. | Observed · No missing image alt attributes detected. Check meaning. | N/A · No images. | Observed · Illustration images use stored scene descriptions; no empty decorative image placeholder. Review each final illustration. | Observed · Decorative icons marked hidden; titles, status and counts are text. | Observed · Decorative icons are hidden, controls have descriptive labels and counts are numeric text. | Observed · Decorative icons hidden; financial numbers and urgency provided as text. | Observed · Decorative plug hidden; connection details and action names are text. | N/A · No imagery added to Goals. | N/A · No imagery added. | Observed · Decorative icons hidden; visible action text and explicit field labels; no images. | Observed · Decorative category art and icons are hidden from assistive technology. Text labels convey progress and actions. |
| 12 | Color contrast | Verify · Recheck rendered contrast and focus. Fresh positive counts use a high-contrast red numeric badge plus exact screen-reader text; stale/error labels remain textual. 24 Dec shared green/white controls keep the existing palette. | Verify · No automated violation on entry. Check error and disabled states. 24 Dec shared focus ring and quiet header control. | Verify · Previous launch gradients measured minimum 5.83 to 1; new underlined category links and disclosure focus need rendered review. | Verify · Shared palette; held dice use a Held badge plus green ring. Measure rendered contrast on the felt tray. | Verify · System text and accessible focus styles; inspect on devices. | Verify · Two elements flagged in the live scan. | Observed · No automated flags. | Verify · Dark text on paper and high-contrast controls; inspect rendered final artwork and all states. | Verify · Textual deadline status, urgency color and standard styles; measure actual contrast. | Verify · Existing dark green/white controls, error text and focus styles; verify contrast and disabled states in rendered UI. | Verify · High-contrast text, status labels and focus from existing styles; verify rendered contrast and disabled states. | Verify · Existing panel and button styles; rendered contrast and disabled state checks pending. | Verify · No Goals styling change; pairing contrast pending. | Verify · No rental style changes; pairing contrast pending. | Verify · High-contrast colors and visible focus in source; measure rendered states on real devices. | Verify · Chromium accessibility scan found no contrast issue in the tracker, scorecard or edit dialog. Physical device checks remain. |
| 13 | Keyboard-friendly forms | Observed · Clear search restores focus to the input; status/settings disclosure remains native and workout disabling requires an explicit confirmation. Physical keyboard review pending. | Observed · Privacy link available before the Google button. | Verify · Native category disclosure/anchors preserve keyboard navigation and existing Escape focus restoration; actual device and complete keyboard play remain unverified. | Verify · Native buttons, Space-to-roll when focus is not on a control, and focus stays on the die or Roll during a toss. Device keyboard review pending. | Observed · Native keyboard-operable directory and privacy links. | Verify · Keyboard navigation and destination focus need manual testing. | Observed · Native links and section anchors. | Verify · Native buttons, arrow keys, and focus management implemented; test keyboard and focus recovery in browser. | Verify · Native controls and labeled inputs; test keyboard and focus across edit/delete. | Verify · Native form, date input and buttons; check keyboard focus and confirmation on device. | Verify · Keyboard-operable native inputs, select, buttons, disclosures; test focus on mobile and desktop. | Verify · Native buttons, form submission and cancel; keyboard focus and dialog checks pending. | Verify · No Goals form changes; pairing uses native controls. | Verify · No rental form changes; pairing uses native controls. | Observed · Native buttons, labels, textareas and details; copy fallback selects editable text. Manual keyboard and screen reader testing pending. | Observed · Native modal, labeled fields, Escape, focus return and Keep goal as the initial confirmation target. |
| 14 | Clear button labels | Observed · Search and locked destinations labeled; settings labels enable/disable reflect actual workout access, and retry stays visible for failed status. 1 Jan · Yearly Goals is in Family Apps. Guests see Sign in and the menu has no Public filter. | Observed · Provider named and directory return available. | Observed · Arcade game launch text and Memory Match mode labels retained, category shortcuts explicitly named. | Observed · Count, die types, Roll, All dice held, Release all, Reset and hold labels name the action. | Observed · Clear destination labels. | Action · Match labels to real destinations, including the legacy rental login. | Observed · Destinations named. | Observed · Shelf, previous, next, larger text, sign-out and delete labels; destructive confirmation. | Observed · Save, Edit, Remove, refresh and external KCLS link labeled; remove explains local-only effect. | Observed · Add row, copy, refresh, date navigation, increase/decrease and removal labels identify actions. | Observed · Save plan, add/complete/edit/remove action, delete year and refresh labels identify actions; destructive prompts. | Observed · Add another connection and named Disconnect distinguish actions; signing out does not revoke credentials. | Observed · Pairing scope clearly says Add goals; disconnect does not remove goals. | Observed · Scope explicitly names both allowed entry types; disconnect does not erase items. | Observed · Tap to speak, Stop & convert, Discard, Convert to Finglish, Copy message and Save spelling distinguish actions. | Observed · Sign in on guest card. Share and Save PDF are distinct. Edit contains Include on scorecard, Archive and Delete goal. Delete permanently describes the irreversible step. |
| 15 | Remove fake reviews | N/A · No reviews seen. | N/A · No endorsements. | N/A · No testimonials found. | N/A · No reviews or endorsements. | N/A · No reviews. | N/A · No reviews identified on landing. | N/A · No reviews. | N/A · No reviews or endorsements. | N/A · No ratings or endorsements. | N/A · No testimonials or ratings. | N/A · No reviews, ratings or testimonials. | N/A · No reviews or endorsements added. | N/A · No reviews added. | N/A · No reviews added. | N/A · No testimonials, review widgets or ratings. | N/A · No reviews or ratings. |
| 16 | Unsupported claims | Observed · Game count matches catalog; only positive recently checked Library/Benefits counts display numeric badges, with exact spoken count and 99+ visual cap. Unknown, stale, offline and loading counts are never shown as current numbers. | Verify · Avoid promising sessions last forever. | Verify · Catalog count checked against all existing game links and Memory Match; no unsupported sign-in, educational or age claims introduced. | Observed · Totals add the shown faces. No prize, gambling or certified-fairness claim. | Observed · Notice correctly points to signed-in Studio instead of claiming public access. | Verify · Compare service descriptions with actual redirects. | Verify · Compare statements on each release. | Observed · Draft clearly labeled; no claim that unfinished artwork exists. | Observed · Source explicitly says manual, not connected; never infers hold deadlines from open-day rule. | Observed · No productivity/behavior claims. Saved total reflects confirmed writes; errors ask users to refresh. Copies start at zero. | Observed · Manual entries, unknown vs zero, estimate labels and IRS sources; no guarantee or automatic correction, filing or payroll adjustment. | Observed · Expiry, scope, dedupe and independent quota/revocation backed by SQL regression tests; no claim of provider identity. | Observed · Add-only operation and exact target behavior preserved in tests; no identity claim. | Observed · Append-only unique target, amount checks, and ownership retained; no automatic payments or provider identity claim. | Verify · No accuracy guarantee; output remains editable. Actual Persian and mixed-language recognition, iPhone mic access and provider model availability remain unverified. | Observed · Each view computes its average and met count from the displayed goals. Marked milestones retain their entry count in History. |
| 17 | Business details | Action · Add verified operator and contact information. | Action · Add account help and removal contact. | Action · Parent help available. Verify contact. | Action · Existing operator and support contact verification remains open. | Action · Existing operator and support verification remains open. | Action · No visible contact route found in this check. | Action · Confirm contact before publication. | Action · Existing operator and contact verification remains open. | Action · Existing operator/contact verification remains open. | Action · Existing operator/contact verification remains open. | Action · Existing operator and support contact verification remains open. | Action · Existing verified operator and support channel remains open. | Action · Existing operator and support verification remains open. | Action · Existing operator and support verification remains open. | Verify · Existing privacy/help route; operator and support contact decision remains open. | Action · Existing operator/contact verification remains open. |
| 18 | Image copyright | Verify · Icons, bundled fonts, brand art and notices. | Verify · Google brand requirements and original illustration. | Verify · Game art, music, sprites, fonts and dependencies per title. | Observed · Original CSS/SVG faces and the existing icon library. No third-party art. | Observed · Original family art and source covers removed from current public path. | Verify · Brand, font licenses and graphics on this separate deployment. | N/A · System font and text only. | Verify · Future personal likenesses require accurate reference and permission; do not put reference photos or art in the public checkout. | Observed · No images or external artwork added; existing icon dependency. | Observed · Uses existing icon dependency only; no personal or third-party artwork added. | Observed · No external images added; existing icon library only. | Observed · Existing icon dependency; no new assets. | N/A · No assets changed. | N/A · No assets changed. | N/A · No new imagery, recordings bundled, music or external asset licenses. | Observed · Original inline SVG, existing icon library and standard PDF fonts. Dependency notices in public/vendor/pdf-lib-licenses.txt. |
| 19 | Applicable local laws | Verify · Locations, commercial status and scope of privacy and access rules. | Verify · Account ages, regions, privacy rights and providers. | Verify · Child-directed service analysis including persistent identifiers. | Verify · Family audience, children's privacy and jurisdiction review remain with the operator. | Verify · Historical releases and children’s privacy still need jurisdiction review. | Verify · Responsible entity, actual audience and destination jurisdictions. | Verify · Jurisdiction and age scope. | Verify · Child privacy and jurisdiction review before any sharing or broader audience. | Verify · Existing jurisdiction, account age and privacy review remains open; revisit if email integration is enabled. | Verify · Parent/adult-facing personal tracking, existing jurisdiction and child privacy issues remain for legal review. | Verify · US federal reference rules reviewed; eligibility and plan terms vary; existing jurisdiction/privacy review remains open. | Verify · Account age, jurisdiction, retention and client-provider rules require review. | Verify · Child privacy, account age and jurisdictions remain open. | Verify · Jurisdiction and regulated rental-data handling remain open. | Verify · Private family-facing tool; obtain permission for others’ audio and review applicable privacy and child-data requirements before wider access. | Verify · Adult personal tracking; jurisdiction and account-age review remain with the operator. |
| 20 | Other legal risks | Verify · Shared devices, direct files and historical releases. | Verify · Shared Google identities share access. Confirm revocation and deletion paths. | Verify · Direct links, keyboard exit and pinch gestures changed. Test mobile gameplay. | Verify · No accounts or public records. Session leftovers last until leave or average reset. Check physical devices. | Action · Historical Git revisions, old deployments and cached copies may remain accessible; resolve separately. | Action · Separate deployments can expose different content and access controls. | Verify · Include translations if audience changes. | Verify · Owner-bound RLS and Studio decryption; shared login/recordings and historical releases require separate review. | Verify · No private material bundled; no new MCP or email access. RLS, signed-out deep link, cross-account isolation and deployment checks outstanding. | Observed · RLS, column grants, atomic invoker RPC and anonymous denial checked; account-sharing and private data risks noted. No content in Git. | Verify · Server-side account isolation and no new external sharing scopes; shared login risk stated; verify deployed auth and retention. | Observed · Signed-in route and Studio membership gate, owner RLS, add-only API and no raw token in UI; hosted account and gateway checks pending. | Observed · Existing signed-in Goals route and owner binding preserved; no new public or read surface; live role checks pending. | Observed · Existing signed-in route and owner binding retained, no new public or read surface; live role checks pending. | Observed · No arbitrary URL, automatic sending, token intake or public upload; strict quotas and bounded content; only explicit spelling pairs persist. Runtime checks and provider settings remain pending. | Verify · Shared login sees the same goals. Widgets may expose titles and saved PDFs outlive sign-out. Second-account live check remains. |

## Arcade detail

### 2026-12-31 · Arcade play and directory count

Rechecked the existing 20 rows separately for All Apps and the Arcade catalog, embedded player and game links in the inventory. All Apps changes only the displayed total to 26. Cloud Hopper, its cover and both rewrites were removed. The other direct-only games remain outside the catalog. No sign-in or account-route changes.

- 1–9 observed. Existing disclosures, storage, vendor and invitation boundaries unchanged. Chess search runs in a same-origin worker with local moves, no server opponent or new storage. No additional tracking, payments, permissions or media providers.
- 10–14 observed in Chromium. Checked category position, keyboard exit, both timer controls, square Prism corners, garden completion, CPU replies and pinball navigation on narrow and desktop layouts. Tested Orbit progression with synthetic pod, shield and collision inputs. Tested 3D loading and map switching on both adventures. Victory effects accept reduced motion and ignore pointer input. Verify physical iOS controls, screen readers, contrast over changing scenery and all camera angles. The existing nonvisual gameplay gaps remain.
- 15–20 observed for this change. No testimonials, business information or new licensing claims. Local effects use CSS, canvas and system glyphs. Chess retains the bundled library and license. Existing operator, jurisdiction and child privacy questions remain open.


All 37 titles inherit the Arcade column. The table records the specific evidence and next check for each title. Paths are relative to `/games/`. Launch checks do not establish accessibility throughout a game. The 13 gradient warnings were checked against computed foreground colors and the lightest background stops. Solid fallback colors now cover missing gradients. Ratios below apply only to the originally flagged launch text.

| Path | Game | Individual finding or next check |
|---|---|---|
| `?mode=free` | Memory Match | Both free and timed modes loaded. Preserve untimed play and announce matched pairs. |
| `four/` | Four in a Row | 7.12 to 1. 24 Dec droppers use the shared press style. Preserve column keys and provide board state beyond color. |
| `checkers/` | Checkers | Verify chain captures, seat ownership and announcements on both views. |
| `chess/` | Chess | 24 Dec direct-URL Invite friend row clears the 44px Privacy chip. Verify promotion, check cues and keyboard selection in both orientations. |
| `reversi/` | Reversi | 7.12 to 1. Verify cell names, turns and color-independent markers. |
| `mines/` | Minesweeper | 5.83 to 1. Check flags and hidden cells without long press. |
| `splendor/` | Splendor | 25 Dec original procedural table, cards, tokens and nobles. Optional room-code relay stays unloaded until Create or Join. Setup controls stay at least 44px on 390×844 and 360×740 because the setup sheet scrolls in viewport pixels. Host Start match closes the room dialog. The 360×740 Menu button clears the score line, and portrait Hand view keeps nobles below the player chips. 30 Dec setup and dock copy is shorter. 31 Dec online room code sits in the mobile dock action row so it does not cover the gem stacks. Verify keyboard inspect, discard, noble choice, reduced motion and hidden reserved cards. |
| `pinball/` | Solar Rush Pinball | Local score, WebGL, keyboard and simultaneous touch inputs. Verify assistive play and two-finger input on devices. |
| `claw/` | Plush Claw | Session-only play with aiming cues, keyboard and touch controls. Verify nonvisual spatial navigation on devices. |
| `basketball/` | Court Basketball | 24 Dec direct-URL Hold to shoot clears the 44px Privacy chip. Verify release cues, power feedback, reduced motion and canvas alternatives. |
| `bowling/` | Ten-Pin Bowling | 9.12 to 1. Check slider control and a text score equivalent. |
| `freekick/` | Free Kick Football | Check adjustable controls and nonvisual shot outcomes. |
| `parking/` | Parking Practice | 24 Dec direct exit uses the shared 44×44 yellow ×. Verify wheel rotation, pedal combinations, centering and nonvisual collision cues. |
| `sailing/` | Sailing Regatta | Verify keyboard steering, wind, gate direction and speed cues. |
| `fishing/` | Lake Fishing | Check range control and a nonvisual cue for catches. |
| `ice/` | Penguin Ice Slide | Named board group added. Verify equivalent board state. |
| `firefly/` | Firefly Orchestra | Check equivalent visual and sound cues and keyboard input. |
| `robot/` | Robot Relay | 7.76 to 1. Verify command feedback and keyboard sequencing. |
| `animal/` | Guess the Animal | Verify clues, choices and feedback with a screen reader. |
| `spy/` | I Spy | Review equivalent clues for visual search tasks. |
| `story/` | Story Builder | Checked synthetic text with the script running and blocked. The browser omitted the sentence from requests in both cases. |
| `guinea/` | Guinea Pig Café | Zoom restriction removed. 24 Dec adventure reduced-motion preference is read live, and the 2D map default is labeled. Verify enlarged controls. |
| `dino/` | Dino Egg Adventure | Remote font links removed. 24 Dec adventure reduced-motion preference is read live, and the 2D map default is labeled. Check all eight canvas levels, fallback fonts and input methods. |
| `heroes/` | Three Heroes Star Adventure | Zoom restriction removed. 24 Dec hero cards keep a visible focus ring. Check keyboard alternatives and canvas state. |
| `detective.html` | Mystery at Moonlight Manor | 6.17 to 1. Verify choice labels and focus between scenes. |
| `dragon.html` | Dragon Academy | 6.17 to 1. Verify choice labels and focus after updates. |
| `orbit/` | Orbit Rescue | 13.89 to 1. 24 Dec starfield, trail and burst motion pause under reduced motion. Check instructions and nonvisual position cues. |
| `lander/` | Moon Lander | 11.83 to 1. 24 Dec pad lights and thrust flicker pause under reduced motion. Verify keyboard control and landing feedback. |
| `snake/` | Neon Snake | 13.22 to 1. 24 Dec food pulse pauses under reduced motion. Test direction pad, motion and score announcements. |
| `prism/` | Prism Break | Check keyboard paddle control and equivalent progress cues. |
| `maze/` | Maze Explorer | Check direction controls and position announcements. |
| `mosaic/` | Mosaic Flip | Review color-independent tile state and keyboard activation. |
| `river/` | River Crossing | Verify crossing choices and status updates without a pointer. |
| `garden/` | Garden Flow | Check tile labels and keyboard interaction. |
| `pattern/` | Pattern Pop | Verify patterns have non-color cues and usable timing. |
| `word/` | Word Scramble | Named groups added for `#answer` and `#letters`. Check keyboard entry and correction. |
| `math/` | Dino Math | Zoom restriction removed. 24 Dec hero cards keep a visible focus ring, and result scrolling uses an instant jump under reduced motion. Verify readable problems and keyboard answers. |

## Storybooks and account boundaries

The six archived classic stories retain their original illustrations, text, covers and local narration controls in an authenticated encrypted Studio package. Two newer illustrated books remain in account-owned database storage. No title, child name, likeness, or plaintext manuscript belongs in the public checkout. Audio remains local to the browser and may survive sign-out; delete it using the classic reader or browser settings. Prior releases and repository history may remain accessible; the present cleanup does not rewrite history or recall third-party copies.

### Signed-out entrances

The Google sign-in column applies to these entry points. This is a boundary review, not an audit of authenticated records or a finding that a hidden link protects data.

| Surface | Public behavior or remaining decision |
|---|---||------|
| Family Storybooks · `/studio/family-books` | Sign-in required. Account-owned manuscript and illustrations fetched only after authentication. Legacy URL redirects here. No personal contents in the static build. |
| Classic collection · `/studio/classic-stories` | Sign-in and Studio owner key required; authenticated ciphertext, not plaintext public files. |
| Library Tracker · `/library` | Source gate requires sign-in; generic directory card only. Verify signed-out route and DB data access before release. |
| Family Goals · `/goals` | Sign-in required. Review child profiles separately before collecting more fields. The School Week board is no longer in the app. |
| Rental Brain · `/rentals` | Sign-in required. Keep tenant, address and financial details out of public pages, logs and test evidence. |
| Reminders · `/parent/reminders` | Sign-in required. Studio members may pair multiple explicitly scoped add-only clients. No private connection list appears signed out; source gate and synthetic role tests checked, hosted browser verification pending. |
| Today's Workout · `/workout/` | The static shell can load before sign-in. Verify the feed and individual entries remain protected. Review health data rules before adding tracking. |
| Shopping list · `/studio/list` | Signed-out gate. Recheck image processing, AI vendors and user review before broadening access. |
| Piano Coach · `/studio/piano` | Signed-out gate. Recheck microphone permission, local processing, MIDI and song rights before a public launch. |
| Studio demos and Work | A representative direct demo URL required login. Reassess each demo before publication. Review external Work permissions independently. |
| Family OS · retired subdomain | Use the signed-in planner under Family Apps. Earlier browser records remain origin-bound. See the December 29 migration review. |
| Meal Planner · meals subdomain | Clean browser redirected to the kids domain. An external font host was requested. Confirm intended destination and whether any legacy content remains. |
| Legacy rental subdomain | Landed at Vercel login during this check. This is separate from Rental Brain. Test access controls independently before linking. |

### Evidence and limitations

- Reviewed Vite output with synthetic authentication. The two app deployments are `ourlifetoday.vercel.app` and `kids.ourlifetoday.com`. The separate homepage and legacy links retain their December 18 findings.
- Chromium at 390 px with axe-core 4.10.3 reported no automated violations or external requests across 59 local states, including privacy, the 33 standalone games, two Memory Match modes, shelf, twelve reader states and the public or login entrances. Checked public layouts at 320 and 1280 px. Actual devices, magnification, assistive technology and full play still need testing.
- Cleared an empty search by keyboard. Tested Escape and return focus from a game and both Memory Match modes without fullscreen. Fullscreen browsers may use Escape first to leave fullscreen.
- Storybooks moved focus to the title and selected book. Local synthetic audio survived a reload. Tested page removal, canceling bulk deletion, confirmed removal across pages, denied microphone and reading without creating a recording database in Chromium.
- The Studio assistant stays behind account checks. In the Workout panel, mocked paired and unpaired states and a provider rejection. Switching destinations preserved the draft without sending. With context unchecked, each explicit send only reached the selected mock endpoint with null context. No worker pairing, real questions or model charges were needed for these tests. Check provider retention and worker trust separately.
- Provider log retention, vendor agreements, licenses and permission records remain unverified. Recheck after a vendor, audience, ownership, data or feature change.

### Primary references for the next decision

- [FTC COPPA guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) and [the rule](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa). Determine who collects or receives information, including identifiers and children's voices. Local-only recording and uploading audio to a provider are different data flows.
- [EU online privacy guidance](https://europa.eu/youreurope/business/dealing-with-customers/data-protection/online-privacy/index_en.htm) and [GDPR scope](https://europa.eu/youreurope/business/dealing-with-customers/data-protection/data-protection-gdpr/index_en.htm). Assess purposes and applicable national storage rules before enabling nonessential storage.
- [California online privacy disclosure law](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=22575.&lawCode=BPC) and [Washington consumer health data guidance](https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy). Check actual scope, data categories and exemptions.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [US Department of Justice guidance](https://www.ada.gov/resources/web-guidance/). WCAG AA is an engineering target here. Legal obligations vary with the service and jurisdiction.
- [FTC reviews and endorsements](https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers), [claim substantiation](https://www.ftc.gov/business-guidance/resources/advertising-faqs-guide-small-business) and [US Copyright Office](https://www.copyright.gov/what-is-copyright/).

### December 19 · Studio history and grocery selection

Reviewed all 20 checks again for the directory, Workout sign-in boundary, Shopping list and the shared privacy notice. The public audiences, storage, pricing, vendors, media and marketing findings above remain unchanged. These feature-specific findings supplement the corresponding columns.

- **Privacy, consent and minimization (1–9)** — Only Studio accounts see Ask. The direct OpenAI option visibly defaults to saving. The server writes only when explicitly flagged by the client. History stores the owner, app, time, question and answer, which may quote context. Entries remain until deletion or account removal. Everyone sharing the login shares its access. Paired workers have no new permissions. Photos are resized locally, submitted only on Draft with AI and excluded from history. The list stores selected lines. The usage table stores counts separately. Verify provider retention before wider access.
- **Interaction (10–14)** — Native disclosure buttons, labeled grocery inputs, status messages and deletion confirmation. Mobile Chromium with synthetic responses covered saving, reloading, opting out, deleting, selecting, editing, deduplicating, checking and undoing purchases. The signed-out 59-state scan included the list and workout boundaries. Check assistive technology on physical phones.
- **Content and remaining risks (15–20)** — No new endorsements, payments, images or public business claims. Meal suggestions are drafts, not verified ingredients or allergy guidance. Keep the operator and regional reviews open. The local database test covers cross-account isolation, revocation, anonymous denial and server-only creation. No paid inference or actual family records were used in these tests.

### December 19 · Hosted client access

The directory and sign-in checks still apply. The signed-out connections URL leads to login and settings require a Studio account. No changes to public games or stories. For every connected surface the following supplement applies to the existing twenty checks.

- **1–4** — Privacy notice covers fingerprints, app selection, retention and revocation. Client terms and retention need separate review. No new cookies or SDK tracking. Setup keeps the token in memory for up to two minutes. User-initiated clipboard copies can last longer.
- **5–9** — No purchase. Explicit creation with scopes off initially. No third-party embed. Account holders authorize disclosure to their own client. Server counts authenticated requests and last use. Verify host log retention. No model call by the endpoint.
- **10–14** — Labeled checkboxes and native buttons, status announcements, text-only address, no new informative images. Mobile reflow and initial disabled state tested. Check screen readers, contrast and clipboard permissions on actual devices.
- **15–20** — No reviews, new business claims or artwork. Existing operator and jurisdiction questions remain open. Confirm child, tenant and health data sharing rules before wider release. Downloaded copies cannot be recalled. Shared logins share control. Keep agent actions separate and require client confirmation before forwarding content.

| Private surface | Individually reviewed read boundary |
|---|---||------|
| Shopping list | Titles and purchase status only. No images or draft prompts. |
| Reminders | Active titles and dates. Excludes completed and legacy lists. |
| Rental Brain | Unfinished reminders and maintenance. Excludes financial, address, contact and note fields. Titles may contain private details. |
| Workouts | Personal dates, titles and plans. Imported schedules excluded. |
| Family Goals | Profile names, active goal titles and seven-day counts. No ages or log detail. |
| OpenAI history | Saved questions and answers may include sensitive context. Separate opt-in and bounded excerpts. |

### December 19 · MCP setup correction

Rechecked the twenty Studio connection checks above. PostgREST includes the primary key when creating a connection. The signed-in owner can now read the owner ID of their own connection. The UI still requests only the connection ID, scopes, expiry and last use. The signed-out boundary, fingerprint restrictions, other accounts, MCP permissions and six app projections remain unchanged. Regression coverage uses the actual returning columns and verifies cross-account denial. No new public information, inputs, vendors, claims or visual changes.


### December 19 · Private family shelf

Affected surfaces: All Apps, Google sign-in, Little Wins Storybooks, Privacy & help and the new authenticated Family Storybooks reader. The 20 existing findings for the first four surfaces continue to apply: the signed-out changes were a generic link, a private app card, its allowlisted return route and a description of account-owned storage; those navigation links are now retired. No personal title, names, manuscript or image has been added to static assets. The separate homepage remains separately deployed; Arcade was subsequently sanitized. The new private column records its separate 20-point review. The database migration is applied and transaction checks verified owner access, cross-account denial, anonymous grants and illustration isolation with a rolled-back synthetic image. Security advisor returned no finding for the new tables. The reader uses only existing Supabase auth, no voice recording or upload, no new browser storage, no new MCP/AI access and no payments. Pending full browser and device testing and final artwork review. Keep any personalized story text and likenesses out of Git, public deployments, tests and logs.


### December 19 · Studio-only family books and generic game mascots

Affected surfaces: directory, Google sign-in, private illustrated shelf, classic collection, retired story URL, Arcade, Star Adventure, Dino Math, Dino Egg Adventure, Guinea Pig Café, Dragon Academy, Mystery at Moonlight Manor, and Privacy & help. Each of the 20 checks in the current surface matrix was reassessed for the visibility changes. The six changed games inherit the Arcade column and the separately recorded checks below; unchanged games have no new behavior.

| Surface | 1–9: privacy, terms, storage, consent, transactions, inputs, minimization, tracking, embeds | 10–14: accessibility, text alternatives, contrast, keyboard, labels | 15–20: reviews, claims, operator, rights, regional and other risks |
|---|---|---|---||------|
| Directory and sign-in | Observed · Family shelf appears only after authenticated Studio key/catalog access; old route restores the safe canonical path. No new collection, purchase, tracker, consent or vendor. Existing terms, provider settings and user age questions remain open. | Verify · Existing app-card and sign-in semantics remain; check authenticated mobile reflow and navigation. | Verify · No new reviews or claims; operator and jurisdiction issues remain. The public menu no longer links private content. |
| Illustrated shelf | Observed · Existing owner-only storage and delete cascade unchanged; no new input, recording, tracking, provider or payments. | Verify · Existing controls and art descriptions preserved; classic collection has a labeled link. | Verify · Retain existing rights and operator questions; titles and art not in Git. Historical versions are not remediated by this change. |
| Classic collection | Observed · AES-GCM package with owner-specific key accessible only through Studio RLS; original browser-only recording controls retained. No sale, new upload, marketing, analytics or external asset host. Review local device access and retention; existing terms remain. | Verify · Archived controls, cover art and text preserved; runtime signed-in and device tests pending. | Verify · No reviews or expanded claims. Rights and child privacy remain under review. Historical public copies cannot be recalled by the current app change. |
| Retired story URL and privacy notice | Observed · No individual content, inputs, storage, tracking, payment, new terms, embeds or automatic permission requests. Notice describes actual Studio and local audio boundaries. | Verify · Native labeled links; plain semantic layout, focus visible. Check phone layout. | Action · No reviews, paid claims, or personal art. Verify operator, jurisdiction and older deployments independently. |
| Star Adventure | Observed · Generic robot sprites replace all personalized assets and name choices. No new data/permissions, stored profiles, payment, tracker, terms or embed. | Verify · Sprite descriptions, existing hero buttons, canvas mechanics and labels retained; keyboard/pointer and active contrast tests still needed. | Verify · Original nonhuman art and no personal inputs; existing operator/claims/law questions apply. |
| Dino Math | Observed · Same generic robots, nonhuman dinosaur, no personal names or images; no new data, payments, tracking, terms, stored profiles or third-party embeds. Existing optional speech synthesis unchanged. | Verify · Existing problem, answers, labels and alternate speech preserved; check correct choices and contrast. | Verify · New art is original, no endorsement or expanded learning claim; existing operator/regional questions remain. |
| Dino Egg Adventure | Observed · Generic original dinosaur replaces the former photo-derived toy; no personal identifiers, new data, payments, tracking, terms, embeds or permission. | Verify · Eight level controls remain; generic sprite alt and score labels; full gameplay and mobile keyboard checks pending. | Verify · No new claims/reviews; original art, existing operator and law questions apply. |
| Guinea Pig Café | Observed · Fictional animal mascots replace personalized group and pet images/names. No new data, purchase, tracking, terms, storage or requests. | Verify · New alt descriptions, existing vegetable choices and scores retained; keyboard/mobile and contrast checks pending. | Verify · Generic original art and no personal claims; operator and local-law reviews remain. |
| Dragon Academy | Observed · Fictional hero labels replace personal names. No new input, permissions, storage, tracking, terms, transactions or embeds. | Verify · Existing native hero choice and action buttons; assess full play, contrast and keyboard. | Verify · No new imagery/reviews or claims; existing operator, rights and law findings apply. |
| Mystery at Moonlight Manor | Observed · Fictional hero and pet names replace family references. No new input, permissions, storage, tracking, terms, transaction or embeds. | Verify · Existing choices and status labels remain; keyboard completion and contrast pending. | Verify · No new personal artwork, reviews or claims; existing operator, rights and law findings remain. |

The package was encrypted and decrypted with the existing Studio owner key, validated to contain all six classic stories before replacing public files, and the newer records were left unchanged. Current-source tests check private routes, public story retirement, generic game images, and audio locality. No private names or artwork are written to the review or tests. Git history, older deployment URLs, external copies and browser caches require separate remediation; no guarantee of complete historical removal.

### December 19 · Library Tracker (draft)

Scope: Library Tracker, All Apps, Google sign-in and privacy/help. For every existing directory/sign-in/privacy check 1–20, the previous shared findings remain in effect; changes are a generic signed-out app card and whitelisted return route, authenticated count-only query, and static tracker disclosure. No other app, public artifacts, tracker cookies, pricing, endorsements, artwork, tracking, or new providers. All tracker fields are voluntary private account-owned data; no BiblioCommons access, account identifiers, full notices, or AI use. Count polling only runs signed in. Waiting or paused hold expiration is tracked separately from a ready hold's claim deadline, with optional queue position. The prior RLS test passed in CI; re-run with these fields. The tracker is a free parent/adult-facing personal organizer, not an official KCLS service. Revisit all 20 checks when approved live or email integration is introduced. Source reviewed; a CI database test verified synthetic cross-account denial, anonymous denial and owner CRUD; production schema inspection confirmed RLS and no anonymous column access. Device testing, signed-out preview verification, provider log policy and deployed UI verification remain release checks.

Production verification: a clean signed-out session at `/library` redirects to Google sign-in and the public directory shows only a generic locked Library Tracker card. The initial heading fell back to Family Goals; corrected title and hint for this route and added a regression assertion. Authenticated real-device UI review and future automatic feed integration remain open.


### December 20 · Mobile pull-to-refresh

Scope: the shared React app (directory, sign-in, Family Goals and its child/parent/report routes, Reminders, Rental Brain, Library Tracker, Shopping list, Connections, Family Storybooks and other Studio pages) and the separate Workout shell. The standalone Arcade and games, retired story URL, privacy page and separate homepage do not import the gesture. Piano practice and token generation are explicitly excluded to avoid interrupting a session. Existing authentication and Studio authorization remain unchanged.

For each affected surface, the existing 20-point review and signed-out entrance findings remain applicable. Source reassessment: (1) no new personal collection or notice purposes, (2) no change to use rules, (3) no added cookie or storage, (4) no new consent purpose, (5) no payments, (6) no input submission or permission request, (7) touch positions remain ephemeral and local, (8) no tracking, (9) no new provider or embed, (10) status is text and announced without animation; normal scroll, zoom, horizontal gestures and nested scroll remain supported, (11) no imagery, (12) white text on dark green, (13) native browser reload remains available for keyboard users, (14) pull/release/refresh status is explicit, (15) no reviews, (16) no expanded claims, (17) unchanged operator and support verification, (18) no new assets or dependencies, (19) unchanged jurisdiction and consent questions, (20) existing access checks and read paths only; potential draft changes prompt before refresh and modal/editor controls are excluded. Family Goals refreshes through its existing authenticated loader and retains the selected profile if it still exists; other supported routes reload the current document. Workout reloads its existing authenticated feed and personal plan reads. No new server or write API is introduced.

Regression tests exercise direction, threshold, release, repeat, cancellation, scrolling, multiple fingers, route changes, offline, editing and draft cancellation. Full CI build, signed-out preview checks and actual iPhone/Android touch and assistive technology behavior remain to be verified. Do not treat prior device evidence as evidence for this gesture.


### December 20 · Branded refresh feedback

Reassessed all twenty checks for each of the same affected surfaces and signed-out paths listed immediately above. The earlier access, privacy, storage, vendor, pricing and legal boundaries are unchanged. Source evidence: (1–4) no additional data collection, persistence, cookie, notice or consent purpose; (5–9) no payment, input submission, microphone, network provider, tracking or embed; existing same-origin app icon is reused and sound is synthesized in memory only after a committed gesture; (10–14) text status remains announced, reduced-motion preference suppresses rotation and motion, circular progress and logo provide visual feedback even without sound or haptics, decorative icon is hidden from assistive tech, standard reload remains available via keyboard; dark green ring and white background retain contrast, and error status is visible; (15–20) no reviews, new claims, business details, artwork rights changes or jurisdiction changes, and all prior refresh safeguards remain. The gesture requests a short vibration at the threshold on supported browsers and plays a short local tick on valid release; unsupported or blocked audio/vibration is nonfatal. iOS Safari does not implement the standard vibration API. No native bridge or device permission prompt is introduced. Games, privacy, separate homepage, piano practice and token generator remain excluded as before.

Ten focused automated tests passed locally (including feedback fallback, local audio synthesis, one tactile detent, one tick, cancellation, and delayed navigation protection). Full CI and Vercel preview, physical iPhone/Android feel, sound policy, screen readers and actual hardware vibration remain verification steps. The 280 ms settle delay is intentionally short and checks the current route before refreshing.

### December 20 · iPhone Home Screen widget pilot

Affected: All Apps, sign-in/deep link, private Studio widget setup, Workout, Reminders, Library Tracker, Privacy & help. For each surface, reassessed all 20 prior checks: (1) new just-in-time widget disclosure and privacy section; (2) optional separate client, prior terms/provider review remains; (3–4) dedicated token in Scriptable Keychain, fingerprint/scopes/expiry/request count server-side only, no optional trackers; (5) no sale; (6) explicit selected scopes and separate connection creation; (7) only today's limited workout details or reminder/library counts, no titles for the latter; (8–9) no analytics or third-party network requests in the script, Scriptable is a separate host with its own terms; (10–14) labeled controls/status, high-contrast text, generic icons, platform layout and assistive tech still need physical verification; (15–18) no reviews, expanded guarantees, new operator identity or external artwork; (19–20) prior privacy/jurisdiction issues remain, warn about Home Screen visibility, expiry/revocation, system snapshots and signing out not disconnecting. Signed-out requests receive no account data; setup page requires sign-in and Studio membership. The widget RPC is service-role only, scopes verified before each read, account ID resolved from the hashed random token, no user-supplied ID, 120 requests/hour per connection. The API is read-only and uses private no-store responses. Unchanged public games and other apps have no new behavior. Supabase schema applied; anonymous and authenticated RPC execution denied, authenticated fingerprint select denied and unknown token rejected. CI, authenticated device pairing and actual widget rendering remain release/device verification steps.


### December 21 · Counters
Affected surfaces: All Apps, Google sign-in, Privacy & help and the new signed-in Counters app. All Apps shows a generic locked card to visitors and no counter names, numbers or queries before login. Google sign-in restores only the allowlisted /counters route; its existing provider flow and shared-account notice are unchanged. Privacy & help remains static and adds a factual retention/removal paragraph. For each of these three shared surfaces checks 1–20 were reassessed: existing notice and terms (1–2), unchanged auth-only storage/consent (3–4), no transactions (5), no additional signed-out form or permissions (6–7), no new analytics, scripts or providers (8–9), existing native accessible navigation, text labels, contrast and keyboard behavior (10–14; runtime recheck pending), no reviews or expanded claims (15–16), existing operator/support, rights, jurisdiction and security reviews (17–20). The separate Counters column records its private collection and controls. No other app, public arcade, family asset, Ask, widget or MCP scope changes.

The new database migration is applied. Local synthetic tests verify owner-only CRUD, cross-account and anonymous denial, rejected owner reassignment, atomic single-step updates, separate person/date rows, case-insensitive duplicate prevention and zero floor. Production catalog checks confirmed RLS, no anonymous table read or RPC execution, no authenticated owner-ID insert grant, and authenticated execution of the invoker function. The security advisor returned no findings for these objects. No real user records were created for verification. Local npm run verify passed all 74 tests, Vite build and 36 rewrite checks using current changed source files and the existing encrypted archive. Full CI/Vercel checks, clean signed-out route verification, signed-in mobile and desktop keyboard/screen-reader testing, and provider log/retention policy remain release follow-ups.

#### December 22 — Counters label-only, content-first UI

Affected app: signed-in Counters and its existing direct sign-in boundary only. Source reassessment of checks 1–20: (1–2) unchanged private purposes, notice link and terms; (3–4) no new persistence, cookies or consent purpose; (5) no payments; (6–7) removed the optional person input from the visible form; new rows send a single label, selected Pacific date and empty legacy key through the same owner-scoped insert; legacy label/key identities are retained, independently displayed with suffixes and collision disambiguation, and copied at zero only when missing on the selected date; no migration, count merge, deletion or added recipient. (8–9) no new tracking, scripts or providers; (10–14) labeled add field, compact explicitly labeled refresh, aligned 44px day arrows/date input, flat list with each counter's visible name also used for control names, existing pending/error states and atomic increment/decrement, single privacy/help footer link; zoom, keyboard, iOS layout and authenticated device checks still pending. (15–16) no reviews or unsupported claims; (17–20) unchanged operator, rights, jurisdiction, access and privacy/security boundaries, widget scopes and API. Tests use synthetic data to check distinct legacy identities, colliding labels, zero-copy semantics, selected-day layout, original RLS and count behavior. Local Node executor unavailable; PR CI must run npm run verify. Signed-out and authorized device review remain pending. No personal records or credentials used.

### December 21 · Benefits Hub

Affected surfaces: Benefits Hub, All Apps, Google sign-in and Privacy & help. The three shared surfaces each retain their existing 20-point review: (1–2) static disclosure and existing terms; (3–4) auth-only storage and no new cookie purposes, (5) no payment, (6–7) no public forms or data queries; (8–9) no additional tracking or vendors; (10–14) existing semantic navigation, text labels, keyboard and contrast safeguards (device recheck pending); (15–16) no reviews or unsupported claims; (17–20) existing operator/contact, rights, jurisdiction and security follow-ups. The card is signed-in only; even signed-out deep links require Google login. Static assets contain generic code and federal reference amounts only. The signed-in directory requests a count of urgent or due actions, not titles or financial details. The separate Benefits Hub column records the 20 checks for its private data collection. No new public arcade, studio, AI, widget or MCP scope changes.

The tracker separates employee elective deferrals from employer matching, HSA contributions/eligibility and household dependent-care exclusion, and tracks ESPP grant-date rights separately per unrelated employer. Figures are manual, no unknown value is asserted to be zero, and the interface does not change elections. Local tests exercise synthetic cross-account and anonymous denial, owner CRUD, stale-revision protection, projections, incomplete data and sign-in gating. Full hosted sign-in, mobile and desktop screen-reader/keyboard checks, and provider log retention remain release follow-ups. No personal examples, values or account identifiers in the public repository.

Production catalog verification confirmed RLS, no anonymous read and no authenticated owner-ID insertion on both tables; security advisor reported no finding for the new objects. Local verification: 80 tests plus production Vite build and 36 rewrite targets. Signed-in directory count is limited to overdue, due today or urgent incomplete tasks.

### December 21 · Universal iPhone widget layout
Affected surfaces: signed-in Studio iPhone widgets, Counters, Workout, Reminders, Library Tracker, Privacy & help and the shared sign-in/direct route. All six app/help surfaces and shared sign-in were separately reassessed against checks 1–20: (1) updated privacy notice on counters and device visibility; (2) existing optional Scriptable terms review; (3–4) same Keychain token, no additional browser storage or tracking; (5) no payment; (6) explicit scope selection and confirmation before changes, no automatic widening; (7) only the current Pacific day’s bounded counter labels/nicknames/counts, existing workout summary and reminder/library counts via per-scope RPC authorization; (8–9) no analytics, embeds or new providers; (10–14) native labeled checkboxes, button names and state, keyboard-friendly controls, fixed high-contrast typography and no remote icons; device widget layout, VoiceOver, zoom and signed-in browser review still required; (15–18) no ratings, expanded claims, operator changes or artwork; (19–20) existing jurisdiction/retention review, explicit disclosure of private Home Screen visibility and retained iOS snapshots. Same read-only server token expires after 90 days; scope editing is limited to the owner and active Studio membership, and cannot change fingerprint or expiry. Dashboard selection and custom parameters do not grant permissions. Server emits bounded declarative data, not executable code; each panel is independently authorized, no-store, with fixed app links; unknown or denied scopes do not reveal records. All Apps, public games, benefits and family assets remain unchanged; direct sign-in boundary remains unchanged. Automated tests cover parameter validation, denied panels, scope checks, bounded output and Scriptable syntax; full CI and actual iPhone rendering remain release verification. No real personal counter data used in tests.

### 2026-12-21 — Workout freshness and parent styling (batch 1)

Affected app: Today's Workout, adult signed-in and Studio-gated gym import. Signed-out shell introduces only generic status controls and loading text; settings, access checks and existing authenticated data routes remain required. No changes to other app cards, login, privacy page, widget scopes, schema or server routes. Reassessed 20 checks for Workout: (1–2) no change to collection, privacy purposes, terms or sharing, (3–4) no storage or consent changes (retention is page-memory only), (5) no payments, (6) existing personal form, no new permission or submission, (7) same read fields, no new data recipients or private assets, (8–9) no analytics, new providers, or external embeds; fonts already served locally, (10–14) visible status, text not color alone, retry, reduced motion, 44px refresh and back targets, focus outline and wrapping tabs; manual assistive technology, zoom and authenticated device checks remain, (15–16) no reviews or unverified sync claim; 24-hour freshness warning is a product threshold not a published SLA, (17–20) existing operator, rights, jurisdiction, health-data and shared-device review unchanged. No personal records in Git or test fixtures. Existing Studio access rechecked on refresh and account changes clear the display. Regression tests cover stale successful reads, fallback, retained data, offline and unknown timestamps, and unavailable feeds. Live signed-in checks still require an authorized test session.

### 2026-12-21 — Directory navigation and status (batch 2)

Affected app: All Apps directory, its signed-out entry and its existing generic cards leading to Arcade, Family Goals, Rental Brain, Library Tracker, Counters and Reminders. Signed-in directory also links Benefits, Workout, Studio and Admin. For each destination, only the directory grouping/entry status changes; destination routes, forms, data access rules, sign-in, public assets and game pages remain unchanged. Reassessed 20 checks for this shared entry surface and each card: (1–2) existing notice and terms remain linked; no new data purpose, (3–4) no browser storage or cookie additions, (5) free entry/no transaction, (6–7) search remains local, existing authenticated count/settings/catalog reads only; no record details are collected, (8–9) no tracking or provider change, (10–14) semantic group names, real loading, error and empty feedback, labeled refresh action, 44px directory controls, keyboard clear-search focus, improved narrow-screen wrapping, text warning rather than color alone; screen-reader/device/text scaling tests still required, (15–16) no fake reviews; unknown and stale counts are not advertised as zero or current, (17–20) existing operator, rights, jurisdiction and security review remains; no new data recipients, public personal data or access scope. Account-scoped components reset on session change and requests abort; failed Studio access check hides decrypted catalog. No schema changes or private records in fixtures. Source and automated checks verify the states; signed-in production fault simulation remains pending.

### 2026-12-21 — Connection center (batch 3)

Affected surfaces: signed-in Studio Connections, existing Reminders add-only clients, Widgets and Ask/legacy sync worker pairings; signed-out direct Connections URL retains existing login gate; all other signed-out app surfaces unchanged. Reassessed 20 checks for each named integration: (1–2) existing disclosures and scoped client terms remain; no new access purpose, (3–4) metadata only in memory, no additional persistence or optional cookies, (5) no payment, (6–7) explicit confirmed disconnect only, reads use existing allowed metadata and owner-authorized RPC, never fingerprints, credentials or message contents, (8–9) no additional tracking, embeds or vendors, (10–14) semantic lists, text expiry warnings and failure/empty states, labeled buttons, 44px center targets; device, keyboard and screen-reader verification pending, (15–16) no reviews and no claim of current worker heartbeat; last inbox event is not last poll, (17–20) existing operator, privacy, jurisdiction, scope and sharing risks remain. Disconnect uses exact connection ID or matching widget owner/expiry and existing RLS/RPC; Ask disconnect explicitly warns that inbox requests cascade-delete; previously appended items are retained. No new schema, grants, tokens, workers or data recipients introduced. Existing read-only MCP token behavior remains intact. Add-only activity is not available under existing column grants, and worker heartbeat needs separate instrumentation. Verified live column privileges via metadata-only query; signed-in UI/device verification remains outstanding.

### 2026-12-21 — Private route splitting and shared loading shell (batch 4)

Affected signed-in standalone destinations: Benefits Hub, Counters, Library Tracker, Family Storybooks, Piano, Widgets, Connection center, Token Generator, Shopping, encrypted Studio pages, Reminders and Rental Brain. Each retains its existing sign-in and application authorization, owner-scoped reads/writes and route return. Reassessed checks 1–20 separately for these entrances: (1–2) privacy and terms unchanged, (3–4) no added cookies or persistence, (5) no purchase, (6–7) no changes to inputs, consent, data collection, private bytes or receivers, (8–9) no vendors or tracking added; lazy chunks are same-origin generic code, (10–14) shared text-announced skeleton, accessible retry/return, 44px actions, no mandatory animation; device/AT verification pending, (15–16) no reviews or claims about successful app-specific data loads, (17–20) prior operator, rights, jurisdictions and security issues unchanged; code splitting is a performance measure, not authorization. Public directory, login and Family Goals session loading use the new generic shell; no changed public cards or access rules. Pull-to-refresh in the React shell remains subject to existing path, form, offline and gesture safeguards but now uses visual feedback only; no sound or vibration. Workout already uses visual-only feedback, and standalone games do not import the React gesture. No new data, migration, credential or changes to application-specific functionality.


## Centralized account connection management and Reminders mobile form · 21 December 2026

Reassessed all 20 checks for each affected surface: the account-private Admin Connection center (add-only AI, hosted MCP, Ask/sync, widgets), Reminders, widget installation and layout, signed-in Ask dialogs (directory and workout), All Apps, login/legacy direct links, and privacy help. (1–2) updated notice and setup copy, existing provider terms and legal review remain; (3–4) existing login session, generated token only in memory for two minutes, no new persistent browser storage or optional tracking; (5) no sale; (6–7) explicit labels, selected scopes, generated or external fingerprint and named revocation confirmations; owner-bound RLS and scoped RPCs unchanged except label-only grants, no raw secret or app record retrieved for inventory; (8–9) no new analytics, third-party recipients, automatic model requests or embeds; (10–14) semantic groups, expiry text, native labeled forms and confirmation, narrow-screen reminder date field and button use separate grid rows, clear errors and retry; physical iOS, keyboard and assistive-device review remains; (15–18) no testimonials, unsupported heartbeat claims, new operator claims or assets; (19–20) existing privacy, shared account, provider retention and jurisdiction review remains. The new admin route requires sign-in, worker metadata remains account-scoped, Studio groups still require Studio membership. Old management links redirect or link to Admin; the signed-out directory has no connection card. Reminders data/creation and all widget/worker endpoints, token format, scopes, expiry, rate limit, and RLS stay intact; MCP and entry labels can be changed but not other credentials or permissions. Human review of authenticated production accounts and devices remains necessary. No real records used as test data.

### 2026-12-21 — Platform hardening batch 1

Affected signed-in surfaces: directory (library/benefit counts, workout and Studio catalog), Library Tracker, Reminders, directory/workout Ask inbox, Studio Widgets and the widget's scoped Counters, Workout, Reminders and Library panels. Each retains its existing access checks and signed-out route boundary; other apps and public games are unchanged. Reassessed each affected surface for checks 1–20: (1–2) existing purposes/terms unchanged, device snapshot retention and behavior described in widget setup; (3–4) new essential numeric, same-tab scheduler budget in sessionStorage (no identifiers or records); protected Scriptable Keychain snapshot, discarded on token change/forget and not displayed after 24h; no optional cookie/tracking purpose, verify local visibility; (5) no payments; (6–7) existing opt-in scopes and inputs unchanged, no new user recipients; widget refresh checks all supported panels under existing token scope rather than per layout; (8–9) no analytics or new providers, no paid API calls; (10–14) native labeled refresh, status timestamps and stale text, keyboard controls retained; device/AT and fault-state rendering remain to verify; (15–16) no reviews or claims of universal server enforcement; (17–20) existing operator, rights, jurisdiction and privacy/security checks, cache/OS-rendered snapshot risks and browser-local budgets documented. No production personal data used. Local fake clocks and mocked Scriptable verify caps, hidden/offline, error/auth stop, shared TTL and denied cache clearing; actual iPhone and signed-in fault tests pending. No migration or permission changes.

### 2026-12-21 — Platform hardening batch 2

Affected private surfaces: Admin Connection Center, Ask for directory/workout, legacy Reminders sync, Workout import, Reminders/Goals/Rental add-only entry clients, hosted Studio MCP and its scoped Shopping, Reminders, Rental, Workout, Goals and history reads, and scoped iPhone widgets (Counters, Workout, Reminders, Library). Reassessed all 20 checks for each: (1–2) existing consent/purposes/terms unchanged, request limits and last authenticated activity disclosed; (3–4) no new browser or device storage; (5) no payments; (6–7) unchanged action/scope and account boundaries, numeric minute/day counters and timestamp only, owner-derived aggregate snapshot without token fingerprints or payloads, no public forms; (8–9) no extra trackers, assets, external calls or vendors, no paid model calls; (10–14) text threshold/expiry/last-activity labels, explicit reporting-unavailable state, existing native refresh/revoke and keyboard controls, signed-in device/AT verification pending; (15–16) no testimonials or claims of real-time listener presence; quotas identify admitted requests, not all incoming network traffic; (17–20) no operator, imagery, jurisdiction or permissions change, existing privacy/security risks remain; SQL wrappers keep original scoped bodies private and preserve existing credentials and data. Local PGlite checks synthetic credential boundaries, cap/failed attempts, re-run, owner-only report and revoked/expired tokens; HTTP adapter tests use only mocked requests. Actual production migration, Edge Function deployment, authenticated fault injection and concurrency tests remain outstanding. Public routes unchanged, no data or secrets in the public repository.

### 2026-12-22 — Connection Center readability

Reassessed the existing 20 checks for the private Admin Connection Center. (1–2) No changes to data purposes, notices, or usage terms; Privacy & help remains linked. (3–4) No new storage, trackers, consent purposes or cookie changes. (5) No purchases. (6–7) Same pairing form inputs, exact revocation identities, allowed columns, Studio membership and scope restrictions; no raw token in the inventory; generated credentials remain transient and copy-only. (8–9) No new third-party requests or assets; existing account/API boundaries unchanged. (10–14) Native headings, definition lists, permission lists, labeled progress and native collapsed management disclosures; same confirmation and form controls; responsive one/two-column layout; focus treatment and 44px action targets; explicit text warnings and unavailable states. Automated synthetic rendering checks the default collapsed management state, expiry, quotas, unknowns and permission labels. Desktop/iPhone visual, real keyboard and assistive technology review remain pending. (15–16) No testimonials or claims of live listener presence; snapshot date fixed for epoch timestamps. (17–20) No changes to operator, rights, jurisdiction, integrations or grants. No personal data in fixtures, docs or public assets. Public directory, login and route access rules unchanged; signed-out route still gated by the existing Session wrapper. No database migration.

### 22 December 2026 — Directory tile priorities and Workout settings

Source reassessment of checks 1–20 for All Apps, the private Finglish launcher and the disabled Workout entry: existing privacy/terms, storage/consent, payment, fields/receivers, tracking/vendors, claims/rights/operator and legal boundaries are unchanged (1–9, 15–20 except fresh-count labeling). Finglish is displayed once in My apps only from an already-authorized Studio catalog; signed-out and nonmember renders remain excluded and the direct route and conversion function still independently enforce membership. Two equal mobile columns reflow to one for very narrow widths or increased root text size. Counts are shown as a small number only with a positive integer and recent successful check; the accessible text contains the exact count. Failed, stale, loading and offline checks remain labeled, not numeric (10–16). The existing account workout setting moves into collapsed settings, with explicit disable confirmation and corrected disabled-route guidance; no preference or saved workout is changed by the release. No added data, provider, grant, asset, route, storage or schema. Real signed-out, second-account, iPhone/zoom and physical keyboard/focus validation remains pending.

### December 22, 2026 — Finglish boundary review

The private tool exposes a Studio-authorized directory card in My apps after the existing encrypted catalog access succeeds. The direct route goes through the shared Google sign-in gate and exact return allowlist, then checks Studio membership. The shared privacy page adds a generic notice without exposing private input. The new edge function independently verifies JWT, membership and existing account AI quota before any paid call. No extra public data, badges, external scripts or storage on the directory/login pages; no changes to other apps’ data. Tests cover synthetic WAV bounds, unauthorized requests, quota denial, successful mocked text/audio conversion, account-keyed browser preferences, and return routing. Signed-out, second-account and device-specific behavior must still be checked on the deployed site; no real speech or paid vendor request was used for this review.


### 22 December 2026 — All Apps navigation disclosure (source review)

The directory's only header is the brand, signed-in/Studio-authorized Ask icon, and category/account disclosure; signed-out visitors retain visible sign-in and existing public categories. Category selection preserves search reset and scroll behavior. The account email and existing Sign out button are kept inside the disclosure, behind the same user guard. Review applies to All Apps (including guest and authenticated states) and the Ask launch surface; sign-in/redirects, deep links, static arcade/workout entry points and all destination app content are unchanged. No access, API, provider, cookie/storage, form submission, purchase, claims, operator details, legal terms, testimonial or asset-rights change was introduced (checks 1–9, 15–20 retain the existing review dispositions; no new collection or third-party request). Only the existing Ask launcher presentation changed; its authorization, composer, sharing, history and sending semantics remain unchanged. Source checks 10–14: native buttons, navigation landmark, named Ask/menu icons, disclosure state and visible active category, Escape/outside dismissal, focus return and minimum 44px targets; existing contrast palette. Verify actual mobile/desktop layout, zoom, focus traversal, screen-reader names, contrast and sign-out for accounts with and without Studio access in the preview. Full build and public/direct entry checks remain required; source inspection is not runtime or legal approval.


### 22 December 2026 — Reminders connection shortcut removal (source review)

The authenticated Reminders route no longer shows a connection-management footer or reads Studio membership to decide whether to show it. Connection Center remains available through All Apps → Admin, with the same sign-in and Studio eligibility checks for each credential type. The signed-out route gate, public directory, individual reminder reads/writes, account authorization, scopes, tokens, existing connections and data are unchanged. For the Reminders and Connection Center surfaces, reassessed checks 1–9 and 15–20: existing dispositions remain; no new data fields, storage, third-party calls, purchase, claims, assets or policy changes. Check 7 improves data minimization by eliminating the redundant membership lookup. Checks 10–14: one secondary link removed, existing labeled form/buttons and All Apps navigation unchanged; manual keyboard, screen reader and signed-in mobile preview verification remain. Full CI and production deployment checks remain required. No records or credentials deleted.


### 22 December 2026 — Large iPhone dashboard, workout prescription and direct app shortcuts

Affected surfaces: the existing private Scriptable dashboard and single/custom views, authorized Workout projection, widget installation page, and the existing signed-in Finglish and Shopping list entry links. Reassessed each surface for the 20 checks: (1–2) existing privacy/device snapshot disclosure and terms remain; the setup page identifies the two link-only shortcuts and the need to replace code; (3–4) unchanged token-bound Keychain cache, TTL, expiry and deletion, no new optional storage or tracking; (5) no transaction; (6–7) the same independently authorized workout scope now includes bounded sections of the already selected plan/cap/movement prescription (no raw notes, new data table, audio, message content, inferred values or changed scopes). Finglish and Shopping list are URL shortcuts only; no additional reads, microphone access or submissions from the widget. (8–9) no analytics, third-party request, paid call or executable code; same single bounded request and fixed origin; (10–14) native named stacks/deep links, readable workout-first layout with truthful empty/denied/stale states, no unsupported inline actions, custom selection order and single/small/medium views preserved; actual iOS rendering, text/contrast and accessibility still require device review. (15–18) no testimonials, health/accuracy guarantees, operator change or external artwork; (19–20) existing shared-device, snapshot retention and jurisdiction/security considerations remain, and only known local routes are supported. Sign-in, existing Studio checks, underlying reminder/counter data, widget scopes, token registration/revocation, and request/polling limits are unchanged. The latest Edge normalizer adds actual prescription lines to imported records without changing authentication; the layout accepts older detail and cached summary as a compatibility path. Existing public routes and destination forms unchanged. Tests use synthetic plans and mocked stack APIs; production function deployment and physical iPhone validation remain separate checks.


### 22 December 2026 — Additional mobile decluttering

All Apps, Arcade, Counters and Reminders: Checks 1–9 and 15–20 retain existing dispositions separately for each surface: no new data fields, storage, tracking, providers, transactions, claims, assets, operator or authorization changes. All Apps menu now also links to privacy/help; Arcade retains privacy/help in its catalog footer and on direct-play surfaces; Counters retains privacy access through the directory. Existing 34 game launch links, titles and controls remain. Counters retains label-only creation, history, copy and scoped records. Reminders keeps centralized Admin connection management, with existing data and owner scope; successful refresh metadata is secondary and degraded states remain visible. Checks 10–14: native disclosure and links, aligned 44px date controls, concise labels and accessible errors. Prior branch passed full CI and preview; reconciled branch must re-run CI, with physical iOS, keyboard and assistive technology testing still pending. No personal records used. The newer main directory, workout reservations and widget implementations are retained.

### 23 December 2026 — Workout date input mobile reflow

Affected surface: Today's Workout personal-plan form only. Source review of checks 1–9 and 15–20: no changes to existing notices, storage, consent, payments, fields, vendors, tracking, claims, rights, legal or authorization boundaries; the signed-out shell still hides personal options and redirects to login, and the existing private API and workout records are untouched. Checks 10–14: constrain the form track, label and controls; retain the native required and labeled date field, 48px minimum date-control height, existing focus outline, contrast and Save workout label. No new assets or interactive controls. Regression test covers the shrinkable layout rules and native input markup. Verify real iOS Safari date selection and zoom manually; no claim of device-level verification.

### 23 December 2026 — Arcade / Parking Practice

Scope: signed-out family play at `/games/parking`, `/games/parking/` and the existing `/games/` player and card. The legacy Arcade route and app directory still link to the catalog. Only the Parking card changes there. No new account surface, backend, change to another game, operator identification or geographic targeting. The renderer is loaded on opening Parking, never by the directory.

- 1 Observed · Existing direct Privacy and catalog help links remain. 2 Verify · Existing family-use terms still need operator review. 3 Observed · No cookies or web storage for the game. 4 Verify · No new tracking or consent purpose in the client. Host configuration remains a separate check.
- 5 N/A · Free, no transactions. 6 N/A · No forms, device permission prompts or submissions. 7 Observed · Control inputs, scores and audio settings are in memory, discarded on unloading play. 8 Verify · Local tests saw only same-origin requests. Provider logging is unverified. 9 Observed · Local player, Three.js bundle and screenshot. No third-party embeds or remote assets.
- 10 Verify · No time limit. Pause, reduced-motion overhead default, visible impact and parking cues, optional engine sound and plan fallback. Nonvisual navigation of obstacles and real-device zoom still need assessment. 11 Verify · Described canvas, live status, accessible controls and decorative card still. Check with screen readers. 12 Verify · White on dark panels and dark on mint, plus text and arrows. Check dynamic scene contrast and focus in sunlight. 13 Observed · Keyboard drive, restart, menu and player exit. 14 Observed · Separate labelled steering and pedal buttons, level picker, camera, pause and exit.
- 15 N/A · No testimonials. 16 Observed · Six playable challenges with deterministic clean routes in `tests/parking.test.js`. No driving certification or safety claims. 17 Action · Existing operator contact review is outstanding. 18 Observed · Original procedural models, textures, engine sound and in-game still. Three.js 0.180.0 under MIT with local license. 19 Verify · Existing children's privacy and jurisdiction questions remain with the operator. 20 Verify · Test real phones for thermal performance, gestures and WebGL loss. No personal media, AI calls, new public records or persistent leaderboard.

Local evidence: Node 24 regression tests and production build. Fresh Chromium profiles, direct and embedded play, desktop and touch emulation, portrait and landscape layouts. Checked driving, reversing, contact, retry, pause, switching views, cancellation, focus return and no-WebGL play. Physical iOS Safari, assistive technology and host-side settings were not tested.

### 23 December 2026 — Arcade island and café

Each column covers the signed-out family game, its original card still in the catalog, both direct URL forms, and the embedded same-origin player. The app directory, authentication, legacy redirect, backend and other game rules are unchanged.

| Check | Dino Egg Adventure | Guinea Pig Café |
|---|---|---|
| 1 Privacy | Observed · Standalone Privacy link and catalog footer | Observed · Same entry points |
| 2 Terms | Verify · Existing family-use terms | Verify · Existing family-use terms |
| 3 Storage | Observed · Session in memory only | Observed · Orders and stars in memory only |
| 4 Consent | Verify · No new tracking, hosting settings unverified | Verify · Same boundary |
| 5 Refunds | N/A · Free play | N/A · Fictional orders without transactions |
| 6 Forms | N/A · No forms or permissions | N/A · No forms or permissions |
| 7 Minimization | Observed · Movement and scores discarded on unload | Observed · Same, no guest input |
| 8 Tracking | Verify · Local requests only, review host logs separately | Verify · Local requests only, review host logs separately |
| 9 Embeds | Observed · Local renderer and map fallback | Observed · Same-origin player and renderer |
| 10 Access | Verify · Untimed finish, pause, map with reduced motion, optional chimes. Check nonvisual routes | Verify · No timeout for orders. Check nonvisual navigation and phone zoom |
| 11 Alternatives | Verify · Described canvas and goal, decorative still. Test screen reader | Verify · Live order text and labels. Test screen reader |
| 12 Contrast | Verify · Dark panels with white type, outlined marker. Check moving backgrounds | Verify · Dark panels with white type, text and distance cues. Check sunlight |
| 13 Keys | Observed · Keyboard movement, jump, camera, pause and map | Observed · Same with pickup and serving |
| 14 Labels | Observed · Jump, menu, exit and direction names | Observed · Action switches from pickup to serve |
| 15 Reviews | N/A · No testimonials | N/A · No testimonials |
| 16 Claims | Observed · Eight simulated routes tested | Observed · Three shifts and wrong orders tested |
| 17 Operator | Action · Existing contact review remains | Action · Same operator review |
| 18 Rights | Observed · Original procedural art, game capture and oscillator audio. Existing Three.js MIT license under parking | Observed · Same sources, fictional characters |
| 19 Jurisdiction | Verify · Children's privacy and jurisdiction remain with operator | Verify · Same audience and limitations |
| 20 Other | Verify · No personal assets or leaderboard. Check physical devices and GPU loss | Verify · No AI, chat or uploads. Check low-power phones and mobile gestures |

Local checks used Chromium with touch emulation and software WebGL, including direct play and the embedded player with the 3D module blocked. Physical iOS, assistive technology and provider settings remain unverified.

### 23 December 2026 — Arcade courts, courses and tabletop

The following review applies separately to Parking Practice, Court Basketball, Sailing Regatta, Chess and Checkers. Each is still signed out at its direct and embedded URLs. Their differences are recorded below. All Apps changes the count only. Privacy & help adds an explanation of optional matches. For both of those surfaces the 20 existing checks otherwise stand. No other account or game routes changed.

- 1 Observed · Standalone links and Arcade help open the family notice. 2 Verify · Retain operator review of age and service terms. 3 Observed · These games keep scores and game state in memory, without app cookies or browser storage. 4 Verify · No optional tracker added. Verify host and relay logging.
- 5 N/A · No charge, prize or purchase. 6 Observed · No uploads, names, account details, free text or chat. The invite field is read-only. 7 Observed · Only an explicit create or join action loads the relay. The fragment is removed before joining. 8 Verify · Fresh local browser runs had no off-site traffic before opting in. Supabase can see network metadata, room digests and encrypted packets. Confirm vendor retention. 9 Observed · Local game frames, code, art and sound. No remote embed.
- 10 Verify · Test gestures, reduced motion, text enlargement and screen readers on physical devices. 11 Verify · Native controls, named canvases or a 64-button board and live state text. Full nonvisual play, particularly navigation and shot timing, needs more work. 12 Verify · Dark panels, text and shape cues. Check dynamic highlights and bright scenes in sunlight. 13 Observed · Keyboard and touch paths exercised locally. 14 Observed · Labelled controls, restart and return to catalog.
- 15 N/A · No reviews. 16 Observed · Catalog count and rules tested. No skill or safety guarantees. 17 Action · Existing operator contact check remains. 18 Observed · Procedural original models, textures, sound and local game screenshots. Three.js MIT and chess.js BSD license files shipped. Realtime uses the existing Supabase SDK family. 19 Verify · Review children's privacy, applicable jurisdictions and service-provider practices before wider rollout. 20 Verify · No persistent score service, player discovery or messaging. Invitation holders can read the game and the first guest takes the second seat. Keep links private. Test physical phones and live relay configuration separately.

### 24 December 2026 — Shared app styling

Affected surfaces: All Apps, Google sign-in, Privacy & help, retired Storybooks URL, Today's Workout shell, and the signed-in app chrome for Family Goals, Library Tracker, Counters, Benefits Hub, Reminders, Rental Brain, Finglish, Piano Coach, Shopping list, iPhone widgets, Connection center, Family Storybooks and My Studio. Little Wins Arcade and individual games were left on their existing styles. Each affected surface was reassessed against the 20 checks: (1–2) no new collection, notice or terms; (3–4) no new storage or consent purpose; (5) no sale; (6–7) no new fields, permissions or recipients; (8–9) no analytics or new vendors; local fonts unchanged; (10–14) shared 44px controls, visible focus, reduced-motion press styles, existing labels and native controls; physical keyboard, zoom and screen-reader checks remain; (15–16) no reviews or new claims; (17–20) existing operator, rights, jurisdiction and security follow-ups remain. No personal data was added to the review or static assets.

Local evidence and remaining checks per title

- Parking Practice · Continuous wheel steering, hub drag, automatic return, simultaneous accelerator and cancellation. Tested both directions, reset, pause, level selection and exit in a touch-emulated player. Check grip and finger reach on hardware.
- Court Basketball · Five spots, swipe or hold, visible release advice and keyboard control. Deterministic makes, misses, rim, glass and floor contact at three frame rates. Check timing under mobile load.
- Sailing Regatta · Steer through marked gates on three completable routes, with an alternate plan view. Verify wind and steering cues without color and with assistive technology.
- Chess · Rules engine handles king safety, castling, en passant, promotion, draw and mate. Two browser contexts completed a match via a synthetic WebSocket relay. Tested rejection of a third guest and recovery after a dropped move.
- Checkers · Capture priority, multiple jumps, crowning, win and turn logic under test. Checked synchronized captures and leaving via a synthetic relay. Both board games remain local by default. Each invitation uses a random key, AES-GCM, bounded heartbeats, no saved game record and a 90-minute lifetime. The relay does not authenticate a person's identity.

### 24 December 2026 — Shared game styling

Affected surfaces: Little Wins Arcade catalog, the full-screen player, and all 35 game titles, including direct `/games/…` URLs and the embedded player. All Apps, Dice Roller, sign-in, private apps, Workout and Privacy keep the Phase 1 app stylesheet. Each Arcade surface was reassessed against the 20 checks: (1–2) no new collection, notice or terms; (3–4) no new storage or consent purpose; (5) no sale; (6–7) no new fields, permissions or recipients; (8–9) no analytics or new vendors; local system fonts unchanged; (10–14) shared 44px game controls, visible focus, reduced-motion press styles, existing labels and native controls; physical keyboard, zoom and screen-reader checks remain; (15–16) no reviews or new claims; (17–20) existing operator, rights, jurisdiction and security follow-ups remain. Unused generic mascot files with no remaining references were removed. No personal data was added to the review or static assets.

### 24 December 2026 — Dice Roller

Affected surfaces: All Apps, Privacy & help, and the new signed-out Dice Roller at `/dice` and `/dice/`. Arcade, sign-in, private apps and other public files are unchanged except the directory card and privacy mention. Reassessed checks 1–20 for Dice Roller in the new table column. All Apps gains a public card and search hit; its existing signed-out search, grouping and help links otherwise stand. Privacy & help now names Dice Roller and states that rolls stay in the open page. Dice Roller needs no account, writes no browser storage, makes no vendor call and keeps history only until Clear or leave. Device, screen-reader and host-log checks remain open. No personal data was used.

### 24 December 2026 — Dice Roller layout polish

Affected surface: signed-out Dice Roller at `/dice`. All Apps, Privacy & help, Arcade and private apps are unchanged. Reassessed checks 1–20 for Dice Roller: (1–9, 15–20) same public, in-memory, no-account boundary; (10–14) large Roll dice control sits with the tray at the top, count and die-type settings move below history, default remains 1 die and d6, shared header/panels/buttons retained. Device and screen-reader checks remain open. No personal data was used.

### 24 December 2026 — Connection Center limited to My Studio

Affected surfaces: All Apps, Google sign-in, Privacy & help, the signed-in Connection Center route at `/admin/connections` (legacy `/studio/connections` and `/admin/token-generator` still redirect there), iPhone widget setup, signed-in Ask dialogs that link to Connection Center, and My Studio. Arcade, Dice Roller, Reminders list, and other private apps keep their existing entry points. Signed-out `/admin/connections` still goes to login. After sign-in, the page now checks Studio membership before rendering pairing, inventory or revoke controls; a nonmember sees the existing unavailable-account status. The directory card and Admin category appear only from the authorized Studio catalog. Privacy & help now names My Studio → Connection center. Pairing forms are unchanged. Server-side `agent_account`, workout/reminders sync, and workout reserve/log workers now require Studio membership; revoking `studio_access` deletes that owner's worker, widget and add-only connections. Apply `supabase/migrations/20261224220000_studio_connection_center_gate.sql` to production Supabase; a web deploy alone does not activate the RPC gate.

Reassessed checks 1–20 separately for each affected surface:

- All Apps: (1–2) directory help and terms unchanged; (3–4) no new storage; (5) no sale; (6) search still local; (7) Connection Center is omitted unless the existing Studio catalog check succeeds, matching Finglish/Studio card minimization; failed Studio checks still hide the catalog; (8–9) no analytics or vendors; (10–14) Admin filter removed, My Studio filter remains Studio-gated, existing card geometry and labels; device/keyboard review pending; (15–16) no reviews or new claims; (17–20) operator, rights, jurisdiction and security follow-ups remain.
- Google sign-in: (1–2) existing Connection Center sign-in copy; (3–4) existing return-path session only; (5) no sale; (6–7) no new fields; destination allowlist unchanged; (8–9) Google/Supabase only on request; (10–14) existing labels; (15–20) prior dispositions remain. After return, membership is checked on the destination page.
- Privacy & help: (1) notice now points widget and add-only management to My Studio → Connection center; purposes and recipients unchanged; (2) terms unchanged; (3–4) no new storage; (5) no sale; (6–9) no forms, tracking or embeds; (10–14) same static page; (15–20) prior dispositions remain.
- Connection Center: (1–2) existing pairing notice; (3–4) generated token still memory-only for two minutes; (5) no sale; (6–7) pairing forms render only after Studio membership; `agent_account` rejects non-Studio and non-Google sessions; worker inventory is no longer shown to signed-in nonmembers on this page; (8–9) no new vendors; (10–14) unavailable/error/retry states reuse existing Studio tool copy and controls; (15–20) no new claims, assets or grants. Production must apply the Studio connection gate migration.
- iPhone widgets: (1) setup copy now names My Studio → Connection center; (2–9) existing Studio gate, token and Scriptable flow; (10–14) same labeled setup steps; (15–20) prior dispositions remain.
- Ask dialogs: (1–9) existing Studio-only Ask launch; pairing link still opens `/admin/connections#worker`; (10–14) link label now says Connection Center; (15–20) unchanged.
- My Studio: (1–9) Connection Center is an additional authorized catalog card; no new package or key handling; (10–14) shared card pattern; (15–20) membership remains administrator-granted.

Signed-out directory, login redirect, second-account isolation, physical keyboard and screen-reader checks remain for preview. No personal data was used.

### 24 December 2026 — Workout skip-marking and Muse auto-log contract

Affected app: Today's Workout (`/workout/`), Studio-gated Reserve and Log tabs, signed-out static shell, and the paired Muse workout worker. Other apps, Arcade, Dice Roller, directory cards and the privacy page are unchanged. Signed-out `/workout/` still shows only the generic shell and does not expose reservation, skip or result rows.

Reassessed checks 1–20 for Today's Workout: (1–2) no new notice purpose or terms; skip is an account action on an existing reservation; (3–4) existing sign-in session only, no new browser storage or optional tracker; (5) no payment; (6) one-tap Skip this day / Undo skip, no PIN or extra screen; late-cancel still allows skip and shows “too late to withdraw”; (7) skip keeps the owner reservation row, adds skip/withdraw/auto-log flags only, Studio + Google checks on skip RPCs, Muse read is pairing-token + Studio owner + existing request meter; (8–9) no analytics or new vendors; PushPress remains Muse-side, not an in-app embed; (10–14) skip/undo controls use shared 44px squishy app buttons, visible labels, reduced-motion press override, text status not color alone; device and screen-reader checks remain; (15–16) no reviews; no claim that Muse has already withdrawn or auto-logged until the worker reports it; (17–20) existing operator, rights, jurisdiction and health-data review remain; production must apply `20261224220000_studio_connection_center_gate.sql` and then `20261224230000_workout_skip_autolog.sql` separately from the web build. No personal workout records were added to this review.

### 24 December 2026 — School Week board and School navigation removal

Affected surfaces: All Apps directory (signed-out `/parent/school` now lands here), Google sign-in return paths, Family Goals including `/goals` and parent chrome, and the retired `/parent/school` URL. Reminders at `/parent/reminders`, including the All Apps card and Family Goals parent link, stays in place. Dice Roller, Arcade, Privacy & help, Rental Brain, widgets, pairing and other private apps keep their previous routes. Reassessed all 20 checks separately for All Apps, Google sign-in, Family Goals and Reminders:

1. Privacy policy — Observed · Shared notice still covers sign-in and stored family/reminder records. The School Week form is gone, so the app no longer collects new school-board titles from the UI. Existing `school_items` rows, if any, remain under owner RLS until a later deletion decision. Reminders collection is unchanged.
2. Terms and conditions — Verify · Existing family-account and age review remains. No new terms.
3. Cookie policy — Observed · No new browser storage. Family Goals no longer loads school items into the in-memory snapshot. Reminders still uses the existing account session only.
4. Cookie consent — Verify · No new optional tracker. Host settings remain a separate check.
5. Refund policy — N/A · No sale.
6. Form consent — Observed · School Week add/edit/delete controls are removed. Reminders keeps its existing signed-in form. Directory search remains local.
7. Only necessary data — Observed · Family Goals no longer reads or writes `school_items`. Owner RLS on that table is unchanged. Reminders data access, directory card and parent link are unchanged.
8. Analytics tracking — Verify · No new analytics in source. Host logs remain unverified.
9. Third-party embeds — Observed · No new vendors or embeds.
10. Accessibility — Verify · Parent navigation no longer includes School; remaining links, including Reminders, stay labeled. Device and screen-reader checks remain.
11. Alt text — Observed · The removed School nav icon was decorative beside its text label. The Reminders card and nav icon remain decorative beside text.
12. Color contrast — Verify · Remaining directory and parent nav use existing styles. Rendered contrast still needs a device check.
13. Keyboard-friendly forms — Observed · Remaining Family Goals links and parent nav items, including Reminders, stay native. School Week form is gone.
14. Clear button labels — Observed · Remaining directory and parent labels name their destinations. The School label is no longer in those nav surfaces. Reminders labels stay.
15. Remove fake reviews — N/A · No reviews.
16. Unsupported claims — Observed · README no longer describes the School Week board. The directory still lists Reminders with its existing description.
17. Business details — Action · Existing operator/contact review remains.
18. Image copyright — N/A · No new assets.
19. Applicable local laws — Verify · Child privacy and jurisdiction review remains, including leftover school-board records.
20. Other legal risks — Observed · Signed-out `/parent/school` falls through to All Apps. `/parent/reminders` remains a signed-in deep link from the directory and parent navigation. No migration was added; draft PRs 11 and 17 were left untouched.

Signed-out `/parent/school` falls through to All Apps. Signed-out `/parent/reminders` still requires the existing login gate. Physical devices, assistive technology and hosted account checks remain open. No personal data was used.

### 24 December 2026 — Shared Pacific day, polling recovery and reward IDs

Affected surfaces: Family Goals (`/goals` and child/parent routes), Counters, Library Tracker, Benefits Hub, All Apps directory counts, Google sign-in session restore, and signed-in Reminders/Ask inbox polling. Arcade, Dice Roller, Privacy & help, Workout shell and public static files are unchanged. Reminders “Waiting on you” / attention-column behavior was left untouched. School Week remains retired.

Reassessed checks 1–20 separately for each affected surface:
- Family Goals: (1–9, 15–20) still sign-in required; no new fields, vendors, storage or public records. Calendar “today” now uses the shared `America/Los_Angeles` helper so evening dates match Counters, Library and Benefits. Local reward IDs now match the existing server upsert IDs. Fresh `schema.sql` includes `goal_logs.status`. (10–14) no layout or control changes.
- Counters, Library Tracker, Benefits Hub: (1–9, 15–20) already used Pacific date-only keys; they now call the shared helper. No new collection, badges rules or public exposure. Directory Library/Benefits counts continue to use that same day. (10–14) no UI change.
- All Apps and Google sign-in: (1–9) signed-out directory still does not read private counts. After a 401 poll halt, a same-user token refresh may retry; a persistent 403/42501 halt stays until sign-out and a later sign-in. Signed-out visitors still do not poll. No new cookies or vendors. (10–14) existing retry/status text remains. (15–20) prior operator and jurisdiction items remain open.
- Reminders and Ask inbox: polling recovery only; reminder list semantics and attention labels were not changed.

No personal data was added to this record. Device timezone checks used synthetic instants in unit tests; live evening use on a non-Pacific phone remains a human check.
### 24 December 2026 — Dice Roller tabletop redesign

Affected surfaces: signed-out Dice Roller at `/dice`, the All Apps directory card, and the Privacy & help Dice Roller notice. Arcade, sign-in and private apps are unchanged. Reassessed checks 1–20 for Dice Roller: (1, 3, 7, 20) rolls stay in page memory as a running average rather than a history list; leaving or Reset discards them; privacy text no longer mentions Clear history; (2, 4–6, 8–9, 15–19) same public, no-account, no-sale, no-tracker boundary, with optional device vibration on roll; (10–14) single-viewport tray, Roll, hold, all-held guard, 44px setup pills, Space shortcut and reduced-motion instant results. Device and screen-reader checks remain open. No personal data was used.

### 24 December 2026 — Dice Roller review fixes

Affected surface: signed-out Dice Roller at `/dice`. All Apps, Privacy & help, Arcade and private apps are unchanged except a shared Button ref used only by Dice Roller. Reassessed checks 1–20 for Dice Roller: (1–9, 15–20) same public in-memory boundary; (10–14) Release all stays on one line and stacks below 640px, Privacy link keeps a 44px target, dice stay mounted during a toss so keyboard focus is not dropped, and Reset returns focus to Roll. Device and screen-reader checks remain open. No personal data was used.

### 24 December 2026 — Phase 1 and Phase 2 UI polish

Affected surfaces: Google sign-in, Privacy & help, retired Storybooks URL, Today's Workout shell, Dice Roller, Family Goals parent tools, Rental Brain reminder checks, Ask panel press styles, Little Wins Arcade catalog, and the four, parking, snake, orbit, lander, adventure, heroes and math titles. Each affected surface was reassessed against the 20 checks: (1–2) no new collection, notice or terms; (3–4) no new storage or consent purpose; (5) no sale; (6–7) no new fields, permissions or recipients; (8–9) no analytics or new vendors; Workout now loads the shared back bar from `/back-bar.css` instead of a games stylesheet; (10–14) static pages set `app-static` so shared reduced-motion rules apply, leftover press transforms reset, parent, rental, login privacy and game privacy targets meet 44px, Four in a Row droppers use the shared press style, parking’s direct exit matches the shared yellow ×, privacy header matches the apps shell and On this page links meet 44px, Court Basketball and Chess direct-URL actions clear the Privacy chip, decorative game motion is gated, hero focus rings stay visible, math scrolling uses instant jumps under reduced motion, and adventure titles label the reduced-motion 2D map; physical keyboard, zoom and screen-reader checks remain; (15–16) no reviews or new claims; (17–20) existing operator, rights, jurisdiction and security follow-ups remain. Unused `loop.js` was removed because every animated title already paused its own frames. No personal data was added to the review or static assets.

### 25 December 2026 — Splendor host sheet, mobile targets and table framing

Affected surfaces: signed-out Little Wins Arcade catalog and `/games/splendor/`, including the setup sheet, optional room-code dialog, table HUD and shared game chrome. Other Arcade titles keep their existing fit-to-screen scaling. Dice Roller, All Apps, Privacy & help, sign-in and private apps are unchanged. Reassessed checks 1–20 for Arcade/Splendor: (1–9, 15–20) local play stays on-device; the optional encrypted relay still loads only after Create or Join; no new fields, vendors, storage, analytics or claims; (10–14) setup buttons, selects and inputs stay at least 44px on 390×844 and 360×740 by scrolling the unscaled setup sheet, host Start match closes the Room dialog, reserved-count text no longer clips mid-word, dock gem and action buttons use the shared press style with reduced-motion reset, the 360×740 Menu button clears the score line, and portrait table/hand cameras keep nobles below the player chips with gems clear of the dock. Keyboard inspect, discard, noble choice, physical devices and screen readers remain unverified. No personal data was used.

### 26 December 2026 — Reminders single list, drag order, subtasks; sticky top bar (source review)

Affected: signed-in Reminders and every React app using the shared `AppHeader`/`.entry-bar` (now sticky with a solid background so content no longer fades under the top bar). Reminders is one list — active in manual drag order, completed grayed at the bottom with in-place Undo, indented collapsible subtasks, add form below the list, refresh as a top-right icon, no section titles or refresh-status disclosure. Reassessed checks 1–20 for Reminders and the shared shell: sign-in/RLS/owner scope unchanged; new nullable `parent_slug`/`sort_order` columns with column grants in migration `20261226160000_reminders_order_subtasks.sql` (page falls back to prior columns until applied, so deploy order is safe); no new data recipients, storage, trackers, claims or public surfaces; signed-out routes unchanged. Checks 10–14: labeled drag/complete/undo/expand/refresh controls, Undo never wraps, drag is pointer-based with touch-action none; physical iPhone drag, keyboard reorder alternative, screen-reader and large-text verification remain outstanding. No personal records in code, tests or this record.

### 26 December 2026 — Reminders phone rows and drag polish (source review)

Affected: signed-in Reminders only. Phone rows now put the description full-width on top with grip/check/+ Subtask underneath; drag lifts the row with a shadow following the pointer while siblings slide to open a gap, scoped by section+parent and clamped at boundaries, with pointercancel/Escape cancel, changed-rows-only persistence that reverts and surfaces errors, keyboard ArrowUp/Down reorder, and pre-migration fallback narrowed to missing-column errors only. Reassessed checks 1–20: no new data, fields, recipients, storage, trackers, claims or public surfaces; sign-in/RLS unchanged; checks 10–14 improved (44px grip/toggle targets, keyboard alternative, reduced-motion rule); physical iPhone drag feel and screen-reader verification remain outstanding. No personal records added.

### 2026-12-26 · Studio builder access

All Apps and Google sign-in retain their public routes and prior 20-check findings. No public card, static package, game, vendor, analytics, cookie, payment or OAuth return-path change. Connection center checks Google Studio access before rendering. The owner-only form uses an existing verified email, explicit package selection and confirmation. No invitation email is sent. Builder membership permits account-scoped agents, MCP and widget setup. The shared workout feed and class schedule are visible to members. Only the owner can pair gym publishers.

Private Studio numbered routes load a separate encrypted copy for each grant. The classic collection and unselected files stay outside the builder catalog. Synthetic database checks cover denial, copy isolation, replacement, worker limits and revocation. Revocation removes copies and paired credentials, including worker inboxes. Downloaded content can persist. Review each package for embedded personal data, rights and external requests before sharing. Verify real-device keyboard, zoom, screen reader, storage-dependent sandbox behavior, large uploads and two-account sign-out on a preview with approved test data. Do not assume repository access is included.

### 26 December 2026 — All apps directory ordering (source review)

Affected: All apps directory. Reminders now sits immediately after Today's Workout in My apps with a teal bell distinct from the workout peach; Piano Coach, Kids and Family Meal Planner and Family OS group into My apps · Parent & family instead of My Studio. Reassessed checks 1–20: grouping only — those apps still appear solely from the already-authorized Studio catalog, links and server gating unchanged, nothing new in signed-out renders or the public bundle; no new data, recipients, storage, trackers or claims. No personal records added.

### 2026-12-26 · Directory, Benefits Hub and managed connections

All Apps retains its single privacy footer and the existing public launch order. Kids Apps, Family Apps and My Studio use the same membership checks. Only authorized users see the Admin links. Benefits Hub uses generic sign-in text, owner-only Studio discovery, a route gate before loading, and restrictive Super admin policies in addition to account isolation. No existing records are deleted or moved.

The private Connection Center separates Super admin configuration from recipient setup. Assignments are per account, expire after seven days and can be activated once. Only fingerprints are registered. Existing app scopes, data ownership and service quotas remain in force. No public forms, static game changes, new vendor, tracking, pricing or browser storage. Prior public checklist findings continue to apply. Verify real accounts, assistive technology, mobile clipboard and device pairings before wider rollout.

### 2026-12-26 · Directory and Mira

All Apps and sign-in retain their prior checks 1–20. Observed in source: no new anonymous card, media, tracking, provider request or public form. The directory owner catalog gates both entry points. Direct /studio/mira requires login and owner verification. The anonymous session endpoint returned 401. Games and static apps unchanged. Verify clean-browser redirects and role transitions on deployment.

Mira is a private adult owner pilot. 1 Verify provider retention and deletion before expansion, privacy link shown. 2 Verify provider terms for broader use. 3 Observed visitor ID disabled, no local transcript storage. 4 Observed no new optional cookies in app code. 5 N/A no user purchase, owner credit cost shown. 6 Observed explicit Start and opt-in app selection. 7 Observed microphone, pseudonymous account ID and selected limited results, camera disabled. 8 Observed no new analytics. 9 Observed SDK loaded on Start only. 10 Verify captions, keyboard, screen reader and zoom on devices. 11 Observed labeled close and text controls. 12 Verify contrast in device themes. 13 Verify native dialog focus return and Escape. 14 Observed named start, mute and end. 15 N/A no endorsements. 16 Verify rate if provider pricing changes. 17 N/A no new commercial offering. 18 Observed provider video displayed uncropped. 19 Verify region and age eligibility before expansion. 20 Verify provider processing and user-entered sensitive data risks. No child access intended. Reassess before adding scopes or accounts.

## Connection Center weekly reports · 2026-12-27

Private Super admin disclosure on the existing route. No new public entry, redirect, vendor, tracking script or change to underlying apps. Signed-out route still requires login. Builders see ManagedConnections. Database tests deny anonymous and builder calls. Only counts cross the permission boundary.

- 1–2 Verify existing notice and terms cover aggregate operational reporting before expanding use.
- 3–6 N/A no new storage, cookies, purchases or submissions.
- 7–8 Observed fixed count queries over existing records with no event collection, content, identifiers in results or persistent snapshots. Small counts may reveal activity. Keep owner-only.
- 9 N/A no embeds. 10–14 Observed native controls, text labels, decorative icons hidden, table headers and visible focus styling. Verify real devices, keyboard, zoom and contrast in the deployed shell.
- 15 N/A no endorsements. 16 Observed limitations on mutable records and shared accounts disclosed.
- 17–18 N/A no change to operator or external assets. 19–20 Verify audience and privacy obligations before broader release. No child-level breakdown. Recheck signed-out deep links and account switching in deployment.

### Daybook · 2026-12-27

**2026-12-29 opening and color review.** Rechecked the 20 rows below for the directory and Daybook. Only presentation and loading changed. The local signed-out hash route exposed no launcher or dialog. Synthetic Chromium checks at 320, 390 and 1200 px verified delayed opening, cancellation, partial results, access failure and retry, and draft retention on refresh. Next 7 days and Later retain text labels alongside distinct blue and green backgrounds. Existing data flows and open verification items remain unchanged.

**2026-12-29 briefing review.** Rechecked all 20 rows below for each surface above. The owner dialog now groups existing entries and moves capture below the list. No change to data sources, permissions, storage, destinations or public assets containing data. For checks 10–14 and 16, synthetic Chromium checks covered 320, 390 and 1200 px widths, long titles, keyboard disclosure, labeled priorities, mutually exclusive counts, a missing source and returning from review. The empty state was checked at 360 px. Signed-out /apps/#daybook showed neither launcher nor dialog in the local build. Verify VoiceOver and live account behavior separately. Other findings stand.

All apps and the shared header link to an adult Studio owner dialog. The hash contains no personal inputs. The following findings apply separately to each listed surface. Signed-out directory hash entry did not mount the dialog in Chromium. No new public route, static data, billing or provider. Existing operator and jurisdiction questions remain open.

| Surface | Purpose and boundary |
|---|---|---|
| Directory and Daybook | Owner catalog launcher, role recheck, temporary local review and receipts. Generic code is public. |
| Reminders | Active titles, dates and update times. Confirmed new top-level tasks only. Waiting is inferred from explicit wording. |
| Shopping | Unchecked titles and confirmed additions. No image or AI processing. |
| Rental Brain | Open reminders, addresses and lease dates. Explicit property selection for reminder, expense or maintenance. No tenant fields. |
| Library | Read only, tracked titles and loan or pickup deadlines. No external sync. |
| Benefits | Read only, task titles, priorities and dates. No payroll records. |
| Workout | Enabled only, personal plan first, then gym feed or protected fallback. No logging. |
| Counters | Owner navigation only. No reads of counts or writes. |

| Check | Daybook change on each surface above |
|---|---|---|
|1 Privacy|Verify existing notice covers combined owner view and underlying retention.|
|2 Terms|Observed same account and destination rules.|
|3 Storage|Observed memory only for drafts and receipts, existing auth session.|
|4 Consent|N/A no added storage or tracking.|
|5 Refunds|N/A no new transaction.|
|6 Form|Observed editable preview before explicit save. Keyboard dictation belongs to the OS.|
|7 Minimization|Observed scoped fields above, existing Supabase RLS, deletion in destination apps. Verify deployed grants.|
|8 Tracking|Observed no new telemetry. Verify host logs.|
|9 Embeds|N/A no embeds or new services.|
|10 Accessibility|Observed no horizontal overflow at 320, 390 and 1200 CSS pixels in synthetic Chromium briefing. Verify iOS and screen reader.|
|11 Alternatives|Observed decorative icons hidden and icon controls named.|
|12 Contrast|Observed dark text on light surfaces. Verify device overrides.|
|13 Keyboard|Observed native controls and Escape dismissal. Verify full assistive navigation.|
|14 Labels|Observed Review and Confirm all. Mock failure left unconfirmed rows for retry.|
|15 Endorsements|N/A none.|
|16 Claims|Observed checked time and missing sources. Duplicate check is best effort, separate writes can race.|
|17 Operator|Verify existing site contact, no new identity.|
|18 Rights|Observed existing Lucide icons and original text.|
|19 Jurisdiction|Verify existing applicability before broader release.|
|20 Other|Verify production account isolation. No background agent, no automatic submissions or financial transfers.|

## Usage Reports, directory and Connection Center · 2026-12-27

Usage Reports now has a standalone /admin/usage route. All Apps offers it only in the owner’s Admin menu. Connection Center no longer imports or loads reports. For each of these three surfaces the following review applies to this navigation change.

1. Verify existing privacy notice covers aggregate reporting.
2. N/A no terms change.
3. N/A no new storage.
4. N/A no new cookies or consent flows.
5. N/A no purchases.
6. N/A no new submissions.
7. Observed existing owner-only aggregate RPC unchanged. No data in links.
8. Observed no new tracking or signed-out report requests.
9. N/A no new embeds.
10. Verify reflow and screen reader output on devices.
11. Observed decorative menu icon hidden from assistive technology.
12. Verify contrast in device themes.
13. Observed native menu link and report controls. Verify focus after navigation.
14. Observed named Usage Reports link and All apps return.
15. N/A no endorsements.
16. Observed historical limitations retained on report page.
17. N/A no business changes.
18. Observed existing icon library.
19. Verify privacy obligations before expanding access.
20. Observed exact login return path, Session and OwnerOnly guards plus database check. Verify live signed-out and account-switch flows.

### 2026-12-27 · Mira lookup repair

Reviewed checks 1–20 for Mira and the directory launcher. No public surface, vendor, permission, pricing or storage changes. Observed authenticated column checks on the four app reads and existing ownership policies. The owner and selection checks stay in place. UI reports per-app outcomes in memory through call end without displaying error payloads. Verify live screen reader announcements and owner calls. Earlier pilot limitations remain.

### 27 December 2026 — Plush Claw

All Apps retains its 20 directory findings. Only the Arcade count changes to 26 visible cards. Arcade and Plush Claw inherit the Arcade column for the catalog, embedded player and direct game paths with and without the trailing slash.

- 1–4 and 6–9. No new account, form, tracking, storage, permission, embed provider or service. Pointer positions, keystrokes and toy state stay in the page until restart or exit. Hosting and notice checks remain open as above. 5 and 15 are inapplicable to free play without offers or reviews.
- 10–14. Untimed play, pause, arrow keys, joystick, drop button, text directions and live status. The card image is decorative. Verify assistive technology, physical phone controls, zoom and contrast on devices. Nonvisual navigation still needs evaluation.
- 16–20. Count checked against the catalog. Original procedural toys and cabinet use the existing local Three.js dependency. No uploads, outward links, personal assets, user content or new data flows. Retain existing operator checks.

### 27 December 2026 — Plush Claw pile and contact update

Public Arcade catalog, embedded game and direct `/games/claw/` and `/games/claw` remain free and account-free. The catalog and directory are unchanged; the game still uses its local static files and existing Three.js renderer.

- 1–4: Verify existing privacy, terms and cookie notices remain accessible via the shared Arcade navigation. Observed no new data collection, storage or consent inputs.
- 5–6: N/A. No transactions or submission forms; joystick and keys are local game controls.
- 7–9: Observed no new fields, permissions, network calls, vendors, analytics, embeds or additional dependencies in changed code. Game state resets on exit/restart. Verify existing host logging and signed-out network behavior.
- 10–11: Observed existing keyboard and joystick controls, pause, restart and live phase status remain; canvas description now identifies the pile; fallback remains playable. Removed positional success hints for fair play. Nonvisual spatial play and physical-phone/zoom checks remain open.
- 12–14: Observed HUD text and control colors/labels unchanged, with no success state dependent on color. Existing native buttons and keyboard bindings retained. Verify device contrast, focus, and touch interactions.
- 15: N/A no reviews or endorsements.
- 16: Observed count derived from simulation; seeded tests cover stack support, replay, successful release, misses, slip and all prizes collected. Simulation is approximate, not a full fabric deformation solver.
- 17: Verify existing operator contact; no business details changed.
- 18: Observed original toy geometry and existing assets/dependency unchanged.
- 19–20: No new jurisdictional or data flow changes. Existing children’s privacy and operator review obligations remain; no personal data, payments or chance-based purchases added.

### 27 December 2026 — Plush Claw physical hinges and orbit camera

Affected public surface: Arcade direct and embedded `/games/claw/` (including no-trailing-slash rewrite). No directory, authentication, user-data or catalog-count change. New local dependency Cannon ES 0.20.0 (MIT; pinned lockfile and local license). Original procedural artwork; no uploads or outside assets.

1. **Privacy:** Observed no new collection, account, form or telemetry; existing policy and operator review remain open.
2. **Terms:** Observed free local play; no changed terms or acceptance.
3. **Cookies:** Observed no new cookies, browser storage or persistence.
4. **Consent:** N/A no new cookies/consent mechanisms.
5. **Refund:** N/A no money, purchases or paid attempts.
6. **Forms:** N/A no submission forms or permissions.
7. **Minimization:** Observed pointer, camera and physical state stay in memory, reset on exit/restart.
8. **Tracking:** Observed no new tracking or network telemetry; verify existing host settings.
9. **Embeds:** Observed no outside services; engine and renderer bundled locally.
10. **Accessibility:** Observed camera buttons, keyboard Q/E/R, mouse drag, touch/pinch, arrows and pause; plan view shares simulation. Verify assistive technology, physical iOS/Android devices and nonvisual spatial play.
11. **Alt:** Observed named canvas, camera group and controls; no decorative image altered without alt treatment.
12. **Contrast:** Observed high-contrast light text on dark controls, focus outline; verify physical-device themes.
13. **Keyboard:** Observed arrows aim relative to camera, Q/E orbit, R reset, Space drop, P pause; native camera buttons retained.
14. **Button labels:** Observed named camera, restart, pause, drop and exit.
15. **Reviews:** N/A no endorsements.
16. **Claims:** Observed bounded fixed-step motorized hinge and sphere collision regression tests, physical chute, successful capture and slips. Approximate rigid plush volumes and inward compression, not an exact soft-body solver.
17. **Business details:** Verify existing operator contact; unchanged.
18. **Rights:** Observed original procedural meshes/textures and existing Three.js dependency; added MIT engine license.
19. **Local laws:** Verify existing operator and children's privacy obligations; no targeting or new data flows.
20. **Other:** Observed no personal assets, AI, payments, random purchase or new public data; device and legal operator review remains open.

Local verification: Chromium WebGL rendered the cabinet at desktop, 390×844 portrait and 844×390 landscape sizes; emulated touch drag changed the orbit, camera buttons worked, and pause/restart worked. A WebGL-disabled session used the plan view, completed a drop, restarted and exited to Arcade. No outside requests were observed from these game sessions. A local screenshot of the original rendered scene replaces the catalog cover. The tested collision tolerance is bounded in those fixtures, not a universal guarantee. Physical-device performance and assistive-technology testing remain pending.

## Public search and weekly planner

Scope includes All Apps, dice, arcade and every standalone game linked by its catalog. Existing app reviews still apply. Only metadata and discovery change for games and dice. No legal determination.

| Check | Weekly planner | All Apps, dice and arcade pages |
|---|---|---|---|
| 1 Privacy | Privacy link included | Public metadata uses catalog copy only |
| 2 Terms | No new agreement | Existing terms unchanged |
| 3 Cookies | No cookies set by planner | No new cookies |
| 4 Consent | No data submission | No consent changes |
| 5 Refunds | Free printable | No billing changes |
| 6 Forms | Blank print table only | No new forms |
| 7 Minimization | No storage | Build reads static content only |
| 8 Tracking | None added | None added |
| 9 Embeds | None | No new embeds |
| 10 Accessibility | Tested 320, 390 and 1280px in Chromium | Native links, screen reader review pending |
| 11 Alt | No images | No new images |
| 12 Contrast | Dark text on light background, manual audit pending | Existing styles |
| 13 Keyboard | Print button reached with Tab | Standard navigation links |
| 14 Labels | Day and column headers | Descriptive planner link and page titles |
| 15 Reviews | No testimonials | No ratings added |
| 16 Claims | One-page Chromium print verified | Descriptions based on public features |
| 17 Contact | Privacy and help link | Existing help unchanged |
| 18 Rights | Original markup | Uses repo catalog descriptions |
| 19 Local laws | No new collection or sale | No changes to geographic availability |
| 20 Other | Check physical printer margins | Validate sitemap and noindex in build. Access control remains separate. |

## 2026-12-28 · Workout reservation changes
Only the enabled Studio reservation view changes. The public directory, sign-in redirect, protected feed, static assets, unrelated apps and worker credentials retain their existing boundaries.

| Check | Workout review |
|---|---|---|
|1 Privacy|Observed · The existing owner-scoped queue stores the replacement and late cancellation decision.|
|2 Terms|Verify · Provider cancellation rules still apply.|
|3 Cookies|Observed · No added storage in the browser.|
|4 Consent|N/A · No new tracking purpose.|
|5 Refunds|N/A · No checkout added.|
|6 Forms|Observed · Late changes show a fee warning with a cancel option.|
|7 Minimization|Observed · No new recipient. Only the cancellation decision is added to an existing request.|
|8 Analytics|Observed · No tracking or background checks added.|
|9 Embeds|N/A · No new embeds.|
|10 Accessibility|Verify · Text statuses and errors use status and alert roles. Check VoiceOver on a device.|
|11 Alt text|N/A · No new images.|
|12 Contrast|Verify · Existing text styles retained. Check device contrast.|
|13 Keyboard|Observed · Native select, buttons and confirmation.|
|14 Labels|Observed · Check status reloads reservations on demand.|
|15 Reviews|N/A · No endorsements.|
|16 Claims|Observed · Queued, claimed and booked are distinguished. No timing promise.|
|17 Operator|N/A · No changes to operator information.|
|18 Rights|N/A · No new artwork or third-party assets.|
|19 Jurisdiction|Verify · Existing review remains applicable.|
|20 Other risks|Verify · Synthetic worker tests cover account isolation and cancellation failure. Live account and provider timing remain to be checked.|

## 2026-12-28 · Agent Bridge v1
Affected surfaces are the Studio workout view, paired Ask inboxes in Workout, Directory and Reminders, and the owner’s Connection Center. Signed-out entry, login, assets, all public cards and game routes stay unchanged. The reusable Ask code only subscribes for a signed-in active pairing. Each Ask column below applies independently to all three paired inboxes.

| Check | Workout | Ask in Directory, Reminders and Workout | Connection Center |
|---|---|---|---|---|
|1 Privacy|Observed · routing metadata only|Observed · no question in wake|Observed · owner snapshot only|
|2 Terms|Verify · gym rules remain|Observed · existing consent|Verify · receiver operator terms|
|3 Cookies|Observed · no new storage|Observed · existing caps|Observed · no new storage|
|4 Tracking consent|N/A · no marketing|N/A · no marketing|N/A · no marketing|
|5 Refunds|N/A · no sale|N/A · no sale|N/A · no sale|
|6 Forms|Observed · draft guards|Observed · explicit send|Observed · refresh on demand|
|7 Minimization|Observed · timestamp only in UI stream|Observed · scoped fetch|Observed · no tokens or content|
|8 Analytics|Observed · no trackers|Observed · no trackers|Observed · operational counters only|
|9 Embeds|Observed · existing backend|Observed · existing backend|N/A · no embeds|
|10 Accessibility|Verify · focus on update|Verify · live replies on device|Verify · disclosure on device|
|11 Alt text|N/A · no images|N/A · no images|N/A · no images|
|12 Contrast|Observed · styles unchanged|Observed · styles unchanged|Verify · theme contrast|
|13 Keyboard|Verify · device focus|Observed · inputs retained|Observed · native controls|
|14 Labels|Observed · existing status|Observed · paired destination|Observed · attempts labeled|
|15 Reviews|N/A · none|N/A · none|N/A · none|
|16 Claims|Verify · provider timing|Verify · host pickup|Observed · setup distinguished from check|
|17 Operator|N/A · unchanged|N/A · unchanged|Verify · optional relay host|
|18 Rights|N/A · no assets|N/A · no assets|N/A · no assets|
|19 Jurisdiction|Verify · existing review|Verify · existing review|Verify · host location before enabling relay|
|20 Other risks|Observed · simulated lease and fee tests|Observed · simulated scope and revocation tests|Verify · live two-account and receiver tests pending|

## 2026-12-29 · Shared bus listener

Reassessed the preceding twenty checks separately for the Directory Ask panel, Workout Ask panel, reservation and log views, and owner controls. Previous findings apply. Checks 3, 7, 8 and 20 observed in synthetic tests. Same-account readers share one signal subscription per client, payloads stay out of callbacks, stale channels are ignored and closing the last reader removes listeners. No change to permissions, consent, storage, vendors, content, controls, billing, routing or public cards. The worker still authenticates every check and only emits readiness. No live provider transactions tested.

Local Chromium at 390 and 1280 pixels without backend configuration showed the public directory, unavailable workout state and protected bus sign-in. No sockets or private records appeared. Verify live subscription recovery on signed-in mobile devices and worker-host cutover separately.

## 2026-12-28 · Optional reservation executor

No public navigation, game, static workout or sign-in behavior changes. The executor panel renders only in owner Connection Center. Existing Workout renders the reservation detail. The function authenticates owners or consumes one-use database dispatches. See the executor runbook before enabling any provider interaction.

| Check | Connection Center | Workout |
|---|---|---|---|
|1 Privacy | Verify · review disclosure before broadening access. Owner-only profile comparison. | Observed · no provider response stored in the queue. |
|2 Terms | Action · written provider permission before access. | Verify · booking and fee rules before writes. |
|3 Cookies | Observed · no new browser storage. | Observed · unchanged. |
|4 Consent | N/A · no marketing. | N/A · no tracking changes. |
|5 Refunds | N/A · no checkout. | Observed · no payment action. |
|6 Forms | Observed · explicit read check and confirmation. | Observed · existing request consent. |
|7 Minimization | Observed · no token input, no attendee data. | Observed · private receipts use job and transition. |
|8 Analytics | Observed · operational log only. | Observed · no external analytics. |
|9 Embeds | N/A · server calls only. | N/A · no embeds. |
|10 Accessibility | Verify · on-device status and keyboard checks. | Verify · status on a physical device. |
|11 Alt text | N/A · no images. | N/A · no images. |
|12 Contrast | Verify · existing panel styles on device. | Observed · unchanged. |
|13 Keyboard | Observed · native controls. | Observed · unchanged. |
|14 Labels | Observed · separate check, enable and revoke actions. | Observed · verification and fee messages. |
|15 Reviews | N/A · none. | N/A · none. |
|16 Claims | Verify · no end-to-end latency claim. | Verify · live confirmation still required. |
|17 Operator | Verify · provider approval. | Verify · gym terms. |
|18 Rights | Observed · no third-party assets. | N/A · unchanged. |
|19 Jurisdiction | Verify · current operator terms. | Verify · existing privacy review. |
|20 Other risks | Observed · unauthenticated status denied. Verify live account isolation. | Observed · simulated replay and late guards. Verify approved provider behavior. |

## 2026-12-29 · Offline assistant inventory

Reviewed the twenty checks against the change for Connection Center, OAuth return, each existing read projection, Add-only, Ask and Workout. Existing findings stand. Changes are confined to operator documentation, offline Node tooling and synthetic tests. No change to deployed routes, directory, sign-in, static assets, client bundle, grants, API responses, billing or vendors. The simulated briefing rejected unauthorized history, entry creation and job claims. The catalog uses synthetic credentials and no live user records. Live grants and provider behavior remain unverified.

## 2026-12-28 · Owner OAuth pilot
Adult Studio owner only. The directory, games, billing, worker and manual pairing permissions are unchanged. Read columns apply individually to Shopping, Reminders, Rental Brain, Family Goals, saved answers and personal workouts. Their existing bounded projections are reused. Today’s gym import is separately selectable. All require explicit owner consent. Verify provider and legal conditions again before broadening access.

| Check | Connection Center and Google return | Each existing read tool | Gym import |
|---|---|---|---|---|
|1 Privacy|Verify OpenAI retention notice|Verify private record sharing|Verify gym sharing terms|
|2 Terms|Verify client terms|Verify onward use|Verify feed license|
|3 Storage|Observed tab request valid ten minutes|Observed no new browser storage|Observed same|
|4 Tracking consent|N/A no new tracking|N/A no ads|N/A no ads|
|5 Refunds|N/A no purchase|N/A no purchase|N/A no purchase|
|6 Forms|Observed unchecked opt-in and denial|Observed per-tool selection|Observed independent selection|
|7 Minimization|Observed digests and counters|Observed bounded owner reads|Observed only date-matched fields|
|8 Analytics|Verify host logs|Observed usage counters|Observed same counters|
|9 Embeds|Observed fixed outbound callback|N/A JSON only|N/A JSON only|
|10 Accessibility|Observed 375px synthetic flow, verify screen reader|N/A client presentation|N/A client presentation|
|11 Alt text|N/A text only|N/A JSON|N/A JSON|
|12 Contrast|Verify rendered theme|N/A JSON|N/A JSON|
|13 Keyboard|Observed Space selects permission|N/A JSON|N/A JSON|
|14 Labels|Observed allow, deny, disconnect|Observed permission details|Observed separate gym label|
|15 Reviews|N/A none|N/A none|N/A none|
|16 Claims|Verify live renewal|Observed read only|Observed stale indicator|
|17 Operator|Verify support for rollout|N/A no new operator|N/A no new operator|
|18 Rights|N/A no media|Verify user text reuse|Verify gym rights|
|19 Local rules|Verify jurisdictions before expansion|Verify family privacy|Verify fitness data handling|
|20 Other|Observed signed-out gate and rotation in fixtures|Verify downstream retention especially family and answer data|Observed disabled feed empty|

### Connection Center disclosure layout

- 1–9. Existing owner access, consent, provider calls, data handling, and spending controls are unchanged. No new collection or services.
- 10–14. Tested the actual components with simulated data in Chromium at 320, 390, 768 and 1280 CSS pixels. Checked matching header insets and no horizontal overflow with the reservation and delivery panels expanded. Tested keyboard disclosure and a simulated date check. Revocation is separated from routine actions. Physical iOS and live provider results remain unverified in this review.
- 15–20. No new testimonials, performance promises, media, third parties, or operating regions. Existing provider permission and privacy requirements still apply.

Connection Center follow-up (items 1–20 above). The owner view now reports local token format problems separately and reloads status after a failed manual check. The additional status read makes no provider call. Tested synthetic absent, malformed, wrapped and bare values. No change to roles, data retention, payment behavior, or live approval requirements. Live provider acceptance remains unverified.

Owner credential diagnostics follow-up. Reviewed checks 1–20 for Connection Center and its setup script. Only the existing authenticated owner receives static diagnostic categories. No new signed-out routes, trackers, permissions, public data, media, billing or reservation actions. Local helper requires an unambiguous gym match. Synthetic formats and simulated account selection tested. Live member token support remains unverified.

PushPress gym response correction. Reviewed items 1–20 for the existing owner-only reservation integration. The handler matches the returned gym UUID to the member session before showing the company name. No new provider calls, stored profile fields, client permissions, public surfaces, or commercial changes. Mock checks cover four reads and early rejection on missing or mismatched gym IDs. Live comparison remains pending.

Owner schedule checks (items 1–20). Existing private reads now normalize explicit offsets and epoch timestamps and surface field-specific errors from a fixed list. Unzoned times and inconsistent Pacific dates stop execution. No new requests, personal values in diagnostics, public routes, grants, billing, tracking or assets. Synthetic checks cover date boundaries, reservation validation and write prevention. Live provider data remains unverified.

Pacific schedule boundary follow-up (items 1–20). The owner-only schedule read requests both UTC dates in one call. Only exact CrossFit starts on the selected Pacific day are eligible or shown. No extra calls, persistent schedule data, permissions, tracking, billing or public routes. Synthetic tests cover neighboring dates, evening sessions, both DST transitions, year rollover and duplicate matches. Live comparison remains pending.

Reservation ownership follow-up (checks 1–20). Authenticated owner can still see the validated gym and schedule on a failed reservation check. No unverified booking, raw ID, or approval control is included. Both reads require an exact member match and an independently verified gym. No added provider calls, permissions, persistence, public surfaces, payments or third parties. Synthetic tests cover other dates, missing and conflicting identifiers, and failed confirmation. Live provider comparison remains pending.

Reservation provider interface and clock correction. Reviewed items 1–20 for owner-only Connection Center. No new public routes, client credentials, grants, commercial content, billing or tracking. The existing schedule is cross-checked server-side. Where a member ID is missing, at most two extra class-detail lookups per reservation-list pass compare reservation and user UUIDs transiently without names, logging, or retention. Verify provider authorization and live identifiers before enabling. Synthetic second-provider tests cover claim and completion. Production remains single-provider.

Workout reservation display and cancellation consent. Checks 1–9: Studio access unchanged. The server binds consent to a cancellation or the active replacement. Explicit penalty and payment guards remain in force. Missing optional late metadata alone no longer prevents cancellation under the owner policy. Checks 10–14: simulated Chromium cards at 320, 390, 768 and 1280 CSS pixels keep Change, Cancel and Skip in one row with 44px targets. Previous time remains during a change, failures prompt verification. Tests cover late confirmation, skips and penalty blocks. Checks 15–20: no public claims, assets, billing, tracking or additional data collection. Physical device and live penalty-free acceptance remain unverified.

Workout deadline compatibility. Rechecked the existing owner-only flow against items 1–20. Signed minute offsets are interpreted as lead times before the start. The worker recognizes explicit false encodings, rejects unclear warnings and uses fixed diagnostic categories. No raw provider values in logs or new public routes, data, consent requirements or external calls. A live reschedule confirmed cancellation and replacement in order. No fee-bearing scenarios tested live.

## Admin navigation and queue controls · 2026-12-29

Private owner tools in the existing US family app. Checked direct entry in Chromium at 375px with synthetic owner, builder and guest sessions. Both routes redirected guests to login and builders to All Apps without provider or queue reads. Keyboard expansion and narrow reflow passed for owner examples. No live provider actions in browser testing. Each column covers the changed surface only.

| Check | All Apps and login | Connection Center | External Accounts and Workout | Message Bus and Ask |
|---|---|---|---|---|---|
| 1 Privacy | Observed existing notice link | Observed two panels removed | Observed same provider and secret boundary | Observed owner-only metadata |
| 2 Terms | Observed same login | Observed unchanged consent | Verify provider authorization before enablement | Observed existing pairing scope |
| 3 Storage | Observed same session | Observed no new storage | Observed server secret retained | Observed replay time on existing event until deletion |
| 4 Cookie consent | N/A no new cookies | N/A no new cookies | N/A no new cookies | N/A no new cookies |
| 5 Refunds | N/A no purchase change | N/A no purchase | N/A no purchase | N/A no purchase |
| 6 Form consent | Observed generic sign-in | Observed OAuth unchanged | Observed explicit enable and revoke | Observed replay confirmation |
| 7 Data | Observed restricted links | Observed fewer reads | Observed no library credential input | Observed no questions or leases, job IDs visible only to owner |
| 8 Analytics | Observed no new tracking | Observed no new tracking | Observed no new tracking | Observed no new tracking |
| 9 Embeds | Observed existing sign-in | Observed no new embeds | N/A internal library link | N/A no embeds |
| 10 Accessibility | Verify screen reader | Verify focus order | Observed keyboard disclosure | Observed status and error regions |
| 11 Alt | Observed icons hidden | N/A removals | Observed text titles | N/A text controls |
| 12 Contrast | Verify rendered states | Verify rendered states | Verify warning colors | Verify focus contrast |
| 13 Keyboard | Observed native links | Verify tab order | Observed Enter expands | Observed Enter expands |
| 14 Labels | Observed separate destinations | Observed remaining controls unchanged | Observed read check and revoke labels | Observed explicit delay and replay labels |
| 15 Reviews | N/A none | N/A none | N/A none | N/A none |
| 16 Claims | Observed neutral sign-in | Observed no queue claims | Observed KCLS disconnected | Observed snapshot limit and eligibility labels |
| 17 Business | Verify existing operator details | Verify existing operator details | Verify existing operator details | Verify existing operator details |
| 18 Assets | Observed existing Lucide package | N/A no additions | N/A no additions | N/A no additions |
| 19 Law | Verify existing jurisdiction review | Verify before expanding access | Verify provider requirements | Verify before expanding roles |
| 20 Other | Observed return path tests | Observed separate clients | Observed no KCLS automation or reservation replay | Observed simulated owner isolation, lease and replay tests |

### 2026-12-29 · Family OS migration

All Apps and sign-in retain the generic guest surface. Studio checks the catalog before opening the adult household planner. Local Chromium checks used simulated guest, outsider and owner sessions on mobile and desktop. Verify live Google return and existing member catalogs separately.

| Point | Directory and sign-in | Private planner |
|---|---|---|---|
| P1 Privacy | Observed · storage notice updated | Observed · local backup disclosure |
| P2 Terms | Observed · same login | Observed · same account terms |
| P3 Storage | Observed · unchanged session | Observed · account-specific browser key until cleared |
| P4 Consent | Observed · no new cookies | Observed · user saves, no ad storage |
| P5 Refunds | N/A · no pricing change | N/A · no transactions |
| P6 Forms | Observed · same Google flow | Observed · local inputs and confirmed import |
| P7 Minimization | Observed · no records on card | Observed · optional age and location, local clear |
| P8 Tracking | Observed · no new tracker | Observed · no record telemetry |
| P9 Embeds | Observed · internal link | Observed · no legacy fonts or iframe |
| P10 Accessibility | Observed · existing card | Verify · mobile reflow tested, screen reader pending |
| P11 Alt text | Observed · decorative icon | Observed · names alongside emoji |
| P12 Contrast | Observed · existing palette | Verify · dark labels, manual state audit pending |
| P13 Keyboard | Observed · link | Observed · native form and Escape dismissal |
| P14 Labels | Observed · internal destination | Observed · named actions and destructive confirmations |
| P15 Reviews | N/A · none added | N/A · empty plan |
| P16 Claims | Observed · functional summary | Observed · browser-only scope disclosed |
| P17 Business | Observed · existing footer | Observed · return to directory help |
| P18 Rights | Observed · existing icon | Observed · native controls and emoji |
| P19 Jurisdiction | Verify · existing regional review | Verify · reassess before child-directed or hosted storage |
| P20 Other | Observed · exact return allowlist | Verify · shared-device storage readable outside app and old origins inaccessible |

## Account storage, scheduling and notifications · 2026-12-29

Private account features for signed-in family organizers and Studio owners. No new public route or vendor. Browser checks used mock responses at 360 and 1280 px. Database tests used synthetic accounts. No real credential imports or provider actions. Existing unresolved jurisdiction and operator questions still apply. Each column covers only these changes.

| Check | Directory bell and privacy page | Reminders | External Accounts and Workout | Message Bus |
|---|---|---|---|---|---|
|1 Privacy|Observed notice updated for markers|Observed schedule retention notice|Observed Vault import and deletion notice|Observed same job metadata|
|2 Terms|Observed existing access|Observed same account|Verify gym permission before use|Observed existing worker grant|
|3 Storage|Observed bounded refresh budget and per-account markers|Observed private schedules until delivered or canceled|Observed encrypted copy bound to registration|Observed existing eligibility timestamp|
|4 Cookie consent|N/A no new cookies|N/A no new cookies|N/A no new cookies|N/A no new cookies|
|5 Refunds|N/A no commerce|N/A no commerce|N/A no commerce|N/A no commerce|
|6 Forms|Observed explicit read and snooze|Observed repeat choice and cancel confirmation|Observed optional import and revoke|Observed explicit deferral|
|7 Data|Observed guest exclusion and counts only|Observed owner isolation and cap|Observed service-only grants and deletion test|Observed owner and lease guards|
|8 Analytics|Observed no new telemetry|Observed no new telemetry|Observed no token in response test|Observed no new telemetry|
|9 Embeds|N/A native dialog|N/A native inputs|N/A existing server provider|N/A no embed|
|10 Accessibility|Observed Escape and narrow reflow|Observed narrow form reflow|Observed narrow disclosure|Observed narrow scheduling controls|
|11 Alt|Observed named bell and close|N/A text labels|N/A text button|N/A text controls|
|12 Contrast|Verify badge in device themes|Verify native time picker|Verify disabled state|Verify focus contrast|
|13 Keyboard|Observed dialog dismissal|Verify iOS picker|Observed native button|Observed native select|
|14 Labels|Observed read and undo|Observed Pacific time and skip explanation|Observed separate server setting disclosure|Observed explicit delay units|
|15 Reviews|N/A none|N/A none|N/A none|N/A none|
|16 Claims|Observed saved library items wording|Observed occurrence semantics|Observed no renewal claims|Observed eligibility distinct from execution|
|17 Business|Verify existing details|Verify existing details|Verify existing details|Verify existing details|
|18 Rights|Observed existing Lucide icons|N/A no new assets|N/A no new assets|N/A no new assets|
|19 Local laws|Verify existing audience assessment|Verify retention requirements|Verify provider terms|Verify before widening roles|
|20 Other|Observed no browser push, source RLS retained|Observed active repeats skipped|Observed no client secret input|Observed no reservation delay or replay|

Source-by-source boundary for the bell, with checks 1–20 as in the directory column above. Library Tracker counts saved deadlines and ready items only. Benefits Hub keeps its owner policy. Rental Brain uses Google-gated rental reminders and lease dates, with no addresses. Workout uses visible upcoming reservation exceptions and respects disabled settings. The private adapter reports only owner-level credential and stopped work counts. Reminders count active due items. No app content enters browser storage through this feature.

## 2026-12-29 · Client-specific OAuth grants

Reassessed the 20 checks in the December 28 owner OAuth matrix separately for Connection Center, Google return, each listed read tool and gym import. Prior findings carry forward. No new provider, permission, data projection, retention period, monetization, public listing, static content, game or tracking change. Workout scheduling changed only in a synthetic test.

- 3, 6, 7, 9 and 14 observed for Connection Center and Google return. Local production build in clean Chromium at 390 and 1280 px showed sign-in for direct access, malformed requests and valid synthetic requests. Only a valid request populated tab consent. Display name and callback come from fixed registration data. Consent choices remain unchecked. Database tests exercise grant isolation and renewal across migration.
- 7 and 20 observed for each read scope at the grant boundary. Registration stays owner-only and read-only. A second registration exists only in a disposable test. Previous field and vendor review findings remain in force.
- Verify live Google return, signed-in keyboard and screen reader flow, deployed renewal and disconnect, host logging and provider terms. No real authorization or provider request during local review.

### 2026-12-29 · Little Wins Arcade · Memory Match sizes

Public family game including children. Catalog, embedded player and direct free/timed entry share the same static game. No changes to accounts, routes or other games. Scoped review against the existing Arcade record.

- 1–2 Observed · Same local play and site notices. No new terms or collection.
- 3–4 Observed · Selection exists only in the running game. No new storage or consent path.
- 5–6 N/A · Free play without purchase, submission or permission request.
- 7–9 Observed · Board size, flips and timer stay in memory. No new requests, analytics or embeds.
- 10 Observed · Native grouped buttons with pressed state, status updates and untimed option. Verify physical phone and screen reader behavior.
- 11 Observed · Named card faces, plain text free square and decorative glyphs hidden from assistive technology.
- 12 Verify · Plum and white selected state with gold inset ring. Check rendered focus, contrast and zoom on device.
- 13–14 Observed · Native keyboard controls with visible sizes and a new-round group label. Verify embedded focus traversal.
- 15 N/A · No reviews.
- 16 Observed · Node game tests check 8, 12 and 18 distinct pairs, replay and timed reset.
- 17 Verify · Existing operator and support review unchanged.
- 18 Observed · Unicode symbols rendered by system fonts. No new downloaded assets.
- 19 Verify · Existing child audience and jurisdiction review still applies.
- 20 Observed · Fixed sizes only, no new user content, vendor or private data access.

### 29 December 2026 — Plush Claw countdown, glass guard and trophies

Affected public surfaces: signed-out direct and embedded Plush Claw (both trailing slash variants), and shared Privacy & help notice. Arcade catalog and All Apps entry unchanged.
- 1–4: Privacy notice and collection dialog now disclose local browser toy variant counts, shared-device visibility and removal; no account, cookies, tracking or consent inputs added. Existing legal review remains open.
- 5–6: N/A free gameplay; no purchases, forms or permissions.
- 7–9: Only anonymous known toy varieties and counts stored in a single local key; explicit clear and browser storage removal, no new vendor, transmission or tracking. Storage denial gracefully retains session memory. Existing host logging verification remains.
- 10–14: Native trophy and close buttons, focus return, Escape closes collection, status and numeric timer, keyboard/touch aim and pause, collection freezes countdown, clear requires confirmation. Canvas has a named plan-view alternative; verify physical-device, contrast and nonvisual spatial play.
- 15–16: No reviews or claims of exact physics; actual physical chute deliveries increment trophies; 22 toys and 30-second countdown are simulation values, same guard and cabinet dimensions in both views.
- 17–20: Operator, original artwork and local dependencies unchanged, no new data recipients, payments or private assets; children's privacy and jurisdiction review remain pending.
Privacy & help separately reassessed checks 1–9 and 15–20: only descriptive notice changed, no storage added on the notice page, no new recipients, claims beyond implemented behavior, payments or assets. Checks 10–14: existing semantic paragraphs and navigation retained.

### 2026-12-29 · Arcade covers and control layout

Scope includes the signed-out family Arcade at /games/, its legacy redirect, 26 visible games, and 11 unlisted direct entries. The directory link, authentication, route visibility, player transport, site notice and access boundaries stay the same. Each entry was reviewed against the existing Arcade checklist. The following findings apply across the catalog and games.

- 1–4, 6–9 observed. Local WebP files and interface changes introduce no new form, permission, storage, cookies, trackers, embeds or recipients. The collection storage note, story retention notice and optional room disclosure remain. The browser pass used local play without invitations.
- 5 N/A. No purchase flow. 15–16 observed. No reviews or benefit claims added. The 26 listed games retain their search eligibility and hidden games stay excluded.
- 10–14 observed. Titles name the cards, decorative art uses empty alternatives, and captions sit on opaque white. Keyboard focus, reduced motion, button labels, game-specific clues and results remain. Checked signed-out direct starts at 390 and 1280 CSS pixels in Chromium with WebGL disabled, including both memory modes. Verify actual device zoom, assistive technology, nonvisual play and later game states separately.
- 18 observed. Original AI-generated 3D-style illustrations, exported as 37 local WebP covers. No family media, third-party artwork or new dependencies. These are illustrations, not gameplay screenshots.
- 17, 19–20 verify. Existing operator, jurisdiction and child-audience review items stand. No change to account, payment, invite or hosting practices.

## 2026-12-29 · Scoped assistant operations

Adult Google Studio owner only. This review applies separately to the Connection Center and Google return, gym feed and status, Reminders, Shopping and Rental Brain. Public access remains limited to the privacy notice, discovery metadata and sign-in. No directory, game, payment, child-facing or widget changes.

| Check | Consent and return | Workout | Reminders | Shopping | Rental Brain |
|---|---|---|---|---|---|---|
| 1 Privacy | Observed updated OAuth notice | Observed status disclosure | Observed additions | Observed additions | Observed lease and finance disclosure |
| 2 Terms | Verify client terms before adding providers | Verify feed reuse | Observed prior terms | Observed prior terms | Verify onward use |
| 3 Storage | Observed existing tab request and grants | Observed metadata audit | Observed hashed receipts | Observed hashed receipts | Observed hashed receipts |
| 4 Tracking consent | N/A no new tracking | N/A same | N/A same | N/A same | N/A same |
| 5 Refunds | N/A no purchase | N/A same | N/A same | N/A same | N/A ledger only |
| 6 Forms | Observed unchecked choices and denial | Observed independent selections | Observed separate add | Observed separate add | Observed four separate choices |
| 7 Minimization | Observed existing grants unchanged | Observed no correction text | Observed title and date | Observed title only | Observed no tenant contacts |
| 8 Analytics | Verify vendor logs | Observed no payload in audit | Observed same | Observed same | Observed same |
| 9 Embeds | Observed pinned redirect | N/A JSON | N/A JSON | N/A JSON | N/A JSON |
| 10 Accessibility | Observed 390 and 1280 pixel layouts, verify screen readers | N/A no UI change | N/A same | N/A same | N/A same |
| 11 Alternatives | N/A no images | N/A same | N/A same | N/A same | N/A same |
| 12 Contrast | Verify existing component colors | N/A no visual change | N/A same | N/A same | N/A same |
| 13 Keyboard | Observed Space and Enter in synthetic account | N/A no fields | N/A same | N/A same | N/A same |
| 14 Labels | Observed read and add legends | Observed status label | Observed add label | Observed add label | Observed expense effect |
| 15 Reviews | N/A no reviews | N/A same | N/A same | N/A same | N/A same |
| 16 Claims | Observed expiry and disconnect limits | Observed waitlist distinction | Observed receipt outcomes | Observed receipt outcomes | Observed estimate caveats |
| 17 Operator | Verify existing details | Verify same | Verify same | Verify same | Verify same |
| 18 Rights | N/A no new assets | Verify gym rights | N/A no new assets | N/A same | N/A same |
| 19 Local laws | Verify applicable jurisdictions | Verify activity data | Verify personal data | Verify personal data | Verify property data |
| 20 Other | Verify live reconsent and renewal | Observed no bookings | Observed duplicate guard | Observed add only | Observed owner checks and ledger-only effect |

Tested with isolated SQL fixtures, SDK and local Chromium with synthetic auth. No live additions or real tenant data used. Verify actual client support for optional scope requests before retiring any paired clients.

### 2026-12-29 · Ask placement

- All Apps — Ask stays behind a signed-in, loaded Studio catalog. Mira still requires its own catalog entry. The header no longer contains Ask.
- Today’s Workout — the empty mount moved below the content. The Studio check still precedes rendering and the static page contains no question or account data.
- Both surfaces — checks 10–14 cover the visible Ask label, decorative sparkle, white text on dark teal, focus outline and native dialog. Local Chromium with auth unavailable showed no Ask on either route. A component fixture at 320, 390 and 1280 CSS pixels verified spacing, Enter, Escape and focus return. Live account and iOS checks remain open. Checks 1–9 and 15–20 retain the existing findings for each surface. No change to forms, requests, storage, providers, payments, claims or content rights.

### Today’s Workout · December 29, 2026 · Day results

The signed-in Studio owner sees previously saved entries for the selected Pacific date. Direct entry, login, the directory, games and the protected gym feed are unchanged. The static page contains the renderer only. Synthetic regression coverage exercises the disabled state, date matching and escaping.

| Check | Day result review |
|---|---|---|
| 1 Privacy | Observed — same private log purpose and recipients. |
| 2 Terms | N/A — no change to agreements. |
| 3 Cookies | Observed — no additional storage. |
| 4 Consent | N/A — no optional cookies added. |
| 5 Refunds | N/A — no purchase. |
| 6 Forms | Observed — read-only card, existing logging form unchanged. |
| 7 Minimization | Observed — reuses owner-scoped logs without another request. |
| 8 Analytics | Observed — no new events. |
| 9 Embeds | Observed — result text stays outside Ask and the gym feed. |
| 10 Accessibility | Verify — headings and wrapping provided, check zoom on device. |
| 11 Alt text | N/A — text only. |
| 12 Contrast | Observed — dark green on pale green with explicit division text. |
| 13 Keyboard | Observed — no additional focus targets. |
| 14 Buttons | N/A — no new actions. |
| 15 Reviews | N/A — private entries only. |
| 16 Claims | Observed — verbatim user input, no inferred performance or sync success. |
| 17 Business | N/A — operator unchanged. |
| 18 Rights | N/A — no additional assets. |
| 19 Local laws | Verify — existing jurisdiction review remains open. |
| 20 Other | Verify — escaped text and existing Studio owner policy. Live account switch and device checks pending. |

### 2026-12-30 · Meal Planner and All Apps

Private family tool on the main origin. The directory replaces an authorized legacy destination once. Direct entry uses Session and repeats the Studio catalog check. Browser tests used synthetic identities and local storage. Verify hosted OAuth and actual grants separately.

| Check | Meal Planner | All Apps |
|---|---|---|---|
| 1 Privacy | Observed local storage notice in backup controls | Observed existing footer unchanged |
| 2 Terms | Observed existing account terms unchanged | Observed unchanged |
| 3 Storage | Observed account-specific local records until site data cleared | Observed no new storage |
| 4 Consent | N/A no new optional cookies | N/A unchanged |
| 5 Refunds | N/A no sale | N/A no new offer |
| 6 Forms | Observed user-selected backup and confirmation | N/A no new fields |
| 7 Minimization | Observed device-only plans and history, no records in links | Observed authorized card only |
| 8 Tracking | Observed no added tracker | Observed no added tracker |
| 9 Embeds | Observed old external fonts and login removed | Observed internal destination |
| 10 Accessibility | Observed 360px layout, verify screen reader | Observed standard tile |
| 11 Alternatives | Observed text recipe names | Observed titled card |
| 12 Contrast | Verify focus and contrast on devices | Verify tile on devices |
| 13 Keyboard | Observed native selects and forms, verify full tab sequence | Observed existing link control |
| 14 Labels | Observed explicit delete and restore prompts | Observed destination name |
| 15 Reviews | N/A none | N/A none |
| 16 Claims | Observed no nutrition claims | Observed descriptive label |
| 17 Operator | Verify existing support details | Verify existing support details |
| 18 Rights | Observed starter recipes from previous deployment, verify rights before broader release | Observed existing icon |
| 19 Jurisdiction | Verify before audience expansion | Verify before audience expansion |
| 20 Other | Observed browser storage readable locally. No automatic cross-origin transfer. Starter recipe assets are public. | Observed legacy card replaced after catalog check |

### Solar Rush Pinball · 30 December 2026

Public family audience including children. Arcade now shows 27 cards. The other titles in the inventory include hidden direct routes. Checked both pinball rewrites, the built module, local assets and player wiring. Shared operator and jurisdiction questions in the main review remain open.

Star Rush and audio update, 30 December 2026. Rechecked the Arcade column below for the signed-out game at `/games/pinball`, `/games/pinball/` and its same-origin player. Only this game's files and behavior changed. The catalog, legacy redirect, directory count, sign-in, other games, private data and APIs remain unchanged. The directory column retains its original findings.

|Check|Directory|Arcade catalog, player and direct pinball|
|---|---|---|---|
|1 Privacy notice|Observed count-only edit|Verify the shared notice covers the browser best score. No new recipients or data purposes.|
|2 Terms|No new terms|Observed no registration, uploads or acceptance flow. Existing operator review remains open.|
|3 Cookie notice|No new storage|Observed only the existing numeric solarBest in browser storage. Verify notice treatment.|
|4 Consent|No change|Verify local score retention choice by jurisdiction. No ads or optional tracking added.|
|5 Refund policy|No inputs added|N/A. Free game without transactions.|
|6 Form consent|N/A|N/A. No forms, microphone, recordings or permission prompts.|
|7 Minimization|No new data|Observed score visible across the browser profile until site data is cleared. Sound and current play stay in memory. Denied storage permits play.|
|8 Analytics|No new events|Observed local requests only in browser tests. Verify hosting logs separately.|
|9 Embeds|Existing Arcade link|Observed same-origin player, bundled Three.js and browser audio. No new vendor or media requests.|
|10 Accessibility|Existing card|Observed pause, mute, visible callouts and reduced effects. Verify assistive play and physical devices. WebGL 2 required.|
|11 Alternatives|Count is text|Observed named canvas and controls, decorative icons hidden. Full nonvisual gameplay remains open.|
|12 Contrast|Unchanged styles|Observed high-contrast HUD text on dark panels. Verify small labels over neon effects on device.|
|13 Keyboard|Existing link|Observed key launches, simultaneous arrows, pause, resume and replay. Verify screen-reader focus and zoom.|
|14 Labels|Observed updated count|Observed separate named flippers, Nudge, launch, sound state and exit.|
|15 Reviews|None added|N/A. No reviews or testimonials.|
|16 Claims|Count checked by tests|Observed unchanged card matches orbit and multiball. Scoring checks cover stars, jackpot, bonus and replay.|
|17 Business details|Unchanged|Verify existing shared operator and contact information. No new claims.|
|18 Rights|No new assets|Observed original procedural artwork and synthesized effects. Existing Three.js license. No outside recordings.|
|19 Local law|No audience change|Verify child-directed storage, accessibility requirements and operator jurisdiction with counsel.|
|20 Other risks|No auth changes|Observed bounded particle count, local audio graph, independent pointer release and embedded exit. Verify mobile performance and actual speaker balance.|

Local evidence. Chromium with virtual touch and WebGL tested the built page from 320×568 through desktop and landscape, including two flippers at once, launch cancellation, perfect release, mute and pause, keyboard play and embedded exit. A reduced-motion three-ball run with storage and audio unavailable reconciled the total and restarted. Offline Web Audio probes produced nonzero stereo output for the tested cues and a combined impact burst. Regression coverage lives in `tests/pinball.test.js`. Physical iOS, assistive technology and hosting settings remain unverified.

### 2026-12-30 · Workout score submission

Studio workout form only. No directory, signed-out route, payment, tracking or other app changes. Server verifies user, owner, enabled workout settings, active binding and daily limit. Only service role can invoke score gate. Explicit Log sends workout fields and entry to OpenAI for interpretation and saves entry to PushPress notes. Check scores reads own entries only. No new local storage. Run metadata contains request ID, time, outcome and count, pruned on subsequent starts. Keyboard controls and status text supplied. Signed-out deployment, assistive technology, gym-specific units/divisions and live writes still need verification.

### Workout score history · 2026-12-30

Owner-only Workout reads and post-write checks persist the member’s returned scores and comments per date, replacing that date on subsequent checks. Account deletion cascades. Server writes only, owner RLS and enabled workout settings required. No changes to signed-out surfaces, billing, notifications, model inputs or browser storage. Existing escaped daily cards and log history render the snapshot. Verified anonymous database access denied. Signed-in mobile rendering needs confirmation.

### 31 December 2026 · Arcade and Pinball table selection

The same free public Arcade card opens either Solar Rush or Lunar Relay for families including children. Direct links use `/games/pinball/?table=solar` or `?table=lunar`. The player now handles Escape on every same-origin game document load. The only edit outside Arcade content is a storage clarification on the static privacy page. No changes to accounts, directory count, purchases, backend, Studio or signed-in access. Shared hosting, operator and territory questions remain open.

|Check|Arcade catalog and player|Pinball chooser and both tables|
|---|---|---|---|
|1 Privacy|Observed unchanged entry points|Observed the family notice describes local scores, sharing and removal.|
|2 Terms|Verify shared operator terms|Verify existing terms for free children's games. No new submissions or accounts.|
|3 Storage|Observed no new catalog storage|Observed numeric solarBest retained and lunarBest added. Clear site data to remove both. No game cookies.|
|4 Consent|Observed no new tracking|Verify treatment of local score storage for the audience and region. No ads or optional tracking.|
|5 Refunds|N/A free|N/A no transaction.|
|6 Forms|N/A no forms added|N/A no personal input or permission request.|
|7 Data|Observed local navigation|Observed no player ID. Anyone sharing a profile sees the best scores. Blocked storage still allows play.|
|8 Analytics|Verify existing host logs|Observed no new telemetry or third-party network requests while switching or playing.|
|9 Embeds|Observed existing local iframe|Observed local scripts, generated sounds and two local images. WebGL failure returns to the chooser with an alert.|
|10 Accessibility|Observed exit and focus return|Verify physical iOS, zoom and assistive technology. Pause, mute and reduced effects remain available. Play still relies on vision and timing.|
|11 Alt text|Observed existing decorative cover|Observed decorative playfield images beside text names. Canvas describes each layout.|
|12 Contrast|Observed unchanged player control styles|Verify small labels and gradients on device. Large light names on dark panels and a visible link focus outline.|
|13 Keyboard|Observed Escape and focus after frame navigation|Observed arrow play, launch, pause, switch and replay. Native table links support keyboard selection.|
|14 Labels|Observed Pinball label|Observed separate table names, control labels and explicit End game & switch action during play.|
|15 Reviews|N/A no reviews|N/A no ratings or testimonials.|
|16 Claims|Observed unchanged count and both choices|Observed ramp and core award tests and per-ball totals.|
|17 Business|Verify existing contact details|Verify shared operator information. No new business claims.|
|18 Rights|Observed existing cover|Observed local captures of original rendered tables, procedural artwork and synthesized sounds. Existing Three.js license.|
|19 Local law|Verify shared jurisdiction|Verify child-directed storage, age rules and accessibility obligations with qualified counsel.|
|20 Other risks|Observed same-origin navigation and dialog exit|Observed allowlisted layouts and no new services or secrets. Verify frame rate and speaker balance on physical devices.|

Local evidence includes Chromium captures from 320×568 through desktop and landscape, simulated touch and keyboard play in the built player, separate saved scores, direct links and a chooser axe scan. Accelerated three-ball runs with drawing suppressed, audio and storage disabled and reduced motion enabled reconciled both score totals and restarted both tables. Layout checks cover the upper right flipper, both raised returns, relay charging and ejection in `tests/lunar-relay.test.js`.

### 31 December 2026 — Splendor QA branch merged with current main

Affected surfaces: signed-out `/games/splendor/` after merging current `main`, including the 30 December Arcade cover and simpler Splendor control copy. Reassessed checks 1–20 for Arcade/Splendor: (1–9, 15–20) local play and the optional relay boundary are unchanged; catalog art remains the local Splendor cover from main; (10–14) setup targets, host Start match sheet close, Menu/score-line clearance, portrait Noble framing, reserved-count wrapping, press feedback and reduced-motion reset were rechecked on the merged build. After the privacy chip was removed on main, portrait Table framing was pulled back so gem stacks stay clear of the dock. Online room codes sit in the unused mobile dock space beside Take selected and Clear gems, so the code no longer adds a row that covers the gem stacks at 360×740. Empty hint text is hidden. Keyboard, physical devices and screen readers remain unverified. No personal data was used.

### 31 December 2026 — Today’s Workout score matching

Reviewed the owner-only Log form on `/workout/`. No change to directory, sign-in, static feed exclusion, reservation worker or other apps. Local Chromium tests at 360 and 1280 pixels used synthetic sessions and mocked services. Guest navigation returned to sign-in. Provider write and readback were simulated. See `tests/rounds-score.test.js` for mapping and confirmation cases.

| Check | Result for this change |
|---|---|---|
| 1 Privacy | Verify existing provider notice and retention. No additional recipient. |
| 2 Terms | Verify ongoing provider permission before expanding use. |
| 3 Cookies | Observed existing account session only. Choices remain in memory. |
| 4 Consent | N/A for new tracking. None added. |
| 5 Refunds | N/A for this form. No purchase. |
| 6 Form consent | Observed explicit Log action and automatic matching to live set counts. Unresolved loads stay in metcon notes with a visible notice. Check scores sends no draft. |
| 7 Minimization | Observed bounded option text from the selected program. No new history fields. |
| 8 Analytics | Observed no additional events or draft logging. |
| 9 Third parties | Observed same server integrations. Confirmed options skip model inference. |
| 10 Accessibility | Observed narrow layout and status feedback. Verify physical iOS and screen readers. |
| 11 Alt text | N/A for text-only changes. |
| 12 Contrast | Observed existing dark green and white controls. Check device contrast modes. |
| 13 Keyboard | Observed native buttons, Enter activation and invalidation on edit. |
| 14 Labels | Observed score and division in each button and workout in accessible name. |
| 15 Reviews | N/A. No testimonials. |
| 16 Claims | Observed score verification still depends on provider readback. |
| 17 Business | Verify existing operator contact separately. No new claims. |
| 18 Rights | Observed no new assets. Program excerpts stay in the authorized view. |
| 19 Local law | Verify applicable privacy obligations before wider access. |
| 20 Other | Observed owner gate, duplicate check and fresh validation. Verify live scoring options with the owner. |

### 1 January 2027 — Cookbook tab in Meal Planner

Affected: Meal Planner (`/studio/meal-planner`, existing Studio/catalog gate unchanged) plus three generic generated food images embedded in the Meal Planner bundle. Reassessed checks 1–20: (1–9) no new collection, storage, trackers, embeds or recipients; chapter text is generic, saved-post recipes paraphrased with attribution and outbound links only (no automatic third-party requests); personal notes read from new owner-RLS `cookbook_notes` table, never in repo/bundle, and the tab degrades to an empty-notes message before the migration is applied. (10–14) semantic article/heading/list structure, alt text on hero images, existing Meal Planner contrast/focus styles, native tab buttons. (15–17) no reviews, claims, purchases or business details added. (18) hero images are AI-generated for this app; recipe text paraphrased with source attribution. (19–20) no audience broadening; signed-out users still hit the existing Meal Planner gate. Verify signed-in notes read after migration; physical iOS/screen reader unverified.

### 1 January 2027 · Today’s Workout score entry

The affected surface is the private Workout log and its authenticated score function. The public static shell contains form markup and no account data. Directory, sign-in, deep link routing and other apps are unchanged.

| Check | Workout |
|---|---|
| 1 Privacy | Observed. The form names OpenAI and PushPress before entry is submitted. Verify provider retention notices. |
| 2 Terms | Verify gym service terms if the audience changes. |
| 3 Storage | Observed. No new browser storage. Existing score history and account deletion rules continue. |
| 4 Consent | Observed. No new cookies or advertising. |
| 5 Refunds | N/A. No purchase. |
| 6 Form | Observed. Explicit Log invokes interpretation. Check scores and direct entry skip inference. |
| 7 Minimization | Observed. Allowlisted form metadata, entry and selected division only. Synthetic tests exclude prior scores and provider identifiers. |
| 8 Tracking | Observed. No new tracking or entry logging. |
| 9 Providers | Observed. Existing server integrations only. Model has no tools. |
| 10 Accessibility | Verify real mobile screen reader focus and reflow. Missing finish time receives a labelled input and status. |
| 11 Alternatives | N/A. No added media. |
| 12 Contrast | Verify rendered controls and native focus in light and dark environments. |
| 13 Keyboard | Observed native inputs, buttons and disclosure. Verify physical keyboard and iOS. |
| 14 Labels | Observed. Division, numeric fields, units and per-workout submission are named. |
| 15 Reviews | N/A. No endorsements. |
| 16 Claims | Observed. Success requires matching provider readback. Uncertain writes are never retried automatically. |
| 17 Business | Verify existing operator and contact disclosures. |
| 18 Rights | N/A. No new assets or third-party libraries. |
| 19 Jurisdiction | Verify health-data obligations before broadening access. |
| 20 Other | Observed. Synthetic signed-out denial, changed-form rejection, no overwrite, no unverified success. Verify live provider behavior separately. |

### 1 January 2027 · Meal Planner cookbook update

Only the generic brisket chapter changes in the static Meal Planner bundle. The directory, sign-in flow and Studio gate on `/studio/meal-planner` are unchanged. Private notes stay separate.

| Check | Meal Planner |
|---|---|
| 1 Privacy | Observed. No new personal data in the chapter. |
| 2 Terms | N/A. No new account or submission terms. |
| 3 Storage | Observed. No new storage or cookie use. |
| 4 Consent | N/A. No new optional services. |
| 5 Refunds | N/A. No purchases. |
| 6 Forms | N/A. No inputs. |
| 7 Minimization | Observed. Only generic cooking steps and estimates. |
| 8 Tracking | Observed. No additional events. |
| 9 Embeds | Observed. Existing source text unchanged. |
| 10 Accessibility | Observed. Separate cooking and resting headings with list items. Verify mobile reflow and screen readers. |
| 11 Alt text | Observed. Existing chapter image and alt unchanged. |
| 12 Contrast | Observed. No style changes. |
| 13 Keyboard | N/A. No new interactions. |
| 14 Labels | Observed. Existing Cookbook button unchanged. |
| 15 Reviews | N/A. No testimonials. |
| 16 Claims | Observed. Times are estimates. The 140°F hot hold minimum follows [USDA guidance](https://ask.fsis.usda.gov/article/At-what-temperature-should-I-hold-hot-foods). |
| 17 Business | N/A. No changes to operator or contact information. |
| 18 Rights | Observed. Original instructions, existing image and attribution. |
| 19 Local law | N/A. No audience or market change. |
| 20 Other | Observed. No changes to routing, account access, data reads or writes. Verify the deployed chapter in a signed-in session. |
