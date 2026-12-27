# QELVYRO backend route and feature map

**Audit basis:** the supplied `QELVYRO-ADVANCED-FRONTEND-FINAL (1).zip` source tree, repository documentation, SQL migrations 001–033, Edge Functions, browser-side RPC calls and the current static/unit test suite. The separately referenced original `QELVYRO_SITE_v5.zip` was not present in the supplied files, so a byte-for-byte baseline comparison could not be performed. Migration 034 is a proposed additive change and is not applied.

## Trust boundary

- Browser: Supabase project URL + public anon/publishable key only. Never put service-role, Resend, JazzCash password/salt or cron secrets in browser files.
- Database: PostgreSQL is the source of truth. Tenant membership, platform roles, plan entitlements, payment state and record ownership must be checked in RLS or trusted functions.
- Privileged services: Supabase Edge Functions use server-held secrets. A function using service role must first establish the caller's identity/authorization or process a cryptographically authenticated provider event.
- Production: migrations 001–024 are reported by the owner as already applied. Live state was not independently queried. No migration was executed in this work.

## Workflow map

| Frontend workflow / entry | Authoritative backend operation | Main data / service | Authorization and validation | Evidence / status |
|---|---|---|---|---|
| Sign-up/profile bootstrap | `handle_new_user`, `handle_user_email_change` triggers | `auth.users`, `profiles` | Auth lifecycle trigger; email identity | SQL source present; live Auth not verified |
| Sign-in, reset, OAuth, MFA | Supabase Auth client and configured providers | Supabase Auth | Auth provider settings, redirect allow-list, MFA policy | UI/client foundation present; provider configuration and flows not live-tested |
| Create workspace | `create_organization` | `organizations`, `memberships`, `trial_claims` | Authenticated user; server-side trial/owner logic | SQL/client calls present; concurrency and live trial not tested |
| Switch/list workspaces | `memberships` read under RLS | `organizations`, `memberships` | Caller membership | Browser uses membership query; live RLS not tested |
| Invite member | `create_invitation`, `accept_invitation`, `revoke_invitation`; optional `send-invitation` Edge Function | `invitations`, `memberships`, `profiles` | Workspace owner/admin; hashed one-time token; expiry; role constraints | SQL foundation present. Email function hardened in source; migration 034 adds exact-token validation, not applied |
| Team/role management | `list_members`, `set_member_role`, `remove_member`, `transfer_ownership`, `org_audit` | `memberships`, `audit_log` | Workspace owner/admin and role hierarchy | SQL source present; RLS matrix not executed |
| Core workspace records | `push_records`, `records_guard`, `records_audit`, `can_read`, `can_write` | `records`, `organizations`, `memberships`, `audit_log` | Tenant scope, role and collection permission checks | Sync path present; full action-to-entitlement coverage not proven |
| Numbering | `reserve_numbers` | `number_counters` | Authenticated workspace member with write permission | SQL and client path present; concurrent DB test not run |
| Attachments/files | Supabase Storage with `org-files` policies | `storage.objects` | Workspace folder and membership/role policy | UI/storage path present; content scanning and full cross-tenant tests absent |
| Backup/export/restore | Client backup validation + record sync | IndexedDB/local files, `records` | User/workspace scoped IDs; validation before restore | Static unit validation passes; full data/file round-trip not verified |
| Plan catalogue (owner) | `platform_list_plan_catalog`, `platform_create_plan`, `platform_duplicate_plan`, `platform_archive_plan` | `plans`, `platform_audit` | Platform owner/staff permission checks | UI and SQL present; live DB not tested |
| Trial policy and owner controls | `admin_get_trial_settings`, `admin_save_trial_settings`, `admin_set_trial_status`, `admin_control_overview`, `admin_update_plan` | `platform_settings`, `organizations`, `trial_claims`, `plans` | Platform admin/permission checks | UI and SQL present; duplicate/concurrent trial claims not integration-tested |
| Customer plan purchase | `create_plan_order`, `snapshot_plan_order`, `complete_plan_order` | `plan_orders`, `plans`, `organizations`, invoice ledger | Workspace owner; server-derived plan price/amount; row locks/idempotency | Code present; live settlement/provider path unverified |
| Manual wallet payment | `manual_payment_instructions`, `submit_manual_payment`, `attach_payment_receipt`, `my_manual_payments`, `respond_manual_payment` | `manual_payment_submissions`, private `payment-receipts` bucket | Workspace owner; pending order; unique transaction ref; private storage | Migrations 025–033 present; RLS/Storage behavior not executed against disposable Supabase |
| Owner payment review | `platform_list_manual_payments`, `platform_mark_manual_payment`, `platform_review_manual_payment`, `platform_payment_note`, `platform_payment_receipts`, `platform_expire_manual_payments` | Manual submissions, notes, plan orders, platform audit | Platform admin; approval only after independent funds verification; atomic order completion | UI and SQL present; no real ledger/provider evidence |
| Receipt byte check | `verify-receipt` Edge Function + proposed `my_payment_receipt_path` RPC | Private Storage + `manual_payment_submissions.receipt_check` | Caller JWT + owner-scoped RPC; service role only after ownership proof | Edge source hardened in this work; requires proposed migration 034 before deploy; no deployed function test |
| JazzCash hosted checkout | `jazzcash-checkout` Edge Function | `plan_orders`, JazzCash hosted form | RLS-scoped pending order; server-held merchant secrets | Code exists; signature algorithm/fields unverified against official merchant guide and sandbox; do not activate |
| JazzCash return/callback | `jazzcash-return` Edge Function, `complete_plan_order` | `plan_orders`, subscription/invoice ledger | Hash, merchant, currency, positive amount and server ledger status checks | Unit tests exist; provider signature and replay/late callback behavior not merchant-tested |
| Invoices and billing | `platform_billing_summary`, `platform_list_invoices`, invoice trigger/snapshot | `invoices`, `plan_orders`, `plans` | Platform admin for owner console; immutable order snapshot | UI/SQL present; historical backfill and reconciled finance totals not verified |
| Coupons | `platform_admin_list_coupons`, `platform_save_coupon` | Coupon tables | Platform admin | Admin configuration exists; customer checkout redemption is not implemented per acceptance notes |
| Subscription lifecycle | `set_subscription_cancel`, `my_subscription_history`, `block_midterm_downgrade` | `organizations`, `subscription_events`, `plan_orders` | Workspace owner; server-side state checks | SQL/client foundation present; timezone/concurrency tests not run |
| Public CMS read | `get_published_site_page` | `platform_pages` / revisions | Published-only public read | Function and public page client present; full site-wide navigation/footer/media builder not complete |
| CMS administration | `platform_list_pages`, `platform_save_page`, `platform_publish_page`, `platform_restore_page`, `platform_list_page_revisions` | CMS pages/revisions | Platform role/permission check | Structured editor foundation present; scheduled publishing/media upload/crop not complete |
| Brand settings | `get_public_brand_config`, `admin_save_brand_config` | `platform_settings` | Safe allow-listed tokens; platform admin | UI/RPC present; actual asset upload/crop is not included |
| Feature registry | `platform_list_features`, `platform_set_feature`, `platform_list_collection_feature_rules`, `platform_set_collection_feature_rule`, `platform_org_has_feature` | Feature registry/rules | Platform permission; org entitlements | Optional collection gates exist; every write path is not proven to enforce them |
| Platform roles | `platform_list_roles`, `platform_set_role`, `platform_revoke_role`, `platform_search_users` | `platform_roles`, profiles | Platform owner/staff scoped permission | UI/SQL present; no separate-account privilege tests run |
| Customer lookup/support | `platform_search_customers`, `platform_list_support_notes`, `platform_add_support_note` | Profiles, support notes | Platform permission; internal notes | UI/SQL present; customer-facing ticket portal not complete |
| Support tickets | `platform_list_support_tickets`, `platform_create_support_ticket`, `platform_update_support_ticket`, `platform_add_ticket_comment`, `platform_list_ticket_comments` | `platform_support_tickets`, comments | Platform permission and ticket scope | Basic owner workflow present; assignment/SLA/bulk operations not implemented |
| Transactional email | `platform_list_email_templates`, `platform_save_email_template`, `trial-notifications` Edge Function | Email templates, notification queue/events | Platform admin to edit; CRON_SECRET for worker; Resend secret server-side | Code exists; sender verification, scheduler and delivery not verified |
| Operational diagnostics | `supabase/diagnostics.sql` | Schema/catalog metadata | Read-only SQL | Source present; not run against live DB |

## Admin console action map

| Admin page | Controls / actions | Backend operations | Gaps / release notes |
|---|---|---|---|
| `/admin/index.html` | Overview and navigation | `am_i_platform_admin`, `admin_overview`, `admin_list_orgs`, `admin_list_users`, `admin_audit` (legacy overview surface) | Needs account-level acceptance and permission matrix tests |
| `owner-control.html` | Trial settings, trial status, plan updates, feature overview | `admin_get_trial_settings`, `admin_save_trial_settings`, `admin_set_trial_status`, `admin_control_overview`, `admin_list_plans`, `admin_update_plan`, `platform_list_features` | Verify every action against owner vs staff roles |
| `owner-plans.html` | Create, duplicate, archive plans | `platform_list_plan_catalog`, `platform_create_plan`, `platform_duplicate_plan`, `platform_archive_plan` | Must reconcile with active subscriptions before archive |
| `owner-billing.html` | Billing summary, invoices, coupons | `platform_billing_summary`, `platform_list_invoices`, `platform_admin_list_coupons`, `platform_save_coupon` | Coupon redemption missing from customer checkout; no live reconciliation |
| `owner-manual-payments.html` | Receiving details, QR/instructions, review, notes, receipt view | `manual_payment_instructions`, `admin_save_manual_payment_instructions`, `platform_set_method_details`, `platform_list_manual_payments`, `platform_mark_manual_payment`, `platform_review_manual_payment`, `platform_payment_note`, `platform_payment_receipts`, `platform_expire_manual_payments` | Owner must manually verify actual incoming funds; receipt image signature is not proof of payment |
| `owner-analytics.html` | Platform metrics | `platform_analytics_summary` | Basic summary only; full MRR/ARR/churn/revenue attribution not accepted as complete |
| `owner-support.html` | Customer lookup, internal notes, tickets/comments/status | `platform_search_customers`, `platform_list_support_notes`, `platform_add_support_note`, `platform_list_support_tickets`, `platform_create_support_ticket`, `platform_update_support_ticket`, `platform_add_ticket_comment`, `platform_list_ticket_comments` | Assignment/SLA/bulk support operations not present |
| `owner-cms.html` | Page draft, save, publish, restore revisions | `platform_list_pages`, `platform_save_page`, `platform_publish_page`, `platform_restore_page`, `platform_list_page_revisions` | No complete media library or scheduled publishing |
| `owner-brand.html` | Brand name, tokens, logos paths | `get_public_brand_config`, `admin_save_brand_config` | Logos must already exist; upload/crop workflow absent |
| `owner-email.html` | Transactional template list/edit/active state | `platform_list_email_templates`, `platform_save_email_template` | Actual delivery depends on verified Resend sender + worker schedule |
| `owner-features.html` | Feature flags and collection write rules | `platform_list_features`, `platform_set_feature`, `platform_list_collection_feature_rules`, `platform_set_collection_feature_rule` | Feature gates remain opt-in until all write paths are tested |
| `owner-roles.html` | Search users, assign/revoke platform roles | `platform_search_users`, `platform_set_role`, `platform_revoke_role` | Privilege escalation and staff-boundary SQL tests still required |
| `mfa.html` | Platform admin MFA enrollment | Supabase Auth MFA + platform setting | Must enforce required MFA only after enrollment and test recovery paths |

## Required release gates

1. Compare live schema read-only and confirm the actual applied migration set; do not run historical/bootstrap SQL on production.
2. Test RLS and storage policies on a disposable Supabase project with separate anon, member, owner, platform staff and platform owner identities.
3. Verify every admin action, all dynamic workspace routes, and all write paths against server authorization.
4. Test payments only in an eligible provider sandbox using current official merchant documentation.
5. Verify email delivery and scheduled worker operation with a verified sender and observed test event.
6. Run browser E2E and responsive/accessibility review in an environment that permits local browser navigation.
