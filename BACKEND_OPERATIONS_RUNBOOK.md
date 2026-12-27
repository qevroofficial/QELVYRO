# QELVYRO backend operations runbook

## Safety first

- Treat the existing Supabase project as production with valuable data.
- Owner-reported applied migrations: 001–024. Later migrations 025–033 may be present in the repository but their live application state is not confirmed here.
- Never run `supabase/setup_all.sql`, `supabase/setup_all.sql`, historical migrations 001–024, fixture SQL or `stub_supabase.sql` against production.
- Migration 034 is proposed only. Review it, compare live schema read-only, test on a disposable project, create and verify a backup, prepare rollback/forward-recovery, then obtain explicit owner approval before applying.
- Never paste service-role, database, Resend, JazzCash or CRON secrets into chat or commit them.

## Environment configuration

Browser config (`assets/js/config.js`) may contain only the Supabase project URL and public anon/publishable key. Keep real service secrets in Supabase Edge Function Secrets.

| Secret | Used by | Notes |
|---|---|---|
| `SITE_URL` | Edge Functions | Exact deployed origin; do not leave blank or rely on wildcard CORS |
| `SUPABASE_URL` | Edge Functions | Supabase project URL, supplied by platform in deployed functions |
| `SUPABASE_ANON_KEY` or publishable key | User-scoped Edge Function clients | Public key, but keep server function auth validation enabled |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted Edge Functions only | Never expose to browser or logs |
| `RESEND_API_KEY` | Invitation and notification functions | Optional until verified sender setup |
| `MAIL_FROM` | Email functions | Must be a verified sender/domain in provider account |
| `CRON_SECRET` | `trial-notifications` | Random bearer secret for scheduler; rotate if exposed |
| `JAZZCASH_MERCHANT_ID`, `JAZZCASH_PASSWORD`, `JAZZCASH_INTEGRITY_SALT`, `JAZZCASH_FORM_URL` | JazzCash functions | Do not configure/enable until official merchant guide and sandbox are verified |

## Edge Function deployment checklist

1. Deploy only after reviewing each function source and setting the required secrets.
2. Keep JWT verification enabled for `verify-receipt` and `send-invitation`.
3. `jazzcash-return` is a provider callback and may require JWT verification disabled in the Supabase dashboard; its security depends on the provider signature and ledger checks. Do not enable it for live settlement until merchant documentation is verified.
4. Configure `trial-notifications` schedule only after `CRON_SECRET`, Resend sender and queue behavior are tested.
5. Use a controlled test account and non-production test event; confirm delivery status and logs without exposing PII or secrets.

## Database/migration workflow

1. Use read-only `supabase/diagnostics.sql` against the intended project after confirming every statement is read-only.
2. Compare `supabase_migrations.schema_migrations` with repository migrations; do not infer applied state from files.
3. Take a provider-supported backup and verify that restore is possible before proposing schema changes.
4. Test migrations and SQL test fixtures only on a disposable Supabase/PostgreSQL project.
5. For any production migration, require additive/idempotent design where appropriate, explicit owner approval, rollback/forward recovery and maintenance window.

## Payment operations

- Manual wallet/bank transfer approval is a human control. Verify the exact amount in the actual receiving account/ledger before approving.
- Receipt file signature validation only checks that the file resembles its extension. It does not establish authenticity or prove funds were received.
- Never activate a plan from a browser redirect, screenshot or client-supplied payment status.
- JazzCash remains unverified until official merchant docs, sandbox signatures, callback behavior, replay handling, amount/currency matching and settlement reconciliation pass.
- No live checkout or real transaction is initiated by this source package.

## Email and notification operations

- Verify sender domain and `MAIL_FROM` before sending.
- Keep invitation email disabled in browser config until the function is deployed and tested.
- Use an explicit scheduler for `trial-notifications`; a function existing in source does not mean it runs on a schedule.
- Monitor queued/processing/sent/failed/skipped events and provider responses. Add stale-processing recovery before relying on unattended production delivery.
- Do not send marketing campaigns without consent, suppression/unsubscribe handling and an authorized provider.

## Backups, restore and incident response

- Set backup frequency, retention and encryption in the Supabase/provider console according to the actual plan and recovery objectives.
- Restrict backup access to named operators; never place exports in public buckets.
- Test a restore into a separate disposable project and verify records, Storage objects, auth dependencies and RLS before declaring recovery ready.
- On suspected credential exposure: disable/rotate affected provider secrets, review Edge Function and audit logs, revoke sessions/tokens where appropriate, and assess access to affected data.
- On suspected cross-tenant access: stop affected write paths, preserve logs, identify impacted workspace IDs without exporting unnecessary PII, patch policies/functions, and run negative tests before re-enabling.
- For deletion/export requests, use the application's authorized owner/account workflow and follow retention obligations; do not manually delete production rows without an approved procedure.
