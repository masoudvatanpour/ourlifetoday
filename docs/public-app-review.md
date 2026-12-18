# Our Life Today public app review

**18 December 2026 · Baseline `eff2d17` with the Story Builder privacy fix · Engineering review**

Use all 20 questions when features change. A shared privacy notice with short sections for each app is a sensible first step. Keep important explanations beside sign-in, recording and other collection points. The evidence does not justify a blanket consent banner or a refund policy for free games. Confirm hosting, storage purposes, audiences and applicable laws before deciding.

## What to do first

1. **Engineering · Story Builder.** The sentence field now has no submission name. This keeps text out of the URL even if the script fails. Preserve that behavior when adding features. Handling of historical logs still needs operator review.
2. **Owner and privacy reviewer · All entry points.** Establish the operator and a monitored privacy, support and removal channel. Confirm actual logging, retention, subprocessors, markets and audience ages. Publish a reviewed plain-language notice where visitors enter, including directly opened games. Include a short parent-facing section. Do not guess contact details or age thresholds.
3. **Engineering and content owner · Child-facing pages.** Remove unnecessary third-party fonts, explain shared-device recording before capture, and confirm rights for characters, stories, names, illustrations, fonts and family likenesses. Verify which files are original, commissioned, licensed or generated. Avoid adding trackers or sending voices to another service without a fresh review.
4. **Design and engineering · Access.** Restore zoom, correct the three invalid accessible names, improve focus when opening and closing stories, and verify keyboard operation, canvas alternatives and contrast. Retest with VoiceOver and an actual phone.
5. **Site owner · Separate homepage.** Reconcile the older links on `www` with the intended current destinations. The root domain redirected to `www`, which is outside this checkout. Its links currently lead visitors through different access flows.

No evidence of a checkout, paid trial, advertising pixel or testimonial section appeared on the main public app paths tested. A limited browser run cannot establish what providers retain server-side. No legal determination is made here.

## Twenty checks by surface

**Observed** means the stated behavior was seen. **Action** identifies a gap. **Verify** means evidence or a decision is missing. **N/A** includes the current reason. Reopen it if the feature changes. The directory and login are reviewed separately because they process different information.

| # | Check | All Apps | Google sign-in | Little Wins Arcade | Little Wins Storybooks | Separate www homepage |
|---|---|---|---|---|---|---|
| 1 | Privacy policy | Action · Link a notice covering search, sessions and hosting. | Action · Before Google, explain account details, recipients, purpose and removal. | Action · Provide parent-friendly notice on direct game entry too. | Action · Retain the local-audio notice and link full privacy details. | Action · No visible policy link found. Cover fonts and destination sites. |
| 2 | Terms and conditions | Verify · Shared site rules and scope of linked services. | Verify · Account sharing, deletion and usage rules. | Verify · Family use, age expectations and reuse of games. | Verify · Rights to imported voices, artwork and text. | Verify · Identify which terms cover linked sites. |
| 3 | Cookie policy | Action · Document persistent Supabase sessions and hosting storage. | Action · Document temporary return path, session persistence and Google’s separate handling. | Verify · No game storage found. Confirm host logs, fonts and shared-origin storage. | Action · Explain IndexedDB per browser and origin, persistence and deletion. | Verify · No cookies observed on the first visit. Check providers. |
| 4 | Cookie consent | Verify · No optional tracker seen. Classify any host tools. | Verify · Distinguish requested login storage from optional tracking. | Verify · Inspect external font requests and any future tracking before use. | Verify · Check device storage rules for requested playback and database creation on opening a book. | Verify · Assess external fonts and optional scripts before adding a banner. |
| 5 | Refund policy | N/A · Free directory. | N/A · No paid registration. | N/A · No purchases found. | N/A · No paid books found. | N/A · No sale on the landing page. |
| 6 | Form consent | Observed · Search filters locally. No marketing form. | Action · Explain the data flow. Keep marketing choices separate from sign-in. | Observed · Story Builder handles sentences locally. Avoid soliciting personal details. | Action · Ask users to record or import only with permission. Review child voice rules. | N/A · No input or form observed on landing. |
| 7 | Only necessary data | Observed · No account needed for browsing or search. | Verify · Confirm Google scopes, account fields, access and retention. | Observed · The fallback omits typed sentences from submission. | Verify · Page clips have delete controls. Check imported audio, duration and retention. | Verify · Justify remote fonts and server logs. |
| 8 | Analytics tracking | Verify · No client analytics seen. Check Vercel settings. | Verify · Check provider logs and ensure callback URLs are redacted. | Verify · No analytics found in the game source or launch tests. | Verify · No playback or recording telemetry seen. Keep audio out of logs. | Verify · Font hosts contacted. No analytics identified on load. |
| 9 | Third-party embeds | Observed · No external requests on clean directory load. | Observed · Google via Supabase starts on request. Provider flow untested. | Action · Players are same-origin frames. Dino Egg Adventure requests Google Fonts. | Observed · Bundled artwork and local audio. No remote player found. | Action · Review Google Fonts and the four outbound domains. |
| 10 | Accessibility | Verify · Test zoom, tab selection and announcements for changing results. | Verify · Test error, pending and return states with a screen reader. | Action · Zoom limits, game state alternatives, timing and motion need review. | Action · Move focus into the reader and back to the selected book. | Action · Scanner flagged viewport restrictions. Test magnification. |
| 11 | Alt text | Observed · Text names apps. Decorative icons are hidden. | Observed · The garden and Google icon are decorative beside text. | Verify · Card titles are text. Provide equivalent state for canvas games. | Verify · Covers have titles. Check whether empty-alt scene art conveys unique story information. | Observed · No missing image alt attributes detected. Check meaning. |
| 12 | Color contrast | Verify · No automated violation on entry. Check gradients and focus manually. | Verify · No automated violation on entry. Check error and disabled states. | Verify · 13 game launches flagged. Confirm against rendered backgrounds. | Verify · Check scene text, page indicators and recording states. | Verify · Two elements flagged in the live scan. |
| 13 | Keyboard-friendly forms | Observed · Search, results and empty-state Clear search worked by keyboard. | Observed · Tab reached All apps then Sign in with Google. | Action · Check full play and exit. Escape did not close the game dialog. | Action · Keyboard activation worked, but focus fell to the document on first open and return. | Verify · Keyboard navigation and destination focus need manual testing. |
| 14 | Clear button labels | Observed · Search and locked destinations are labeled. | Observed · Provider named and directory return available. | Action · Correct invalid group labels on Ice and Word. Test icon-only controls. | Action · Explain automatic save after two minutes and clarify when Listen becomes available. | Action · Match labels to real destinations, including the legacy rental login. |
| 15 | Remove fake reviews | N/A · No reviews seen. | N/A · No endorsements. | N/A · No testimonials found. | N/A · No ratings found. | N/A · No reviews identified on landing. |
| 16 | Unsupported claims | Observed · The count of 34 games matches the catalog. | Verify · Avoid promising sessions last forever. | Verify · Substantiate educational or age claims before use. | Action · Listening requires an existing family clip or imported file. Clarify the card. | Verify · Compare service descriptions with actual redirects. |
| 17 | Business details | Action · Add verified operator and contact information. | Action · Add account help and removal contact. | Action · Make parent support reachable without login. | Action · Add help for deletion and rights concerns. | Action · No visible contact route found in this check. |
| 18 | Image copyright | Verify · Icons, bundled fonts, brand art and notices. | Verify · Google brand requirements and original illustration. | Verify · Game art, music, sprites, fonts and dependencies per title. | Verify · Six books, text, character likenesses, covers and recording permissions. | Verify · Brand, font licenses and graphics on this separate deployment. |
| 19 | Applicable local laws | Verify · Locations, commercial status and scope of privacy and access rules. | Verify · Account ages, regions, privacy rights and providers. | Verify · Child-directed service analysis including persistent identifiers. | Verify · Child voice, recording permission and device storage rules by region. | Verify · Responsible entity, actual audience and destination jurisdictions. |
| 20 | Other legal risks | Verify · Shared devices, direct files and historical releases. | Verify · Shared Google identities share access. Confirm revocation and deletion paths. | Action · Audit retained URLs and gesture restrictions. Preserve safe direct links. | Verify · Anyone using that browser profile can replay clips, even after account sign-out. | Action · Separate deployments can expose different content and access controls. |

## Arcade detail

All 34 titles inherit the Arcade column. The table records the specific evidence and next check for each title. Paths are relative to `/games/`. Launch checks do not establish accessibility throughout a game. **Contrast** means an automated warning requiring manual verification. In Four in a Row, for example, the scanner assumed white behind text that visibly sat on a dark gradient.

| Path | Game | Individual finding or next check |
|---|---|---|
| `?mode=free` | Memory Match | Both free and timed modes loaded. Preserve untimed play and announce matched pairs. |
| `four/` | Four in a Row | Contrast. Preserve column keys and provide board state beyond color. |
| `checkers/` | Checkers | Contrast. Verify keyboard selection and legal-move announcements. |
| `reversi/` | Reversi | Contrast. Verify cell names, turns and color-independent markers. |
| `mines/` | Minesweeper | Contrast. Check flags and hidden cells without long press. |
| `basketball/` | Court Basketball | Contrast. Verify slider names, shot feedback and canvas alternative. |
| `bowling/` | Ten-Pin Bowling | Contrast. Check slider control and a text score equivalent. |
| `freekick/` | Free Kick Football | Check adjustable controls and nonvisual shot outcomes. |
| `parking/` | Parking Practice | Verify steering and collision cues without relying on canvas alone. |
| `sailing/` | Sailing Regatta | Verify keyboard steering and nonvisual wind and course cues. |
| `fishing/` | Lake Fishing | Check range control and a nonvisual cue for catches. |
| `cloud/` | Cloud Hopper | Contrast. Check motion alternatives and keyboard timing. |
| `ice/` | Penguin Ice Slide | Invalid accessible name on `#board`. Use suitable semantics and verify the board state. |
| `firefly/` | Firefly Orchestra | Check equivalent visual and sound cues and keyboard input. |
| `robot/` | Robot Relay | Contrast. Verify command feedback and keyboard sequencing. |
| `animal/` | Guess the Animal | Verify clues, choices and feedback with a screen reader. |
| `spy/` | I Spy | Review equivalent clues for visual search tasks. |
| `story/` | Story Builder | Checked synthetic text with the script running and blocked. The browser omitted the sentence from requests in both cases. |
| `guinea/` | Guinea Pig Café | Viewport limits zoom. Verify enlarged controls. |
| `dino/` | Dino Egg Adventure | External font requests. Check all eight canvas levels, fallback fonts and input methods. |
| `heroes/` | Three Heroes Star Adventure | Viewport limits zoom. Check keyboard alternatives and canvas state. |
| `detective.html` | Mystery at Moonlight Manor | Contrast. Verify choice labels and focus between scenes. |
| `dragon.html` | Dragon Academy | Contrast. Verify choice labels and focus after updates. |
| `orbit/` | Orbit Rescue | Contrast. Check instructions and nonvisual position cues. |
| `lander/` | Moon Lander | Contrast. Verify keyboard control and landing feedback. |
| `snake/` | Neon Snake | Contrast. Test direction pad, motion and score announcements. |
| `prism/` | Prism Break | Check keyboard paddle control and equivalent progress cues. |
| `maze/` | Maze Explorer | Check direction controls and position announcements. |
| `mosaic/` | Mosaic Flip | Review color-independent tile state and keyboard activation. |
| `river/` | River Crossing | Verify crossing choices and status updates without a pointer. |
| `garden/` | Garden Flow | Check tile labels and keyboard interaction. |
| `pattern/` | Pattern Pop | Verify patterns have non-color cues and usable timing. |
| `word/` | Word Scramble | Invalid accessible names on `#answer` and `#letters`. Check keyboard entry and correction. |
| `math/` | Dino Math | Viewport limits zoom. Verify readable problems and keyboard answers. |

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

### Evidence and limitations

- Checked the current source, Vite build with synthetic auth configuration, and separate fresh browser visits to the live roots of `ourlifetoday.vercel.app`, `kids.ourlifetoday.com`, `www.ourlifetoday.com` and the legacy links. No real sign-in, payment or private records were needed. The first two hosts showed the same public directory. No public policy link was visible on those roots.
- Chromium at 390 px with axe-core 4.10.3 on 58 local states, including the 33 standalone games, two Memory Match modes, shelf, twelve reader states and public or login entrances. External requests were intercepted locally. Also sampled keyboard navigation at 320 px. These checks do not replace physical device, screen reader, 200% zoom, keyboard-only completion, regional consent and provider configuration reviews.
- In the directory, search filtered locally. The no-results clear button worked with Tab and Enter. Login tab order reached All apps then Sign in with Google. See `src/pages/AllApps.jsx`, `src/pages/Login.jsx`, `src/lib/AuthContext.jsx` and `src/lib/supabase.js`.
- Arcade uses titled local frames. The explicit exit restored focus to the launch link. The shared player cancels Escape and limits touch gestures. The three zoom flags and three invalid names are separate from the 13 contrast warnings. See `public/games/player.js`, `player.css`, individual game pages and `story/story.js`.
- The Book reader moved focus to the document body on first open and return. A synthetic clip survived a reload, could be deleted and produced no audio upload in the test. The on-device warning is useful. See `public/stories/index.html` and `narration.js`.
- No production provider logs, vendor agreements, licenses or permission records were supplied. The operator, commercial status, countries served, audience ages, retention periods and verified contact remain open. Recheck after a vendor, audience, ownership, data or feature change.

### Primary references for the next decision

- [FTC COPPA guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) and [the rule](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa). Determine who collects or receives information, including identifiers and children's voices. Local-only recording and uploading audio to a provider are different data flows.
- [EU online privacy guidance](https://europa.eu/youreurope/business/dealing-with-customers/data-protection/online-privacy/index_en.htm) and [GDPR scope](https://europa.eu/youreurope/business/dealing-with-customers/data-protection/data-protection-gdpr/index_en.htm). Assess purposes and applicable national storage rules before enabling nonessential storage.
- [California online privacy disclosure law](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=22575.&lawCode=BPC) and [Washington consumer health data guidance](https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy). Check actual scope, data categories and exemptions.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [US Department of Justice guidance](https://www.ada.gov/resources/web-guidance/). WCAG AA is an engineering target here. Legal obligations vary with the service and jurisdiction.
- [FTC reviews and endorsements](https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers), [claim substantiation](https://www.ftc.gov/business-guidance/resources/advertising-faqs-guide-small-business) and [US Copyright Office](https://www.copyright.gov/what-is-copyright/).
