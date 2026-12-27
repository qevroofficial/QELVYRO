# Backend changelog

## 2026-12-26 — security hardening pass

- Hardened `supabase/functions/jazzcash-checkout/index.ts` with strict origin/method checks, JWT validation, creator-bound order lookup and safe amount checks (merchant protocol remains unverified).
- Hardened `supabase/functions/verify-receipt/index.ts` with strict origin/method checks, bearer JWT validation, owner-scoped receipt lookup, stored-path validation, file size/signature checks and narrowly scoped service-role use after authorization.
- Hardened `supabase/functions/send-invitation/index.ts` with strict origin/method checks, bearer JWT validation, exact invitation token validation, safe email escaping and fail-closed configuration checks.
- Added proposed additive migration `supabase/migrations/034_owner_scoped_receipt_verification.sql` for the two authorization RPCs required by those Edge Functions. Not applied to any database.
- Added `tests/unit/backend_edge_security_test.mjs` and wired it into `tools/test.mjs`.
- Added backend route/feature map, API contracts, security report, test report, operations runbook and migration review.
- No live database, payment provider, email provider, scheduler, hosting environment or production deployment was accessed or changed.
