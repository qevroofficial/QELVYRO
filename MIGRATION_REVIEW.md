# QELVYRO migration review

## Evidence and safety assumptions

- Repository contains historical migrations 001–033 plus the proposed migration 034 created in this backend pass.
- Project documentation reports that migrations 001–024 have been applied to the owner's existing Supabase project. This was not independently verified.
- Migrations 025–033 are in source; their live applied state is unknown.
- `setup_all.sql` and `setup_all.sql` are bootstrap artifacts for a new/disposable project, not commands for the existing production project.
- No SQL migration was executed in this work. No production database was mutated.

## Historical sequence review

| Range | Scope | Review note |
|---|---|---|
| 001–004 | Core schema, functions, RLS, Storage/Realtime | Preserve as historical baseline; do not replay on existing production |
| 005–010 | Numbering, record guards, access hardening, integrity, trial/owner control | Several later migrations replace earlier function definitions; apply in order on a new test database |
| 011–018 | CMS, features, platform roles, user/customer lookup, brand, support notes | Permission changes are cumulative; test staff scope separately from platform owner |
| 019–024 | Invoice/coupon foundations, email templates, feature entitlements, plan lifecycle, analytics, support tickets | UI/schema existence does not prove end-to-end workflow; coupon redemption and advanced support remain incomplete |
| 025–033 | Manual payment review, resubmission, private receipts, anon admin revoke, review states, billing notifications, note expiry, subscription lifecycle, method details/receipt check | Additive production changes require exact live schema comparison, backup and disposable test; no live status verified |
| 034 (new) | Owner-scoped receipt path and exact invitation token validation RPCs | **PROPOSED — NOT APPLIED**. Additive; requires test on disposable Supabase before approval |

## Migration 034 details

File: `supabase/migrations/034_owner_scoped_receipt_verification.sql`

Adds:
- `my_payment_receipt_path(uuid)`: returns a receipt path only when the authenticated user owns the submission, is the workspace owner, and the submission has an attached receipt in a reviewable state.
- `validate_invitation_email_token(uuid,text,text)`: validates that caller is workspace owner/admin and that the exact invitation token hash, email, pending state and expiry match.

Grants are revoked from `public` and `anon`; execution is granted to `authenticated`. Both functions use `SECURITY DEFINER` with fixed `search_path=public` and explicit authorization checks.

Preconditions before any production application:
1. Confirm the actual live migration history and existence/shape of `manual_payment_submissions`, `invitations`, `org_role`, and `is_org_admin`.
2. Confirm pgcrypto/hash function availability consistent with migration 008.
3. Apply to disposable Supabase/PostgreSQL populated from a safe schema/data fixture.
4. Test allowed workspace owner/admin cases and negative cross-tenant/non-owner/expired/revoked token cases.
5. Review grants and function definitions in `pg_proc` after applying to disposable DB.
6. Create and verify production backup; obtain explicit owner approval before applying to production.

## Known review risks

- No live schema comparison or SQL parser/database execution was possible.
- The setup aggregate scripts must be regenerated only if a new-project bootstrap bundle is intentionally maintained; migration 034 is not appended to the historical `setup_all.sql` file.
- Avoid silently editing historical migrations 001–033; future fixes should be new additive migrations.

## Migration 035 — live platform update events

`supabase/migrations/035_live_platform_updates.sql` is a proposed additive migration. It adds a minimal RLS-protected event feed, triggers on platform audit / published CMS / brand settings / plan catalogue changes, and Realtime publication membership. Public subscribers receive only allowlisted event types; platform subscribers must pass `is_platform_admin()`. It is not applied to production and must first be tested on a disposable Supabase project. See `BACKEND_LIVE_UPDATES.md`.
