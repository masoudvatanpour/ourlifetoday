---
name: school-calendar-sync
description: Build kids' school events into family calendar from school email, deduped, with reminders for action items.
---

# School Calendar Sync

Cadence: Mon–Fri 7:15 AM America/Los_Angeles. Silent on routine success.

- Scan school email since last watermark (include Spam for known lesson-plan senders until never-spam filter confirmed). Bounded search only.
- Calendar event only for important day / tight deadline: closures, half days, early pickups, conferences, field trips, picture/spirit days, registration cutoffs. Reminder-only for action items: forms, supplies, fees, optional sign-ups. Nothing for random updates.
- Dedupe same date+event. Private events, no guests. Source/action in description, stable ref linking calendar event and reminder.
- Never guess one school's dates from another's. Snack-day type items: extract exact date/items from lesson-plan PDFs, Family event with day-before 6 PM + day-of 7 AM alerts plus linked reminder.
- Chat only same-day urgent, deadline within 48h, or failure. Prefix `[School]`.

Keep events and timed alerts in the calendar connector. Capture authorized action items as reminders. Use a distinct stable reference for each action within a message.
When authorized, prefer the connected OAuth olt_add_reminder tool with title, optional YYYY-MM-DD date and source_ref. Use the same opaque upstream ID plus action suffix across agents and retries. Never send message bodies, secrets or names in the reference. If unavailable before submitting, use the existing paired add-only route when authorized. Use one route per action. Treat already_added as a duplicate. Stop on source_conflict, ambiguous timeout, denial or quota failure. Never switch routes to retry.
