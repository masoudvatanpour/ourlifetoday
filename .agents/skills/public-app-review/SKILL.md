---
name: public-app-review
description: Review each Our Life Today public app against the 20 privacy, consent, accessibility, consumer protection and content rights checks. Use when adding or changing features, apps, games, assets, forms, accounts, vendors, pricing, tracking, AI, browser storage, permissions, deployment settings or public visibility. Also use for pre-release and signed-out reviews.
---

# Public app review

Use this skill before designing a change and again on the resulting build. The project review lives at [docs/public-app-review.md](../../../docs/public-app-review.md). Treat it as dated evidence. Check the actual change, including failure paths.

## Define the audience and boundary

- Start from `src/lib/apps.js`, `src/App.jsx`, `public/`, `api/`, `vercel.json` and the built files. Check other relevant routes, previews, legacy links, functions and redirects. Include routes that have no card.
- List each affected app, its purpose, likely ages and locations, intended audience, data controller or operator if known, revenue model and vendors. Identify public, signed-in and Studio access separately. Test signed-out direct URLs in a clean session, then use authorized test identities for private boundaries.
- For each input, trace what enters the browser, where it goes, who receives it, which account or device can see it, how long it stays and how to remove it. Include provider logs, cookies, Web Storage, IndexedDB, uploaded media and AI providers. Use synthetic data. Never put real children's recordings, identifiers or credentials in test fixtures.
- If an app is entirely private and has no public effect, document the negative test and handle its own privacy and security requirements. Re-run the full review before broadening access.

## Review all 20 points per affected app

For every point record **Observed**, **Action**, **Verify** or **N/A**, with evidence or a reason. Observed means the stated behavior was checked, not legal approval. A conditional finding needs a trigger for re-review. Separate shared findings from app-specific exceptions.

1. **Privacy policy** — Compare actual collection, purposes, providers, retention, deletion, contact, children and sharing with an accessible notice. Check direct entry and the moment of collection.
2. **Terms and conditions** — Check usage rules, licenses, accounts, submissions, service limits, age rules and whether the flow needs evidence of acceptance. Do not invent legal terms.
3. **Cookie policy** — Inventory cookies and similar storage by purpose, host, duration and user controls. Include local recordings, service workers, auth sessions and third-party requests.
4. **Cookie consent** — Classify each purpose under applicable rules. Where consent is required, check prior blocking, equal refusal, withdrawal, persistence and no unapproved requests. Avoid an unnecessary banner.
5. **Refund policy** — Check purchases, trials, donations, digital delivery, renewals, cancellation, prices and statutory rights. For a free app with no transaction, record why this does not apply.
6. **Form consent** — Check just-in-time purpose and lawful basis, optional marketing choices, account terms, age and parental requirements. Test denied permission and cancellation. Browser permission is separate from legal consent.
7. **Only necessary data** — Justify every field, permission and recipient. Test missing scripts, validation failures, URL leakage, shared devices, retention, deletion and account isolation.
8. **Analytics tracking** — Check source and runtime for analytics, pixels, advertising, replay, error telemetry, host logs and provider settings. Compare fresh, accepted, refused and revoked states where applicable.
9. **Third-party embeds** — Inventory fonts, iframes, scripts, CDNs, video, social widgets, SSO and AI calls. Distinguish local embeds, outbound links and automatic requests. Check fallback, disclosures and gating.
10. **Accessibility** — Use WCAG 2.2 AA as the engineering target. Check semantics, zoom and reflow, screen-reader output, focus, timing, motion, audio alternatives and nonvisual gameplay.
11. **Alt text** — Check informative images, controls, icons, SVG and canvas. Describe meaningful content or provide an equivalent. Hide decorative content from assistive technology.
12. **Color contrast** — Measure text, controls, focus and states against rendered backgrounds. Aim for 4.5:1 ordinary text, 3:1 large text and 3:1 for necessary non-text graphics. Include non-color cues. Manually verify gradients.
13. **Keyboard-friendly forms** — Use Tab, Shift+Tab, Enter, Space, arrows and Escape as appropriate. Check labels, errors, autocomplete, dialogs, focus return and alternatives to pointer-only interaction.
14. **Clear button labels** — Check visible labels and accessible names. Clarify recording, sending to AI, uploading, saving, deleting, purchasing, external navigation and irreversible actions before the click.
15. **Remove fake reviews** — Verify authenticity, permissions, incentives, paid relationships, moderation and aggregate ratings. Check demo or seed content before release.
16. **Unsupported claims** — Substantiate counts, benefits, privacy promises, outcomes, safety, accuracy, prices and AI claims. Describe limitations and avoid guarantees.
17. **Business details** — Verify operator identity, contact, support, privacy rights channel and required legal disclosures. Never infer an address or publish a personal contact without authorization.
18. **Image copyright** — Record provenance, permitted uses, releases and attribution for images, fonts, characters, text, audio, recordings, generated assets and dependencies. Check consent for identifiable people.
19. **Applicable local laws** — Match operator location, targeted users, ages, products, data, thresholds and exemptions to current primary sources. Flag unresolved jurisdiction, children's privacy and regulated data for qualified review.
20. **Other legal risks** — Check child safety, third-party terms, AI reuse, security, exposed static files, abuse, tenant or health information, cross-border transfers, public repositories, prior releases and incident response.

## Verify and record

1. Compare the built page against the record. Load it with a fresh profile and test direct links, mobile and desktop. Look at requests before interaction, after each permission choice and after sign-out. Check storage and deletion. Use local mocks for vendors with side effects.
2. Test the feature with keyboard only, zoom, denied permissions, blocked optional scripts and synthetic inputs. Run an accessibility scanner if available and verify its findings manually. Document skipped devices and states.
3. For each affected app, update the relevant column or add a 20-row section using the [template](review-template.md). Include dated evidence, risks, next actions and what remains unverified. Keep private evidence outside the public repository.
4. Run `npm run verify`. Add a focused regression test for observable behavior when possible. The coverage test checks the inventory and checklist structure. It cannot establish consent, legal applicability or accessibility.
5. Summarize the results by app, prioritize material risks and identify which changes require business facts or legal review. Never claim the site is lawsuit-proof. Do not publish a legal policy, enable trackers, make a paid request or release private content solely to perform an audit.
