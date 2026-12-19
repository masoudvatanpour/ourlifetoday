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

| # | Check | All Apps | Google sign-in | Little Wins Arcade | Little Wins Storybooks | Separate www homepage | Privacy & help | Notifications | Reminders notification boundary | Rental Brain notification boundary | Workout notification boundary | School Week notification boundary |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Privacy policy | Observed · Shared notice covers search, hosting and sign-in. | Observed · Explains shared access and recipients before Google. | Observed · Catalog and standalone play link family guidance. | Observed · Local playback, retention and deletion explained. | Action · No visible policy link found. Cover fonts and destination sites. | Observed · Describes current app flows. | Observed · Explains read scopes and disconnection; verify provider retention. | Observed · Titles and dates only, opt-in assistant read. | Observed · Reminder titles and dates only; tenant and financial fields excluded. | Observed · The notice explains new workouts and versioned read receipts; no plans in alerts. | Observed · Notice describes generic school reminders without student or school details. |
| 2 | Terms and conditions | Verify · Site use guidance available. Confirm legal terms. | Verify · Rules on shared sign-in and age need review. | Verify · Family use, age expectations and reuse of games. | Verify · Rights to imported voices, artwork and text. | Verify · Identify which terms cover linked sites. | Verify · Usage guidance only. Review terms with counsel. | Verify · Provider terms and account age restrictions. | Verify · Existing account terms. | Verify · Existing account terms. | Verify · Existing terms and workout import rights. | Verify · Existing family terms and parent/account rules. |
| 3 | Cookie policy | Observed · Shared notice explains browser sessions. | Observed · Tab return, persistent session and Google cookies explained. | Verify · No game storage found. Check hosting logs. | Observed · Local database scope and deletion explained. | Verify · No cookies observed on the first visit. Check providers. | Observed · Documents storage, sign-out and clearing. | Observed · Transient in-memory feed; read receipts account-scoped on server. Existing session only. | N/A · No added storage. | N/A · No added storage. | Observed · Per-account version receipts on server, not browser storage. | N/A · No new browser storage; items remain in existing records. |
| 4 | Cookie consent | Verify · No optional tracker seen. Classify any host tools. | Verify · Distinguish requested login storage from optional tracking. | Verify · No remote fonts observed. Check new features before release. | Verify · Check local storage rules. Read-only visits avoid database creation when enumeration is supported. | Verify · Assess external fonts and optional scripts before adding a banner. | N/A · No storage script or optional vendor. | Verify · Verify hosting logs; no added optional cookie. | N/A · No new storage or trackers. | N/A · No new storage or trackers. | Verify · No new tracking code; review provider logs. | N/A · No new tracking or storage. |
| 5 | Refund policy | N/A · Free directory. | N/A · No paid registration. | N/A · No purchases found. | N/A · No paid books found. | N/A · No sale on the landing page. | N/A · No sale. | N/A · No payment or checkout. | N/A · No payment. | N/A · No payment. | N/A · No charge for notifications. | N/A · No charge. |
| 6 | Form consent | Observed · Search filters locally. No marketing form. | Observed · Data sharing explained before login. No marketing flow. Playback does not require login. | Observed · Story Builder handles sentences locally. Avoid soliciting personal details. | Verify · Permission guidance before capture and import. Review child voice rules. | N/A · No input or form observed on landing. | N/A · No form. | Observed · Explicit per-client scope selection, remove access. | Observed · Sharing is off until paired. | Observed · Sharing is off until paired. | Observed · Opt-in assistant scope; installed icon is optional browser capability. | Observed · Optional separately scoped assistant read access. |
| 7 | Only necessary data | Observed · No account needed for browsing or search. | Verify · Confirm Google scopes, account fields, access and retention. | Observed · The fallback omits typed sentences from submission. | Observed · Page and all-book deletion confirmed. Check shared-device risks. | Verify · Justify remote fonts and server logs. | Observed · Static text with local links. | Observed · Token-derived owner, bounded fields, source counts and list; two-account simulated SQL tests, authenticated API and generic workout/school labels. | Observed · Open reminders only; no child profiles. | Observed · Owner-only open reminder entries; no address, contact, notes, costs. | Observed · Authenticated access; generic date labels, same-day personal override, no plan body. Tests simulate two accounts. | Observed · Owner-scoped, one-off unfinished items only; generic label, hashed source ID and date, no child ID, title or detail. |
| 8 | Analytics tracking | Verify · No client analytics seen. Check Vercel settings. | Verify · Check provider logs and ensure callback URLs are redacted. | Verify · No analytics found in the game source or launch tests. | Verify · No playback or recording telemetry seen. Keep audio out of logs. | Verify · Font hosts contacted. No analytics identified on load. | Verify · No client tracking. Confirm host logs. | Verify · No added analytics in source; check gateway logs. | Verify · Check provider logs. | Verify · Check provider logs. | Verify · No new analytics; provider request logs remain a review item. | Verify · Existing provider logs. |
| 9 | Third-party embeds | Observed · No external requests on clean directory load. | Observed · Google via Supabase starts on request. Provider flow untested. | Observed · Local frames and artwork. Dino now uses local font fallbacks. | Observed · Bundled artwork and local audio. No remote player found. | Action · Review Google Fonts and the four outbound domains. | N/A · No embeds. | Observed · Existing Supabase; no model call from browser polling. | Observed · No new embed. | Observed · No new embed. | Observed · Existing authenticated gym import and Supabase, no AI request caused by viewing. | Observed · Existing Supabase, no new provider. |
| 10 | Accessibility | Verify · Search announces result count. Test real screen readers. | Verify · Test error, pending and return states with a screen reader. | Verify · Zoom limits removed. Check touch, nonvisual state and timing. | Observed · Opening and returning now move focus to the title and selected book. | Action · Scanner flagged viewport restrictions. Test magnification. | Observed · Semantic sections and reflow checked. | Verify · Labelled links and forms, test real screen readers and responsive layout. | N/A · Source UI unchanged. | N/A · Source UI unchanged. | Verify · Open source by date or named Mark read control; verify keyboard and mobile interaction. | N/A · Source UI unchanged; notification links use text. |
| 11 | Alt text | Observed · Text names apps. Decorative icons are hidden. | Observed · The garden and Google icon are decorative beside text. | Verify · Card titles are text. Provide equivalent state for canvas games. | Verify · Scene and character labels added. Check all art against full page text. | Observed · No missing image alt attributes detected. Check meaning. | N/A · No images. | Observed · Icons decorative; textual count and named notice. | N/A · No added images. | N/A · No added images. | Observed · Simple text notification; existing icon not informational alone. | Observed · Text labels; no added images. |
| 12 | Color contrast | Verify · No automated violation on entry. Check gradients and focus manually. | Verify · No automated violation on entry. Check error and disabled states. | Observed · Thirteen launch gradients checked with a minimum text contrast of 5.83 to 1. Retest active play. | Verify · Check scene text, page indicators and recording states. | Verify · Two elements flagged in the live scan. | Observed · No automated flags. | Verify · Check badge and focus in rendered themes. | N/A · No source UI change. | N/A · No source UI change. | Verify · Check workout alert and focus contrast on live devices. | N/A · Source UI unchanged. |
| 13 | Keyboard-friendly forms | Observed · Clear search restores focus to the input. | Observed · Privacy link available before the Google button. | Verify · Escape restores focus to launch control. Complete keyboard play unverified. | Observed · Enter, arrows, Escape and shelf focus tested. | Verify · Keyboard navigation and destination focus need manual testing. | Observed · Native links and section anchors. | Verify · Native controls and links; manual keyboard test pending. | N/A · No source UI change. | N/A · No source UI change. | Verify · Native mark read button; test keyboard focus after update. | N/A · No new source form controls. |
| 14 | Clear button labels | Observed · Search and locked destinations are labeled. | Observed · Provider named and directory return available. | Observed · Ice and Word now have named groups. | Observed · Two-minute save, audio source and delete scope explained. | Action · Match labels to real destinations, including the legacy rental login. | Observed · Destinations named. | Observed · Refresh, mark read, authorize and disconnect labels explicit. | Observed · Source navigation unchanged. | Observed · Source navigation unchanged. | Observed · Mark read does not change training plan; click opens matching day. | Observed · Source link goes to School Week; completion happens in its existing UI. |
| 15 | Remove fake reviews | N/A · No reviews seen. | N/A · No endorsements. | N/A · No testimonials found. | N/A · No ratings found. | N/A · No reviews identified on landing. | N/A · No reviews. | N/A · No reviews. | N/A · No reviews. | N/A · No reviews. | N/A · No review or testimonial. | N/A · No review or testimonial. |
| 16 | Unsupported claims | Observed · The count of 34 games matches the catalog. | Verify · Avoid promising sessions last forever. | Verify · Substantiate educational or age claims before use. | Observed · Directory now describes family recordings. | Verify · Compare service descriptions with actual redirects. | Verify · Compare statements on each release. | Observed · All active items count; urgency separate, error, partial and truncation distinguished; no promised closed-app push. | Observed · Counts derived from active records. | Observed · Counts exclude historical maintenance, income and expenses. | Observed · Version changes notify, timestamp or label changes do not; unknown import is marked partial. No claim of closed-app push. | Observed · Counts match outstanding one-off items; weekly schedule and completed items excluded. |
| 17 | Business details | Action · Add verified operator and contact information. | Action · Add account help and removal contact. | Action · Parent help available. Verify contact. | Action · Deletion help published. Verify rights contact. | Action · No visible contact route found in this check. | Action · Confirm contact before publication. | Verify · Existing operator/contact decisions remain. | Verify · Existing operator/contact decisions remain. | Verify · Existing operator/contact decisions remain. | Verify · Existing operator/contact and rights decisions remain. | Verify · Existing operator/contact decisions remain. |
| 18 | Image copyright | Verify · Icons, bundled fonts, brand art and notices. | Verify · Google brand requirements and original illustration. | Verify · Game art, music, sprites, fonts and dependencies per title. | Verify · Six books, text, character likenesses, covers and recording permissions. | Verify · Brand, font licenses and graphics on this separate deployment. | N/A · System font and text only. | Observed · Existing Lucide icon library; no new assets. | N/A · No new media. | N/A · No new media. | Observed · Reuses existing star icon and workout content without distributing workout plan in new feed. | N/A · No media additions. |
| 19 | Applicable local laws | Verify · Locations, commercial status and scope of privacy and access rules. | Verify · Account ages, regions, privacy rights and providers. | Verify · Child-directed service analysis including persistent identifiers. | Verify · Child voice, recording permission and device storage rules by region. | Verify · Responsible entity, actual audience and destination jurisdictions. | Verify · Jurisdiction and age scope. | Verify · Existing jurisdiction and provider review remains open. | Verify · User-entered titles may be personal. | Verify · User-entered titles may be personal; exclude direct tenant fields. | Verify · Fitness data and provider/legal obligations require review before broader sharing. | Verify · Child-related schedule dates may be sensitive even without identities; verify parent permissions and provider terms. |
| 20 | Other legal risks | Verify · Shared devices, direct files and historical releases. | Verify · Shared Google identities share access. Confirm revocation and deletion paths. | Verify · Direct links, keyboard exit and pinch gestures changed. Test mobile gameplay. | Verify · Anyone using that browser profile can replay clips, even after account sign-out. | Action · Separate deployments can expose different content and access controls. | Verify · Include translations if audience changes. | Verify · Test real auth gateway, token expiry, logging, rate limits and client trust before release. | Verify · Prior retrieved text not revoked; treat as untrusted. | Verify · Prior retrieved text not revoked; treat as untrusted. | Verify · Test hosted authentication and supported installed-app badge behavior; source rights and live gateway need review. | Verify · Do not expand scope to child identifiers or details without new privacy assessment. |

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

### Notification change (December 18, 2026, Pacific time)

Affected signed-out surfaces: All Apps, Google sign-in (including direct
`/notifications` entry), Privacy & help, and the Workout entry. No
notification request is made by a signed-out directory visitor. The
notification route uses the existing session gate and fixed OAuth return path.
The new authenticated API checks the account or scoped client token with
Supabase before reading gym metadata and does not cache results. The gym
import itself is still never copied into the public bundle. The install
manifest uses the existing icon; no service worker or background push is
added. Public games/storybooks, Studio and the child-facing goal views have
no new notifications shown. Reminders, Rental Brain, School Week and Workout
retain their source pages and additionally refresh an optional installed-app
badge after relevant edits. The four scopes are individually revocable; school
and workout notifications omit original text and identifiers. A receipt for an
exact viewed or marked-read workout version is stored per user. No account
IDs, real reminders, child data, private plans or credentials were added to
review evidence. Local tests exercise cross-account and expired/revoked
credentials, version changes, read, overrides, empty and partial data, and
source completion. Local Chromium with synthetic authentication and mocked API confirmed the signed-out directory and deep link do not poll, the merged count changes from two to one after Mark read, the other reminder stays visible, and 1280px/390px pages have no horizontal overflow. The installed badge callback was simulated; actual OS badge support, hosted authentication/gateway, real screen readers, operator identity and legal/provider decisions remain to be checked.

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
