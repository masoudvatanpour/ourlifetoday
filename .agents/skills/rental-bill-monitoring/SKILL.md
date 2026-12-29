---
name: rental-bill-monitoring
description: Monitor rental income, tenant issues, property bills and due dates across all properties.
---

# Rental & Bill Monitoring

Cadence: proactive checks.

- Count all properties before stating any rent total. When owner narrows by property/account, answer for that one only. Same vendor across properties: disambiguate by property/date, flag billing-vs-job-site mismatches.
- Rental sheets append-only; never overwrite existing data, new tabs for cleanup.
- Bill alerts only on missed due date, 1–2 days after bill email. Autopay items: confirm debit expected, don't nag.
- Tenant messages are drafts until owner approves exact text and recipients.
- Personal/financial/tenant data only in Supabase behind RLS, never public repo files.
