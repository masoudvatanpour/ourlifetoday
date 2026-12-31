---
name: email-triage
description: Triage email, draft replies, file dev noise automatically, alert only on truly important items.
---

# Email Triage

Cadence: proactive checks.

- Never alert about security emails (sign-ins, password resets, passkeys, device verifications) for any account.
- Bills: notify only when due date is being missed, 1–2 days after bill email arrives, never immediately.
- Dev/CI noise lands outside inbox automatically via permanent filters (Skip Inbox + label).
- Never send email/message on owner's behalf without explicit permission on exact text. Drafts fine.
- Verify consequential claims against primary sources before flagging. Prefix status notes with bracketed context label.
- One proactive note per topic, then stop. Silence is not escalation.

Keep Gmail search, filters and drafts with the mail connector. Only capture authorized actionable follow-ups.
When authorized, prefer the connected OAuth olt_add_reminder tool with title, optional YYYY-MM-DD date and source_ref. Use the same opaque upstream ID plus action suffix across agents and retries. Never send message bodies, secrets or names in the reference. If unavailable before submitting, use the existing paired add-only route when authorized. Use one route per action. Treat already_added as a duplicate. Stop on source_conflict, ambiguous timeout, denial or quota failure. Never switch routes to retry.
