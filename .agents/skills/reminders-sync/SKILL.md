---
name: reminders-sync
description: Push open items to Our Life Today Reminders app, add-only, deduped, no read-back claims.
---

# Reminders Sync

Cadence: on demand as open items arise.

- Push items waiting on owner, deadlines, follow-ups to Reminders app without asking each time. This covers reminder adds only, not other writes/sends.
- Add-only: no read-back, never claim in-app check-offs are visible. Completions learned in chat/email/calendar update local ledger to resolved; owner clears in app.
- Dedupe by title+date in local ledger before every push. Reworded item = new reminder, only re-push if owner wants new version.
- Pairing per app/per agent for separate revocation; tokens only through secure vault, never chat/repo. Append, never overwrite another agent's connection.

Keep the local ledger and add-only boundary. Do not read lists to verify an addition.
When authorized, prefer the connected OAuth olt_add_reminder tool with title, optional YYYY-MM-DD date and source_ref. Use the same opaque upstream ID plus action suffix across agents and retries. Never send message bodies, secrets or names in the reference. If unavailable before submitting, use the existing paired add-only route when authorized. Use one route per action. Treat already_added as a duplicate. Stop on source_conflict, ambiguous timeout, denial or quota failure. Never switch routes to retry.
