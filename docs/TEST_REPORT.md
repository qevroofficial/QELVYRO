# QELVYRO test report

## Current state
This is a code and schema increment, not a production acceptance sign-off. The latest Actions run was queued at the last check; queued is not a pass. Recheck the PR's final head and record the actual conclusion.

## Added coverage / test scaffolds
- Existing static, unit and mock-browser CI workflow.
- Trial access SQL test scaffold.
- Billing structural checks for RLS, private tables, invoice uniqueness and owner RPC presence.
- Email-template structural checks for RLS and RPC presence.
- Feature-gate structural checks for RLS and RPC presence.

These SQL files have not been executed against the user's Supabase database here. Structural checks do not prove end-to-end authorization or business behavior.

## Manual acceptance still required
- Apply pending migrations in a disposable Supabase project, in numerical order, and verify no data loss.
- Test tenant isolation and every RLS policy with separate owner, admin, staff, accountant, viewer and unrelated-user accounts.
- Trial: one claim, exactly seven days, duplicate prevention, timezone boundaries, exact expiry, pending payment, conversion and owner override audit.
- Entitlements: map a test collection, confirm paid-plan feature allow/deny through actual sync/RLS, verify trial default-enabled features and role restrictions.
- Billing: verify JazzCash signature against current merchant documentation; test success, decline, cancel, duplicate, replay, wrong amount and delayed status. Confirm invoice idempotency. Coupon checkout is not implemented.
- CMS: draft isolation, safe rendering, slug conflicts, publish, revision restore and permission boundaries.
- Email: test configured template rendering, placeholder replacement, deduplication, retry and Resend delivery.
- UI: review 300, 320, 360, 375, 430, 768, 1024, 1280, 1440 and 1920px; keyboard and screen-reader testing.
- SEO/performance: verify canonical/metadata/sitemap/noindex behavior and production performance on the real host.

## Release gate
Do not label production-ready until latest-head CI passes, database/RLS tests pass in a disposable project, external integrations are verified, and the owner walkthrough has evidence. No live migration, deployment or payment is claimed by this report.
