---
name: olt-benefits-hub
description: "Maintain private Benefits Hub employer plans, tax-year contribution forecasts, 401(k), HSA, dependent care FSA, ESPP, insurance, deadlines and contribution math."
---

# Benefits Hub

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Inspect `src/pages/Benefits.jsx`, `src/pages/Benefits.css`, `src/lib/benefits.js`, `src/pages/AllApps.jsx`, and `supabase/migrations/20261221213856_benefits_hub.sql`. `/benefits` is Super admin only in My Studio. Gate both route and badge and apply 20261226200000_benefits_super_admin.sql. Plans (`benefit_years`) and tasks (`benefit_tasks`) are account-owned; preserve optimistic-concurrency `revision` checks rather than overwriting a concurrent edit.

- Use the pure calculation helpers and tests rather than embedding arithmetic in JSX. Keep blank/unknown values distinct from zero. Combine employee retirement deferrals across employers plus other deferrals, not employer match; include employer HSA deposits and applicable coverage-month proration/verified overrides; use household dependent-care totals and filing-status limits. Project from eligible remaining pay, not gross annual compensation. No forecast certainty if inputs or limits are missing.

- Keep ESPP cash deductions separate from grant-date purchase-rights value; only group employers explicitly marked related. Verify any new tax-year federal limits/correction deadlines against current authoritative IRS/statutory sources and explain limitations; do not extrapolate unknown years or assume plan-specific rules. The app provides tracking/estimates, not payroll changes or filing instructions.

- Keep all employer-specific amounts, dates, notes and account details user-entered in private records, never seeded or exposed through Ask, public cards, widgets, or generic notifications. Match attention badge criteria to incomplete urgent tasks or tasks due on/before the Pacific date, across years. Benefits uses `counterToday`, which shares `dateUtils.today()` with Family Goals, Counters and Library. Preserve dirty-form refresh confirmation and failed-save messaging.

- Run `node --test tests/benefits.test.js tests/benefits-rls.test.js`; cover incomplete inputs, known excess, concurrent revisions, multi-employer grouping, HSA months, filing status, tax-year rollover, urgent/overdue tasks and signed-out/cross-account access.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
