# QELVYRO API and RPC contracts

This document records the repository's current public-facing RPC/Edge contracts at a workflow level. Exact argument and return types are defined by the SQL migration source. Do not assume the live database matches until read-only schema diagnostics confirm it.

## Browser RPC groups

| Group | RPCs | Auth / scope |
|---|---|---|
| Workspace lifecycle | `create_organization`, `rename_organization`, `delete_organization`, `org_usage`, `list_members`, `create_invitation`, `accept_invitation`, `revoke_invitation`, `set_member_role`, `remove_member`, `transfer_ownership`, `org_audit` | Authenticated; workspace membership and owner/admin role enforced in SQL |
| Records/sync | `push_records`, `reserve_numbers`, `org_trial_status` | Authenticated; workspace scope, collection permissions and server-side limits |
| Billing | `create_plan_order`, `complete_plan_order`, `my_manual_payments`, `respond_manual_payment`, `set_subscription_cancel`, `my_subscription_history` | Workspace owner for purchases/payment/subscription actions; provider callback uses trusted server context |
| Public CMS/brand | `get_published_site_page`, `get_public_brand_config` | Published/safe public fields only |
| Owner console | `am_i_platform_admin`, `platform_has_permission`, `admin_control_overview`, `admin_get_trial_settings`, `admin_save_trial_settings`, `admin_set_trial_status`, `admin_list_plans`, `admin_update_plan` | Platform role and scoped permission checks |
| Plans/features/roles | `platform_list_plan_catalog`, `platform_create_plan`, `platform_duplicate_plan`, `platform_archive_plan`, `platform_list_features`, `platform_set_feature`, `platform_list_collection_feature_rules`, `platform_set_collection_feature_rule`, `platform_list_roles`, `platform_set_role`, `platform_revoke_role`, `platform_search_users` | Platform role/permission checks |
| Billing admin | `platform_billing_summary`, `platform_list_invoices`, `platform_admin_list_coupons`, `platform_save_coupon` | Platform admin; coupon redemption is not currently implemented in customer checkout |
| Manual payment admin | `manual_payment_instructions`, `admin_save_manual_payment_instructions`, `submit_manual_payment`, `platform_list_manual_payments`, `platform_review_manual_payment`, `platform_mark_manual_payment`, `platform_payment_note`, `platform_payment_receipts`, `platform_expire_manual_payments`, `platform_set_method_details` | Authenticated workspace owner for submission; platform admin for review/configuration |
| CMS/brand/email | `platform_list_pages`, `platform_save_page`, `platform_publish_page`, `platform_restore_page`, `platform_list_page_revisions`, `get_public_brand_config`, `admin_save_brand_config`, `platform_list_email_templates`, `platform_save_email_template` | Platform role/permission checks; public reads expose only published/allow-listed values |
| Support/analytics | `platform_analytics_summary`, `platform_search_customers`, `platform_list_support_notes`, `platform_add_support_note`, `platform_list_support_tickets`, `platform_create_support_ticket`, `platform_update_support_ticket`, `platform_add_ticket_comment`, `platform_list_ticket_comments` | Platform role/permission checks and ticket/customer scope |

## Edge Function contracts

### `verify-receipt` (hardened source; requires migration 034)

- Method: `POST`; browser origin must exactly match `SITE_URL`.
- Auth: `Authorization: Bearer <Supabase access token>`; JWT is validated with Supabase Auth.
- Request: `{ "id": "<manual_payment_submissions UUID>" }`.
- Ownership: `my_payment_receipt_path(p_submission)` checks `auth.uid()`, submission user, workspace owner role, pending/review state and attached receipt path.
- Server work: downloads from private `payment-receipts`, checks file signature and size, writes only `receipt_check` as `ok` or `failed`.
- Response: `{ "ok": boolean, "checked": true }` or a safe error object.
- Important: file signature check is not payment verification and never approves/activates a plan.

### `send-invitation` (hardened source; requires migration 034)

- Method: `POST`; browser origin must exactly match `SITE_URL`.
- Auth: Supabase bearer JWT validated; `validate_invitation_email_token` verifies workspace admin, exact token hash, email, pending state and expiry.
- Request: `{ "org": "<workspace UUID>", "email": "<invitee email>", "token": "<64 hex chars>" }`.
- Server work: sends one invitation email through configured Resend account; no provider credential is returned.
- Required secrets: `SITE_URL`, `RESEND_API_KEY`, `MAIL_FROM`.

### `jazzcash-checkout`

- Method: `POST`; exact `SITE_URL` origin required. JWT validated by Supabase Auth. The pending order must have been created by the authenticated caller.
- Request: `{ "order_id": "<pending plan order UUID>" }` with authenticated workspace-owner bearer token.
- Server work: reads pending order under caller RLS and builds hosted checkout form using server-held secrets.
- Status: signing canonicalization, required fields, transaction type, merchant form URL and sandbox behavior are unverified. Do not activate live checkout.

### `jazzcash-return`

- Provider POST/GET callback; verifies hash, merchant ID, PKR currency and positive integer amount, then calls `complete_plan_order`.
- Redirect reports paid only if the database ledger returns `status=paid`.
- Status: provider guide, replay/expiry semantics and sandbox settlement are unverified.

### `trial-notifications`

- Method: `POST`; requires `Authorization: Bearer <CRON_SECRET>`.
- Enqueues due trial/plan notifications and sends up to 50 queued events via Resend.
- Requires `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `MAIL_FROM`, `CRON_SECRET`.
- Status: scheduler and actual delivery are not verified; stale processing recovery remains a gap.
