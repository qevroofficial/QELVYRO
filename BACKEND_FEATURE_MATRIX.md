# QELVYRO backend feature matrix

Status definitions: **Code present** means repository code exists; **Partially integrated** means at least one layer or major workflow is missing; **Tested locally** means a relevant automated test ran in this environment; **Disposable Supabase verified** and **Live production verified** require real database execution and are not inferred from source presence.

| Capability | Code status | Local test evidence | Disposable Supabase | Provider sandbox | Live production | Notes / owner control |
|---|---|---|---|---|---|---|
| Supabase Auth signup/signin | Code present | Mock/static only | Not run | N/A | Not verified | Provider, redirect, email confirmation and OAuth settings need account-level verification |
| Password reset / magic link | Code present | Mock/static only | Not run | N/A | Not verified | Verify redirect allow-list and recovery session handling |
| Google OAuth | Configuration-dependent | Not run | Not run | N/A | Not verified | Only works when provider is configured in Supabase |
| MFA for platform admin | Code/config foundation | Not run | Not run | N/A | Not verified | Enroll and verify recovery before requiring MFA |
| Workspace creation/switching | Code present | Static/mock | Not run | N/A | Not verified | Server-side trial eligibility and membership checks present in SQL source |
| Workspace invitations | Code present; email path hardened | Backend source-contract test PASS | Not run; migration 034 proposed | Resend not tested | Not verified | One-time hashed invite, expiry and admin authorization; exact email-token check requires migration 034 |
| Team roles and ownership transfer | Code present | Static/mock | Not run | N/A | Not verified | RLS and role hierarchy require separate-account negative tests |
| Business records CRUD/sync | Code present | Mock browser tests exist; full E2E blocked | Not run | N/A | Not verified | Verify every collection write path and entitlement enforcement |
| Number reservation | Code present | Mock E2E blocked | Not run | N/A | Not verified | Requires concurrent reservation test |
| Files and attachments | Code present | Mock E2E blocked | Not run | N/A | Not verified | Private bucket and membership policies need cross-tenant tests; no content scanning evidence |
| Backup/export/restore | Code present | Backup validation unit PASS | Not run | N/A | Not verified | Full restore including Storage objects not tested |
| Plan catalogue management | Code present | Static only | Not run | N/A | Not verified | Owner can create/duplicate/archive plans; test impact on active subscriptions |
| Trial policy and owner overrides | Code present | Static only | Not run | Email not tested | Not verified | Duplicate claims, concurrency and timezone edges not integration-tested |
| Server-side plan order creation | Code present | Static/mock | Not run | N/A | Not verified | Price derives from database plan; no live transaction initiated |
| Invoice ledger/snapshots | Code present | Static only | Not run | N/A | Not verified | Historical backfill and financial reconciliation remain unverified |
| Coupon administration | Code present | Static only | Not run | N/A | Not verified | Owner can configure coupons; **customer checkout redemption is missing** |
| Subscription cancellation/history | Code present | Static only | Not run | N/A | Not verified | State transitions/timezone tests outstanding |
| Manual EasyPaisa/JazzCash/SadaPay instructions | Code present | Static only | Not run | N/A | Not verified | Owner configures receiving details; only verified receipts in real account may be approved |
| Manual payment submit/review | Code present | Static only | Not run | N/A | Not verified | Atomic order completion/audit designed; review workflow not integration-tested |
| Private payment receipt upload | Code present | Mock E2E blocked | Not run | N/A | Not verified | Bucket configured private in migration source; actual live bucket unknown |
| Receipt byte/signature check | Hardened source; migration 034 proposed | Backend source-contract test PASS | Not run | N/A | Not verified | Checks file format only, not whether funds arrived; service role used only after caller ownership proof |
| JazzCash hosted checkout/return | Code present but unverified | Pure signing/return unit tests PASS | Not run | Not run | Not verified | Official merchant signing protocol, credentials and settlement evidence unavailable; keep disabled |
| Email template administration | Code present | Static only | Not run | Resend not tested | Not verified | Templates editable; delivery needs verified sender and worker |
| Trial/payment notification worker | Code present | Static only | Not run | Resend not tested | Not verified | Scheduler not configured/observed; stale `processing` recovery needs work |
| CMS draft/publish/revisions | Code present; partial scope | Static only | Not run | N/A | Not verified | Global navigation/footer, media upload/crop and scheduled publishing incomplete |
| Brand settings | Code present; partial scope | Static only | Not run | N/A | Not verified | Token changes supported; logo upload/crop absent |
| Feature flags/collection gates | Code present; partial enforcement | Static only | Not run | N/A | Not verified | Do not enable collection gates until every write path is tested |
| Platform roles and staff scope | Code present | Static only | Not run | N/A | Not verified | Must test staff cannot self-promote or access owner-only actions |
| Support tickets/notes | Code present; basic workflow | Static only | Not run | N/A | Not verified | Assignment, SLA, bulk operations and full customer portal are not implemented |
| Platform analytics | Code present; basic summary | Static only | Not run | N/A | Not verified | Full MRR/ARR/churn/revenue attribution not complete |
| Security audit trail | Code present | Static only | Not run | N/A | Not verified | Verify completeness and tamper resistance in disposable database |
| Database backups and restore | Operational process documented | No restore test | Not run | N/A | Not verified | No backup existence or restore success claimed |

## Owner console scope

The current console exposes overview, control centre, manual payments, plans, billing, analytics, support, CMS, brand, email templates, features, roles and MFA pages. The corresponding RPC names and backend tables are mapped in `BACKEND_ROUTE_AND_FEATURE_MAP.md`. The existence of a button, page or RPC is not acceptance evidence: every action still needs role-specific integration tests.

## Overall disposition

**Not production-ready.** Local static/unit tests pass, but database/RLS, browser E2E, provider sandbox, live email, scheduler, backup/restore and live project behavior have not been verified. The proposed migration 034 is not applied. The final ZIP is intentionally withheld until the acceptance gates are met.

| Live updates | Implemented in source; migration 035 proposed, not applied | Admin audit/table triggers emit minimal RLS-scoped events; public brand/pricing/CMS and workspace access listeners are wired. Automated source-contract tests pass. Live Realtime behavior awaits disposable Supabase verification. |
