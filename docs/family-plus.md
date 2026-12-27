# Family Plus preview

The default build shows the plans without checkout. Current access is preserved. Production rejects the billing endpoint and disables the client flag. No migration is needed for the public pricing and SEO preview.

## Isolated sandbox setup

1. Use a dedicated preview deployment with a fixed HTTPS origin and a separate disposable Supabase project. Keep its secrets scoped to the trusted branch. Configure its Google callback and existing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Apply the repository migrations including 20261227210000_family_plus_sandbox.sql there. Insert one true row into public.plus_preview only in that disposable project. Remove the row to restore normal rental access. Never reuse the production database or account data.
2. In a dedicated Stripe sandbox create Family Plus with two licensed flat recurring USD prices, $4.99 monthly and $39.99 yearly. Enable the hosted portal for payment methods, invoices, cancellation and switching between these two prices. Validate the portal configuration and trial behavior before sharing the preview.
3. Send checkout.session.completed and customer.subscription.created, updated and deleted events to /api/billing. Ensure Stripe can reach this endpoint. The function verifies the unmodified body, then reads the latest subscription. Redeliver failed events after correcting configuration. Do not forward live events.
4. Configure server-only BILLING_ORIGIN (origin without trailing slash), BILLING_SANDBOX_SERVICE_KEY (isolated Supabase service role), STRIPE_SECRET_KEY (test), STRIPE_WEBHOOK_SECRET and STRIPE_MONTHLY and STRIPE_ANNUAL (price IDs). Only VITE_BILLING_SANDBOX=true is a public billing switch. Rebuild the preview. Never put secrets in browser variables, logs or chat.
5. With synthetic data, verify signed-out and free users, first trial, declined card, renewal, cancellation, concurrent sessions and recovery after delayed events. Check that only the payer has a portal and only the owner sees aggregate estimates. For a second adult test account add a membership in plus_household using the sandbox console. Confirm separate rental records. Delete that membership and confirm loss of plan access. Membership provisioning is manual in this preview. No automatic legacy grants.
6. Search discovery uses the current kids host. After deployment check the served canonical tags and sitemap, then verify domain ownership in Search Console and submit sitemap.xml. Never submit a preview URL.

## Remaining release work

This branch cannot process real payments. Before a separate live implementation, address adult eligibility, household invitations and removal, opt-in for existing customers, data access after downgrade, refund and renewal disclosures, account deletion, tax settings, billing support, security review and vendor retention. Review privileged rental RPCs, agent and widget paths separately before enforcing paid access there. Verify reliable event replay, checkout concurrency, reconciliation, API quotas and monitoring. Metrics describe the latest subscription per sandbox payer and list-price MRR, excluding trials. They do not measure cash collected or historic churn.
