# QELVYRO — Build, Manage, Grow

QELVYRO is a multi-tenant business workspace built with static HTML/CSS/JavaScript and Supabase. The existing application includes customer workspaces, business records, team access, billing foundations, owner-console pages, Supabase Edge Functions and automated checks.

## Critical database safety notice

**The supplied production project already has migrations 001–024 applied. Do not run `supabase/setup_all.sql` or migrations 001–024 against that project. Do not reset Supabase, drop/truncate tables, recreate the project, or overwrite user/business data.** The migration files are retained as source history and for disposable test environments only. Use the read-only `supabase/diagnostics.sql` to inspect a live project. Any future migration must be additive, reviewed, tested against a disposable copy, backed up, and explicitly approved before application.

## Repository map

| Path | Purpose |
|---|---|
| `assets/js/config.js` | Public Supabase URL and publishable/anon key; never place secrets here |
| `assets/js/config.example.js` | Safe configuration template |
| `supabase/migrations/001–033` | Historical and additive schema migrations; live applied state is only partly owner-reported and must be verified read-only |
| `supabase/diagnostics.sql` | Read-only live-project diagnostics |
| `supabase/functions/` | Optional Edge Functions; require separately configured secrets and live verification |
| `app/` | Customer workspace application |
| `admin/` | Owner/staff console surfaces |
| `tests/` and `supabase/tests/` | Mock-browser, unit and SQL security tests |
| `BACKEND_FEATURE_MATRIX.md` | Status of every major backend capability and verification level |
| `BACKEND_ROUTE_AND_FEATURE_MAP.md` | Frontend workflows mapped to RPCs, tables, policies and Edge Functions |
| `BACKEND_SECURITY_REPORT.md` | Source-review findings, severity and remediation |
| `BACKEND_TEST_REPORT.md` | Executed checks and blocked integration tests |
| `BACKEND_OPERATIONS_RUNBOOK.md` | Secrets, deployment, migration, payment, email and recovery procedures |
| `API_CONTRACTS.md` | Browser RPC and Edge Function contract overview |
| `MIGRATION_REVIEW.md` | Historical migration review and proposed migration 034 |
| `BACKEND_PROGRESS.md` | Backend implementation status and blockers |
| `QELVYRO_IMPLEMENTATION_STATUS.md` | Earlier audit and handover |

## Local verification

Requires Node.js 22.6+, Python 3, Playwright and its Chromium browser. Run `npm run check` for static validation, `npm run test:unit` for static checks plus the nine unit tests, and `npm test` for the full unit plus mock-browser suite. Browser tests require a working Playwright Chromium installation and local browser navigation permission. SQL/RLS tests require a **disposable local PostgreSQL/Supabase test environment**; never run test stubs or destructive tests against production.

## Secrets and deployment

Keep `.env`, service-role keys, database passwords, payment secrets, webhook secrets, SMTP credentials and API tokens out of Git and browser bundles. The browser may contain only the Supabase URL and public publishable/anon key. Set Edge Function secrets in Supabase. Do not enable live payment methods until merchant eligibility, provider documentation, signatures, settlement and sandbox behavior have been verified.

No production deployment, live database mutation, migration, or payment activation is authorized by this repository handover.

## Frontend v6
See FRONTEND_DESIGN_SYSTEM.md, FRONTEND_CHANGELOG.md and FRONTEND_QA_REPORT.md. Preview: `python3 -m http.server`. Checks: `npm run check`, `npm run test:unit`, `npm test`.

## Frontend completion status (2026-12-26)

This repository is **not certified complete** against `QELVYRO_ADVANCED_FRONTEND_MASTER_PROMPT.docx`. The current evidence audit and requirement-by-requirement status are in `FRONTEND_COMPLIANCE_MATRIX.md`, `FRONTEND_QA_REPORT.md`, and `FRONTEND_PROGRESS.md`. `npm run check` passed in the recorded environment; unit tests passed, but the Playwright browser suite was blocked by local browser navigation restrictions. Do not treat historical QA claims as newly reproduced results. Complete the remaining route redesign, visual screenshots, accessibility and functional QA before creating a final delivery ZIP.


## Frontend transformation status — 2026-12-26
The latest frontend pass adds responsive navigation, a connected-operations homepage illustration, redesigned About/Security layouts, a nine-area interactive sample feature explorer, a database-only pricing catalogue (no hard-coded fallback limits), and visual refinements to auth, workspace, team, billing, admin and app utility surfaces. It adds keyboard navigation for team/admin tabs, skip links across app/auth/account/CMS/check/admin pages, visible access-denied messaging, confirmed self-leave and confirmed feature-gate changes. The service-worker shell cache is `qv-shell-v68`. Latest `npm run check` passes (235 files); `npm run test:unit` passes all 11 unit-test files. `npm test` remains blocked at Playwright navigation in this environment. Workspace dialogs now have heading-based accessible names and keyboard focus containment/restoration; dynamic list/detail/editor routes have additional responsive layout rules. The full master-prompt acceptance scope is **not yet complete**: browser E2E navigation is blocked in this environment, no screenshots have been verified, and app/admin route-level visual and functional QA remains outstanding. See `FRONTEND_PROGRESS.md`, `FRONTEND_COMPLIANCE_MATRIX.md`, and `FRONTEND_QA_REPORT.md`.


## Backend completion status (2026-12-26)

The backend source has received a security-hardening pass for receipt verification and invitation email. Proposed migration `034_owner_scoped_receipt_verification.sql` is **NOT APPLIED** and must be tested on a disposable Supabase project before deployment. `npm run check` and `npm run test:unit` pass; full browser E2E is blocked by the environment, and SQL/RLS, live Supabase, provider sandbox, email delivery, scheduler and backup restore have not been verified. Coupon checkout redemption, full CMS/media and advanced support workflows remain incomplete. This source package is not production-certified and no final integrated ZIP is issued. See `BACKEND_PROGRESS.md` and the backend reports.

## Live admin updates

Platform admin, public brand, pricing catalogue and published CMS changes use the RLS-protected Supabase Realtime event feed. See `BACKEND_LIVE_UPDATES.md` and proposed migration `supabase/migrations/035_live_platform_updates.sql`. This includes RLS-scoped platform, public and workspace events plus immutable published CMS snapshots. Apply migration 035 only after disposable-project testing and review of the actual target migration state; it has not been applied or live-verified here.
