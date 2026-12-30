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

Where authorized, use olt_list_properties (follow nextOffset) for exact property IDs and olt_rental_summary(month, optional property_id) for monthly USD totals. Confirm the property count. Estimates use current occupancy and lease overlap without proration. Recorded income cannot establish a bank deposit. Use olt_add_expense or olt_add_rental_reminder only for an explicitly authorized entry with exact property_id, title, date and opaque source_ref, plus amount for expenses. Never guess a property. Preserve the existing sheet workflow without mirroring records to a second ledger by default. Never resubmit an uncertain write through another route.
