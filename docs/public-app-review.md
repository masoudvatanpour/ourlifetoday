# Our Life Today public app review

**19 December 2026 · Public entry points and agent routing · Engineering review**

Use all 20 questions when features change. The shared privacy and help page explains the current data flows. Important explanations also appear beside sign-in and recording. No checkout, advertising pixel, client analytics or testimonial section appeared on the tested public app paths. The current evidence does not justify adding a blanket consent banner or refund policy. Confirm the hosting settings, audience, jurisdictions and legal obligations separately.

## Remaining decisions

1. **Site owner** — Verify a public operator identity and monitored privacy, support and removal channel. Confirm provider logging, retention, subprocessors, audience ages and jurisdictions before finalizing legal notices. Check historical logs for past form behavior.
2. **Content owner** — Confirm rights for names, likenesses, stories, illustrations, recordings, music and fonts. Verify origins, releases, attribution and permissions separately.
3. **Accessibility** — Test nonvisual game state, keyboard completion, motion, touch zoom and screen readers on real devices. Recheck for every new title.
4. **Separate homepage** — The root domain redirected to `www`, outside this checkout. Reconcile the links and review its independent deployment and older destinations.

## Twenty checks by surface

**Observed** means the stated behavior was seen. **Action** identifies a gap. **Verify** means evidence or a decision is missing. **N/A** includes the current reason. Reopen it if the feature changes. The directory and login are reviewed separately because they process different information.

| # | Check | All Apps | Google sign-in | Little Wins Arcade | Little Wins Storybooks | Separate www homepage | Privacy & help | Family Storybooks (private) | Library Tracker (private) |
|---|---|---|---|---|---|---|---|---|
| 1 | Privacy policy | Observed · Shared notice covers search, hosting and sign-in. | Observed · Explains shared access and recipients before Google. | Observed · Catalog and standalone play link family guidance. | Observed · Local playback, retention and deletion explained. | Action · No visible policy link found. Cover fonts and destination sites. | Observed · Describes current app flows. | Observed · Notice and reader identify owner-only server storage and deletion; public shelf is unchanged. | Observed · Source adds a just-in-time notice and private record disclosure to existing privacy page. |
| 2 | Terms and conditions | Verify · Site use guidance available. Confirm legal terms. | Verify · Rules on shared sign-in and age need review. | Verify · Family use, age expectations and reuse of games. | Verify · Rights to imported voices, artwork and text. | Verify · Identify which terms cover linked sites. | Verify · Usage guidance only. Review terms with counsel. | Verify · Family account use and rights to any future personal artwork. | Verify · Manual personal account tracking only. No automated portal access; review provider terms before integration. |
| 3 | Cookie policy | Observed · Shared notice explains browser sessions. | Observed · Tab return, persistent session and Google cookies explained. | Verify · No game storage found. Check hosting logs. | Observed · Local database scope and deletion explained. | Verify · No cookies observed on the first visit. Check providers. | Observed · Documents storage, sign-out and clearing. | Observed · Existing login session only; private reader has no reading cache or recording store. | Observed · Uses existing account session; no additional browser storage in tracker source. |
| 4 | Cookie consent | Verify · No optional tracker seen. Classify any host tools. | Verify · Distinguish requested login storage from optional tracking. | Verify · No remote fonts observed. Check new features before release. | Verify · Check local storage rules. Read-only visits avoid database creation when enumeration is supported. | Verify · Assess external fonts and optional scripts before adding a banner. | N/A · No storage script or optional vendor. | Verify · No new optional trackers or storage in source; recheck host settings. | Verify · No new trackers or optional cookies in source. Existing host settings need review. |
| 5 | Refund policy | N/A · Free directory. | N/A · No paid registration. | N/A · No purchases found. | N/A · No paid books found. | N/A · No sale on the landing page. | N/A · No sale. | N/A · No checkout, payment or subscription. | N/A · Free tracker; no purchase or subscription. |
| 6 | Form consent | Observed · Search filters locally. No marketing form. | Observed · Data sharing explained before login. No marketing flow. Playback does not require login. | Observed · Story Builder handles sentences locally. Avoid soliciting personal details. | Verify · Permission guidance before capture and import. Review child voice rules. | N/A · No input or form observed on landing. | N/A · No form. | Observed · No upload or recording control; deletion asks for confirmation. | Observed · Explicit Save item, nickname and title input; no login credentials or email bodies requested. |
| 7 | Only necessary data | Observed · No account needed for browsing or search. | Verify · Confirm Google scopes, account fields, access and retention. | Observed · The fallback omits typed sentences from submission. | Observed · Page and all-book deletion confirmed. Check shared-device risks. | Verify · Justify remote fonts and server logs. | Observed · Static text with local links. | Observed · Only authenticated owner can select books or art; delete cascades. Server role test denies a second account and anon. | Verify · Owner-scoped RLS with constrained fields and delete policy; verify separate accounts and anon at runtime. |
| 8 | Analytics tracking | Verify · No client analytics seen. Check Vercel settings. | Verify · Check provider logs and ensure callback URLs are redacted. | Verify · No analytics found in the game source or launch tests. | Verify · No playback or recording telemetry seen. Keep audio out of logs. | Verify · Font hosts contacted. No analytics identified on load. | Verify · No client tracking. Confirm host logs. | Verify · No new client analytics in source; host and database log settings need review. | Verify · No new analytics in source; confirm infrastructure logging and retention. |
| 9 | Third-party embeds | Observed · No external requests on clean directory load. | Observed · Google via Supabase starts on request. Provider flow untested. | Observed · Local frames and artwork. Dino now uses local font fallbacks. | Observed · Bundled artwork and local audio. No remote player found. | Action · Review Google Fonts and the four outbound domains. | N/A · No embeds. | Observed · Existing Supabase and Google connection; no new third-party embed or external art URL. | Observed · Existing Supabase/Google; KCLS is an outbound link, not an embed or automated request. |
| 10 | Accessibility | Verify · Search announces result count. Test real screen readers. | Verify · Test error, pending and return states with a screen reader. | Verify · Zoom limits removed. Check touch, nonvisual state and timing. | Observed · Opening and returning now move focus to the title and selected book. | Action · Scanner flagged viewport restrictions. Test magnification. | Observed · Semantic sections and reflow checked. | Verify · Semantic headings, page controls, zoom, reduced motion and large-text setting implemented; test actual devices and screen readers. | Verify · Labeled controls, text status, semantic list and responsive grid; run device and assistive tech review. |
| 11 | Alt text | Observed · Text names apps. Decorative icons are hidden. | Observed · The garden and Google icon are decorative beside text. | Verify · Card titles are text. Provide equivalent state for canvas games. | Verify · Scene and character labels added. Check all art against full page text. | Observed · No missing image alt attributes detected. Check meaning. | N/A · No images. | Observed · Illustration images use stored scene descriptions; no empty decorative image placeholder. Review each final illustration. | Observed · Decorative icons marked hidden; titles, status and counts are text. |
| 12 | Color contrast | Verify · No automated violation on entry. Check gradients and focus manually. | Verify · No automated violation on entry. Check error and disabled states. | Observed · Thirteen launch gradients checked with a minimum text contrast of 5.83 to 1. Retest active play. | Verify · Check scene text, page indicators and recording states. | Verify · Two elements flagged in the live scan. | Observed · No automated flags. | Verify · Dark text on paper and high-contrast controls; inspect rendered final artwork and all states. | Verify · Textual deadline status, urgency color and standard styles; measure actual contrast. |
| 13 | Keyboard-friendly forms | Observed · Clear search restores focus to the input. | Observed · Privacy link available before the Google button. | Verify · Escape restores focus to launch control. Complete keyboard play unverified. | Observed · Enter, arrows, Escape and shelf focus tested. | Verify · Keyboard navigation and destination focus need manual testing. | Observed · Native links and section anchors. | Verify · Native buttons, arrow keys, and focus management implemented; test keyboard and focus recovery in browser. | Verify · Native controls and labeled inputs; test keyboard and focus across edit/delete. |
| 14 | Clear button labels | Observed · Search and locked destinations are labeled. | Observed · Provider named and directory return available. | Observed · Ice and Word now have named groups. | Observed · Two-minute save, audio source and delete scope explained. | Action · Match labels to real destinations, including the legacy rental login. | Observed · Destinations named. | Observed · Shelf, previous, next, larger text, sign-out and delete labels; destructive confirmation. | Observed · Save, Edit, Remove, refresh and external KCLS link labeled; remove explains local-only effect. |
| 15 | Remove fake reviews | N/A · No reviews seen. | N/A · No endorsements. | N/A · No testimonials found. | N/A · No ratings found. | N/A · No reviews identified on landing. | N/A · No reviews. | N/A · No reviews or endorsements. | N/A · No ratings or endorsements. |
| 16 | Unsupported claims | Observed · The count of 34 games matches the catalog. | Verify · Avoid promising sessions last forever. | Verify · Substantiate educational or age claims before use. | Observed · Directory now describes family recordings. | Verify · Compare service descriptions with actual redirects. | Verify · Compare statements on each release. | Observed · Draft clearly labeled; no claim that unfinished artwork exists. | Observed · Source explicitly says manual, not connected; never infers hold deadlines from open-day rule. |
| 17 | Business details | Action · Add verified operator and contact information. | Action · Add account help and removal contact. | Action · Parent help available. Verify contact. | Action · Deletion help published. Verify rights contact. | Action · No visible contact route found in this check. | Action · Confirm contact before publication. | Action · Existing operator and contact verification remains open. | Action · Existing operator/contact verification remains open. |
| 18 | Image copyright | Verify · Icons, bundled fonts, brand art and notices. | Verify · Google brand requirements and original illustration. | Verify · Game art, music, sprites, fonts and dependencies per title. | Verify · Six books, text, character likenesses, covers and recording permissions. | Verify · Brand, font licenses and graphics on this separate deployment. | N/A · System font and text only. | Verify · Future personal likenesses require accurate reference and permission; do not put reference photos or art in the public checkout. | Observed · No images or external artwork added; existing icon dependency. |
| 19 | Applicable local laws | Verify · Locations, commercial status and scope of privacy and access rules. | Verify · Account ages, regions, privacy rights and providers. | Verify · Child-directed service analysis including persistent identifiers. | Verify · Child voice, recording permission and device storage rules by region. | Verify · Responsible entity, actual audience and destination jurisdictions. | Verify · Jurisdiction and age scope. | Verify · Child privacy and jurisdiction review before any sharing or broader audience. | Verify · Existing jurisdiction, account age and privacy review remains open; revisit if email integration is enabled. |
| 20 | Other legal risks | Verify · Shared devices, direct files and historical releases. | Verify · Shared Google identities share access. Confirm revocation and deletion paths. | Verify · Direct links, keyboard exit and pinch gestures changed. Test mobile gameplay. | Verify · Anyone using that browser profile can replay clips, even after account sign-out. | Action · Separate deployments can expose different content and access controls. | Verify · Include translations if audience changes. | Observed · Private data fetched through RLS, no public route assets, no MCP or AI access added; shared login and historical public books remain separate. | Verify · No private material bundled; no new MCP or email access. RLS, signed-out deep link, cross-account isolation and deployment checks outstanding. |

## Arcade detail

All 34 titles inherit the Arcade column. The table records the specific evidence and next check for each title. Paths are relative to `/games/`. Launch checks do not establish accessibility throughout a game. The 13 gradient warnings were checked against computed foreground colors and the lightest background stops. Solid fallback colors now cover missing gradients. Ratios below apply only to the originally flagged launch text.

| Path | Game | Individual finding or next check |
|---|---|---|
| `?mode=free` | Memory Match | Both free and timed modes loaded. Preserve untimed play and announce matched pairs. |
| `four/` | Four in a Row | 7.12 to 1. Preserve column keys and provide board state beyond color. |
| `checkers/` | Checkers | 5.83 to 1. Verify keyboard selection and legal-move announcements. |
| `reversi/` | Reversi | 7.12 to 1. Verify cell names, turns and color-independent markers. |
| `mines/` | Minesweeper | 5.83 to 1. Check flags and hidden cells without long press. |
| `basketball/` | Court Basketball | 9.12 to 1. Verify slider names, shot feedback and canvas alternative. |
| `bowling/` | Ten-Pin Bowling | 9.12 to 1. Check slider control and a text score equivalent. |
| `freekick/` | Free Kick Football | Check adjustable controls and nonvisual shot outcomes. |
| `parking/` | Parking Practice | Verify steering and collision cues without relying on canvas alone. |
| `sailing/` | Sailing Regatta | Verify keyboard steering and nonvisual wind and course cues. |
| `fishing/` | Lake Fishing | Check range control and a nonvisual cue for catches. |
| `cloud/` | Cloud Hopper | 7.4 to 1. Check motion alternatives and keyboard timing. |
| `ice/` | Penguin Ice Slide | Named board group added. Verify equivalent board state. |
| `firefly/` | Firefly Orchestra | Check equivalent visual and sound cues and keyboard input. |
| `robot/` | Robot Relay | 7.76 to 1. Verify command feedback and keyboard sequencing. |
| `animal/` | Guess the Animal | Verify clues, choices and feedback with a screen reader. |
| `spy/` | I Spy | Review equivalent clues for visual search tasks. |
| `story/` | Story Builder | Checked synthetic text with the script running and blocked. The browser omitted the sentence from requests in both cases. |
| `guinea/` | Guinea Pig Café | Zoom restriction removed. Verify enlarged controls. |
| `dino/` | Dino Egg Adventure | Remote font links removed. Check all eight canvas levels, fallback fonts and input methods. |
| `heroes/` | Three Heroes Star Adventure | Zoom restriction removed. Check keyboard alternatives and canvas state. |
| `detective.html` | Mystery at Moonlight Manor | 6.17 to 1. Verify choice labels and focus between scenes. |
| `dragon.html` | Dragon Academy | 6.17 to 1. Verify choice labels and focus after updates. |
| `orbit/` | Orbit Rescue | 13.89 to 1. Check instructions and nonvisual position cues. |
| `lander/` | Moon Lander | 11.83 to 1. Verify keyboard control and landing feedback. |
| `snake/` | Neon Snake | 13.22 to 1. Test direction pad, motion and score announcements. |
| `prism/` | Prism Break | Check keyboard paddle control and equivalent progress cues. |
| `maze/` | Maze Explorer | Check direction controls and position announcements. |
| `mosaic/` | Mosaic Flip | Review color-independent tile state and keyboard activation. |
| `river/` | River Crossing | Verify crossing choices and status updates without a pointer. |
| `garden/` | Garden Flow | Check tile labels and keyboard interaction. |
| `pattern/` | Pattern Pop | Verify patterns have non-color cues and usable timing. |
| `word/` | Word Scramble | Named groups added for `#answer` and `#letters`. Check keyboard entry and correction. |
| `math/` | Dino Math | Zoom restriction removed. Verify readable problems and keyboard answers. |

## Storybooks and account boundaries

All six books share the reader and recording controls. Shelf, cover, first story page and recording controls were examined. Review the text and illustrations of each full book before asserting rights or equivalent descriptions. The first three covers are local SVGs. The other three are embedded images. The family recording test used synthetic audio on a single page.

- Mom and the Moon Puddle
- The Bread That Sang
- The Last Train to Bed
- The Guinea Pig Picnic
- Bricky and the Three Heroes
- Elijah the Firefighter

### Signed-out entrances

The Google sign-in column applies to these entry points. This is a boundary review, not an audit of authenticated records or a finding that a hidden link protects data.

| Surface | Public behavior or remaining decision |
|---|---|
| Family Storybooks · `/family-books` | Sign-in required. Account-owned manuscript and illustrations fetched only after authentication. No personal contents in the static build. |
| Library Tracker · `/library` | Source gate requires sign-in; generic directory card only. Verify signed-out route and DB data access before release. |
| Family Goals · `/goals` | Sign-in required. Review child profiles and school data separately before collecting more fields. |
| Rental Brain · `/rentals` | Sign-in required. Keep tenant, address and financial details out of public pages, logs and test evidence. |
| Reminders · `/parent/reminders` | Sign-in required. Reassess recipients and revocation for connected agents. |
| Today's Workout · `/workout/` | The static shell can load before sign-in. Verify the feed and individual entries remain protected. Review health data rules before adding tracking. |
| Shopping list · `/studio/list` | Signed-out gate. Recheck image processing, AI vendors and user review before broadening access. |
| Piano Coach · `/studio/piano` | Signed-out gate. Recheck microphone permission, local processing, MIDI and song rights before a public launch. |
| Studio demos and Work | A representative direct demo URL required login. Reassess each demo before publication. Review external Work permissions independently. |
| Family OS · family subdomain | Clean browser redirected to the kids domain. An external font host was requested. Verify the redirect and any legacy data paths separately. |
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
|---|---|
| Shopping list | Titles and purchase status only. No images or draft prompts. |
| Reminders | Active titles and dates. Excludes completed and legacy lists. |
| Rental Brain | Unfinished reminders and maintenance. Excludes financial, address, contact and note fields. Titles may contain private details. |
| Workouts | Personal dates, titles and plans. Imported schedules excluded. |
| Family Goals | Profile names, active goal titles and seven-day counts. No ages or log detail. |
| OpenAI history | Saved questions and answers may include sensitive context. Separate opt-in and bounded excerpts. |

### December 19 · MCP setup correction

Rechecked the twenty Studio connection checks above. PostgREST includes the primary key when creating a connection. The signed-in owner can now read the owner ID of their own connection. The UI still requests only the connection ID, scopes, expiry and last use. The signed-out boundary, fingerprint restrictions, other accounts, MCP permissions and six app projections remain unchanged. Regression coverage uses the actual returning columns and verifies cross-account denial. No new public information, inputs, vendors, claims or visual changes.


### December 19 · Private family shelf

Affected surfaces: All Apps, Google sign-in, Little Wins Storybooks, Privacy & help and the new authenticated Family Storybooks reader. The 20 existing findings for the first four surfaces continue to apply: the only signed-out changes are a generic link, a private app card, its allowlisted return route and a description of account-owned storage. No personal title, names, manuscript or image has been added to static assets. Arcade and the separate homepage are unchanged. The new private column records its separate 20-point review. The database migration is applied and transaction checks verified owner access, cross-account denial, anonymous grants and illustration isolation with a rolled-back synthetic image. Security advisor returned no finding for the new tables. The reader uses only existing Supabase auth, no voice recording or upload, no new browser storage, no new MCP/AI access and no payments. Pending full browser and device testing and final artwork review. Keep any personalized story text and likenesses out of Git, public deployments, tests and logs.


### December 19 · Library Tracker (draft)

Scope: Library Tracker, All Apps, Google sign-in and privacy/help. For every existing directory/sign-in/privacy check 1–20, the previous shared findings remain in effect; changes are a generic signed-out app card and whitelisted return route, authenticated count-only query, and static tracker disclosure. No other app, public artifacts, tracker cookies, pricing, endorsements, artwork, tracking, or new providers. All tracker fields are voluntary private account-owned data; no BiblioCommons access, account identifiers, full notices, or AI use. Count polling only runs signed in. Waiting or paused hold expiration is tracked separately from a ready hold's claim deadline, with optional queue position. The prior RLS test passed in CI; re-run with these fields. The tracker is a free parent/adult-facing personal organizer, not an official KCLS service. Revisit all 20 checks when approved live or email integration is introduced. Source reviewed; a CI database test verified synthetic cross-account denial, anonymous denial and owner CRUD; production schema inspection confirmed RLS and no anonymous column access. Device testing, signed-out preview verification, provider log policy and deployed UI verification remain release checks.

Production verification: a clean signed-out session at `/library` redirects to Google sign-in and the public directory shows only a generic locked Library Tracker card. The initial heading fell back to Family Goals; corrected title and hint for this route and added a regression assertion. Authenticated real-device UI review and future automatic feed integration remain open.
