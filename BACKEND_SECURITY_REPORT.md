# QELVYRO backend security report

**Status: RELEASE BLOCKED.** This is a repository source review, not a live penetration test or security certification. The supplied original `QELVYRO_SITE_v5.zip` was not available for comparison. Live Supabase schema, Auth, RLS, Storage and Edge Functions were not queried.

## Changes made in this backend pass

- Hardened `supabase/functions/verify-receipt/index.ts`: POST-only; exact configured-site origin; requires a bearer token; validates the JWT; asks a narrowly scoped database RPC to prove the caller owns the pending receipt; validates the stored path; enforces the private receipt size ceiling; checks actual file signature; uses service role only after ownership proof; returns non-sensitive errors; never approves a payment.
- Hardened `supabase/functions/jazzcash-checkout/index.ts`: strict origin/method checks, bearer JWT validation, creator-bound pending order lookup, and positive safe-integer amount checks. This does not validate JazzCash protocol compatibility.
- Hardened `supabase/functions/send-invitation/index.ts`: POST-only; exact configured-site origin; validates caller JWT; validates exact invitation token hash, email, pending status and expiry through a new RPC; escapes email content; fails closed when email settings are absent.
- Added `supabase/migrations/034_owner_scoped_receipt_verification.sql` with two additive RPCs. It is **PROPOSED — NOT APPLIED** and must be reviewed/tested on a disposable database before any deployment.
- Added static security contract tests for the new Edge Function trust boundaries.

## Findings and severity

| Severity | Finding | Evidence / impact | Remediation / status |
|---|---|---|---|
| Critical release gate | Live RLS and tenant isolation have not been tested | `supabase/tests/rls_tests.sql` and related SQL tests exist, but no disposable Supabase/PostgreSQL execution evidence is available | Run the SQL suite with separate identities on a disposable project; test cross-tenant read/write and storage access |
| High | Receipt verifier previously accepted an arbitrary submission ID with service-role access and wildcard CORS | Original `verify-receipt` implementation read/updated rows by ID without authenticating/authorizing caller | Hardened in source; requires proposed migration 034 and deployed-function tests |
| High | Invitation email function previously used wildcard fallback CORS and did not verify that supplied token matched stored hash | Original `send-invitation` queried only pending email, not token hash | Hardened in source; requires proposed migration 034 and deployment tests |
| High | JazzCash signing and callback protocol are not verified against official merchant documentation | `_shared/jazzcash.ts` explicitly documents common HMAC approach and unverified status; no merchant sandbox evidence | Keep online checkout disabled until merchant guide, sandbox, signature vectors, replay and settlement tests pass |
| High | Provider/cron/email delivery is not verified | Edge Functions exist, but no secrets, verified sender, scheduler or observed delivery evidence in this environment | Configure server secrets and verified sender; run controlled test delivery and scheduled worker checks |
| High | Feature entitlement coverage is not proven for every write path | Migration 021 gates selected collection operations; docs mark rules opt-in | Trace every write operation and test bypass attempts before enabling collection rules |
| Medium | Coupon redemption is not integrated into customer checkout | `QELVYRO_ACCEPTANCE.md` explicitly marks checkout redemption blocked | Implement atomic server-side coupon validation/redemption and tests; do not advertise coupon checkout as working |
| Medium | CMS/media scope is incomplete | Existing editor supports structured pages/revisions, but global nav/footer, media upload/crop and scheduled publishing are absent | Define required CMS surface and implement with private media policies and sanitization |
| Medium | Support assignment/SLA/bulk workflows are absent | Acceptance notes mark advanced support features blocked | Keep UI scope honest or implement explicit workflow and authorization |
| Medium | Notification worker can leave a claimed event in `processing` if execution is terminated mid-send | Worker uses queued→processing compare-and-set; no lease/automatic stale-processing recovery is evident in source | Add lease expiry/recovery and concurrency tests before relying on scheduled delivery |
| Medium | Invitation and public-facing endpoints lack a demonstrated rate-limit layer | No rate-limit evidence in repo | Add abuse controls at gateway/database/provider boundary; monitor safely |
| Medium | Upload content scanning is not implemented | Receipt verifier checks file signature only; general uploaded file scanning is not evident | Add scanning/quarantine for general uploads where supported; never treat magic bytes as malware scanning |
| Low/Medium | CSP still permits inline styles per existing security notes | `QELVYRO_SECURITY.md` records inline style allowance | Move inline styles to approved CSS or use hashes/nonces where feasible |

## Positive controls found in source

- Most platform `SECURITY DEFINER` functions inspected specify `SET search_path=public`.
- Historical migrations include explicit function grants/revokes and RLS enablement.
- Manual payment approval is designed to call server-side order completion and records platform audit events.
- Receipt storage is configured private with a 5 MB limit and restricted MIME types in migration 027.
- The JazzCash return handler requires merchant ID, PKR currency, positive amount and a server ledger status before redirecting as paid.
- Browser config examples contain public Supabase configuration only; secrets are documented as Edge Function secrets.

## Security acceptance not performed

- RLS matrix for anon/authenticated/member/owner/admin/platform staff/platform owner.
- IDOR, forged workspace/user/role/plan/price, cross-tenant storage, replay, concurrency and rate-limit tests.
- Live MFA enforcement and recovery.
- Provider signature vectors, webhook replay and settlement reconciliation.
- File scanning and general attachment threat testing.
- Production headers/CSP validation on the actual host.

**Release recommendation:** do not claim secure production readiness until the high and critical release gates above are closed with evidence.
