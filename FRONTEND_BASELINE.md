# Frontend baseline: protected contracts

Compiled after the v6 styling work; v6 did not edit any file the contracts below come from, except HTML links, body classes and hero markup. Extraction is static.

## Architecture
Static HTML/CSS/JS + Supabase. Load order: supabase client, config.js, qv-core.js; app/index.html uses qv-gate.js, which builds window.QV then loads the sync layer and engine. Keep script order.

## RPC names
- `accept_invitation`: workspaces.html
- `admin_audit`: admin/index.html
- `admin_control_overview`: admin/owner-control.js
- `admin_get_trial_settings`: admin/owner-control.js
- `admin_list_orders`: admin/index.html
- `admin_list_plans`: admin/owner-control.js
- `admin_overview`: admin/index.html
- `admin_save_brand_config`: admin/owner-brand.js
- `admin_save_manual_payment_instructions`: admin/owner-manual-payments.js
- `admin_save_trial_settings`: admin/owner-control.js
- `admin_set_org_plan`: admin/index.html
- `admin_set_org_status`: admin/index.html
- `admin_set_trial_status`: admin/owner-control.js
- `admin_set_user_status`: admin/index.html
- `admin_update_plan`: admin/owner-control.js
- `am_i_platform_admin`: admin/index.html, admin/owner-analytics.js, admin/owner-billing.js, admin/owner-brand.js, admin/owner-control.js, admin/owner-email.js, admin/owner-manual-payments.js, admin/owner-plans.js, admin/owner-roles.js, check.html, workspaces.html
- `attach_payment_receipt`: billing.html
- `create_invitation`: team.html
- `create_organization`: workspaces.html
- `create_plan_order`: billing.html
- `delete_organization`: team.html
- `get_public_brand_config`: admin/owner-brand.js, assets/js/qv-core.js
- `get_published_site_page`: assets/js/cms-page.js
- `list_members`: team.html
- `manual_payment_instructions`: admin/owner-manual-payments.js, billing.html
- `my_manual_payments`: assets/js/billing-trial.js
- `my_subscription_history`: assets/js/billing-trial.js
- `org_audit`: team.html
- `org_trial_status`: assets/js/billing-trial.js, assets/js/qv-gate.js
- `org_usage`: billing.html, check.html, team.html
- `platform_add_support_note`: admin/owner-support.js
- `platform_add_ticket_comment`: admin/owner-support.js
- `platform_admin_list_coupons`: admin/owner-billing.js
- `platform_analytics_summary`: admin/owner-analytics.js
- `platform_archive_plan`: admin/owner-plans.js
- `platform_billing_summary`: admin/owner-billing.js
- `platform_create_plan`: admin/owner-plans.js
- `platform_create_support_ticket`: admin/owner-support.js
- `platform_duplicate_plan`: admin/owner-plans.js
- `platform_expire_manual_payments`: admin/owner-manual-payments.js
- `platform_has_permission`: admin/owner-cms.js, admin/owner-features.js, admin/owner-support.js
- `platform_list_collection_feature_rules`: admin/owner-features.js
- `platform_list_email_templates`: admin/owner-email.js
- `platform_list_features`: admin/owner-control.js, admin/owner-features.js
- `platform_list_invoices`: admin/owner-billing.js
- `platform_list_manual_payments`: admin/owner-manual-payments.js
- `platform_list_page_revisions`: admin/owner-cms.js
- `platform_list_pages`: admin/owner-cms.js
- `platform_list_plan_catalog`: admin/owner-plans.js
- `platform_list_support_notes`: admin/owner-support.js
- `platform_list_support_tickets`: admin/owner-support.js
- `platform_list_ticket_comments`: admin/owner-support.js
- `platform_mark_manual_payment`: admin/owner-manual-payments.js
- `platform_payment_note`: admin/owner-manual-payments.js
- `platform_payment_receipts`: admin/owner-manual-payments.js
- `platform_publish_page`: admin/owner-cms.js
- `platform_restore_page`: admin/owner-cms.js
- `platform_review_manual_payment`: admin/owner-manual-payments.js
- `platform_revoke_role`: admin/owner-roles.js
- `platform_save_coupon`: admin/owner-billing.js
- `platform_save_email_template`: admin/owner-email.js
- `platform_save_page`: admin/owner-cms.js
- `platform_search_customers`: admin/owner-support.js
- `platform_search_users`: admin/owner-roles.js
- `platform_set_collection_feature_rule`: admin/owner-features.js
- `platform_set_feature`: admin/owner-features.js
- `platform_set_method_details`: admin/owner-manual-payments.js
- `platform_set_role`: admin/owner-roles.js
- `platform_update_support_ticket`: admin/owner-support.js
- `push_records`: assets/js/qv-sync.js, check.html
- `remove_member`: team.html
- `rename_organization`: team.html
- `reserve_numbers`: assets/js/qv-sync.js, check.html
- `respond_manual_payment`: assets/js/billing-trial.js
- `revoke_invitation`: team.html
- `set_member_role`: team.html
- `set_subscription_cancel`: assets/js/billing-trial.js
- `submit_manual_payment`: billing.html
- `transfer_ownership`: team.html

## Tables and buckets
- `invitations`: team.html
- `manual_method_details`: admin/owner-manual-payments.js, assets/js/billing-trial.js
- `memberships`: assets/js/qv-core.js
- `org-files`: app/engine.js, check.html
- `organizations`: check.html
- `payment-receipts`: admin/owner-manual-payments.js, billing.html
- `plan_orders`: billing.html, check.html
- `plans`: assets/js/qv-gate.js, billing.html, check.html, pricing.html
- `records`: assets/js/qv-sync.js, check.html

## Edge functions
- `send-invitation`: team.html
- `verify-receipt`: billing.html

## Storage keys
- `qv-auth`: assets/js/qv-gate.js
- `qv_ctx`: assets/js/qv-core.js, assets/js/qv-gate.js
- `qv_invite`: auth.html, workspaces.html
- `qv_org`: assets/js/billing-trial.js, assets/js/qv-core.js, assets/js/qv-gate.js, billing.html, check.html, team.html, workspaces.html
- `qv_theme`: 404.html, about.html, assets/js/qv-core.js, features.html, index.html, pricing.html, privacy.html, security.html, terms.html

## URL parameters
- `error_description`: auth.html
- `invite`: auth.html
- `mode`: auth.html
- `next`: auth.html
- `org`: assets/js/billing-trial.js, assets/js/qv-gate.js, billing.html, team.html
- `ref`: billing.html
- `result`: billing.html
- `slug`: assets/js/cms-page.js

## Event listeners
- `DOMContentLoaded`: app/engine.js
- `activate`: sw.js
- `appinstalled`: app/engine.js
- `beforeinstallprompt`: app/engine.js
- `change`: 404.html, about.html, admin/index.html, admin/owner-cms.js, app/engine.js, assets/js/billing-trial.js, features.html, index.html, pricing.html, privacy.html, security.html, team.html, terms.html
- `click`: admin/index.html, admin/owner-control.js, app/engine.js, auth.html, billing.html, team.html
- `error`: app/engine.js
- `fetch`: sw.js
- `focus`: assets/js/billing-trial.js
- `focusin`: app/engine.js
- `focusout`: app/engine.js
- `hashchange`: app/engine.js
- `input`: admin/owner-brand.js, admin/owner-cms.js, admin/owner-email.js, app/engine.js
- `install`: sw.js
- `keydown`: admin/owner-roles.js, admin/owner-support.js, app/engine.js
- `load`: app/engine.js
- `mouseover`: app/engine.js
- `offline`: assets/js/qv-sync.js
- `online`: assets/js/qv-sync.js
- `orientationchange`: app/engine.js
- `pagehide`: app/engine.js
- `pointerleave`: assets/js/vip.js
- `pointermove`: assets/js/vip.js
- `resize`: app/engine.js
- `scroll`: app/engine.js
- `storage`: app/engine.js
- `submit`: admin/index.html, admin/owner-email.js, auth.html, team.html
- `unhandledrejection`: app/engine.js
- `visibilitychange`: app/engine.js, assets/js/qv-sync.js

## Role gates (copied from qv-core.js; the database is the real enforcement)
```js
var ROLE_LABEL = { owner: 'Owner', admin: 'Admin', manager: 'Manager', staff: 'Staff', accountant: 'Accountant', viewer: 'Viewer' };
var ROLE_DESC = {
owner: 'Full control, billing plan, can delete the workspace',
admin: 'Manages settings, members and all records',
manager: 'Works with all records; cannot open Settings or manage members',
staff: 'Sales, customers, stock, appointments; no expenses or reports',
accountant: 'Invoices, payments, expenses and customers',
viewer: 'Read-only access'
var WRITE = {
owner: ALL, admin: ALL, manager: ALL,
staff: ['customers', 'items', 'invoices', 'quotations', 'payments', 'stockMoves', 'appointments', 'projects', 'cases', 'meta'],
accountant: ['customers', 'invoices', 'quotations', 'payments', 'expenses', 'stockMoves', 'meta'],
viewer: []
var HIDDEN = {
owner: {}, admin: {}, manager: { settings: 1 }, staff: { settings: 1, reports: 1, expenses: 1 },
accountant: { settings: 1 }, viewer: { settings: 1 }
function canWrite(role, coll) { return (WRITE[role] || []).indexOf(coll) >= 0; }
window.QVCore = { config: C, configured: configured, client: client, ROLE_LABEL: ROLE_LABEL, ROLE_DESC: ROLE_DESC, WRITE: WRITE, HIDDEN: HIDDEN, canWrite: canWrite,
```

## window globals
`QV`, `QVCore`, `QV_CONFIG`, `QVSync`

## Element IDs used by scripts
- 404.html: `main`
- about.html: `main`
- admin/index.html: `mark`, `th`, `out`, `gate`, `app`, `tabs`, `pane`, `modal`, `rs`, `rserr`, `rsn`, `rsy`, `sf`, `sq`
- admin/mfa.html: `box`, `rm`, `e`, `f`, `c`, `st`
- admin/owner-analytics.html: `theme`, `out`, `gate`, `content`, `range`, `from`, `to`, `accounts`, `trials`, `billing`, `status`
- admin/owner-billing.html: `theme`, `out`, `gate`, `content`, `summary`, `coupon-form`, `coupon-id`, `code`, `description`, `discount-type`, `discount-value`, `currency`, `max-redemptions`, `starts-at`, `ends-at`, `eligible-plans`, `active`, `coupon-error`, `reset-coupon`, `coupons`, `invoices`, `status`
- admin/owner-brand.html: `out`, `gate`, `form`, `name`, `font`, `primary`, `primary-dark`, `radius`, `theme`, `logo-light`, `logo-dark`, `swatch`, `preview-name`, `status`
- admin/owner-cms.html: `out`, `gate`, `workspace`, `new`, `pages`, `editor-heading`, `page-status`, `slug`, `title`, `seo-title`, `description`, `robots`, `add-section`, `builder`, `content`, `json-help`, `preview-size`, `preview-shell`, `preview`, `message`, `save`, `publish`, `history`
- admin/owner-control.html: `mark`, `theme`, `out`, `gate`, `content`, `overview-title`, `stats`, `trial-title`, `trial-form`, `duration`, `reminders`, `trial-error`, `save-trial`, `plans-title`, `plan-rows`, `override-title`, `override-form`, `org-id`, `trial-action`, `extend-days`, `reason`, `override-error`, `status`
- admin/owner-email.html: `theme`, `out`, `gate`, `content`, `templates`, `status`
- admin/owner-features.html: `out`, `gate`, `panel`, `new`, `list`, `rule-form`, `rule-collection`, `rule-feature`, `rules`, `editor`, `heading`, `key`, `name`, `category`, `state`, `description`, `dependencies`, `default-enabled`, `status`, `cancel`
- admin/owner-manual-payments.html: `out`, `gate`, `content`, `settings`, `enabled`, `receiver-name`, `sadapay`, `jazzcash`, `easypaisa`, `settings-error`, `refresh`, `requests`, `status`
- admin/owner-plans.html: `theme`, `out`, `gate`, `content`, `create`, `id`, `name`, `description`, `price`, `days`, `currency`, `members`, `records`, `sort`, `features`, `error`, `rows`, `status`
- admin/owner-roles.html: `out`, `gate`, `panel`, `query`, `search`, `results`, `status`
- admin/owner-support.html: `out`, `gate`, `panel`, `query`, `search`, `results`, `customer`, `notes`, `add`, `note`, `state`, `tags`, `status`, `ticket-create`, `ticket-subject`, `ticket-description`, `ticket-priority`, `ticket-section`, `ticket-filter`, `ticket-refresh`, `tickets`
- auth.html: `mark`, `invnote`, `ttl`, `sub`, `social`, `goog`, `f`, `nmw`, `nm`, `emw`, `em`, `pww`, `pwl`, `pw`, `cdw`, `cd`, `err`, `go`, `alt`, `again`
- billing.html: `mark`, `back`, `sub`, `result`, `manual-payment`, `cur`, `plans`, `hist`, `manual-form`, `manual-method`, `manual-receiver`, `manual-sender`, `manual-ref`, `manual-note`, `manual-file`, `manual-error`
- check.html: `mark`, `run`, `copy`, `out`
- cms-page.html: `page`
- features.html: `main`
- index.html: `main`
- pricing.html: `main`, `plans`
- privacy.html: `main`
- security.html: `main`
- team.html: `mark`, `billl`, `openapp`, `h`, `sub`, `usage`, `tabs`, `pane`, `modal`, `cft`, `cferr`, `cfn`, `cfy`, `invf`, `ie`, `ir`, `ierr`, `ilink`, `rnf`, `rn`, `rnerr`, `delws`, `lk`, `cp`, `se`
- terms.html: `main`
- workspaces.html: `mark`, `adm`, `who`, `out`, `invbox`, `list`, `cf`, `cn`, `cerr`, `jf`, `jt`, `jerr`, `modal`, `acc`, `aerr`
- app/index.html: `favicon`, `touchicon`, `printStyle`, `boot`, `app`, `side`, `main`, `top`, `bk`, `tlogo`, `ttl`, `tact`, `view`, `bottom`, `wiz`, `ovroot`, `toasts`, `printArea`
- app/engine.js: `toasts`, `ovroot`, `manifest`, `favicon`, `touchicon`, `side`, `bottom`, `ttl`, `bk`, `tact`, `tlogo`, `view`, `wiz`, `top`, `nl-badge-frame`, `list`, `pick-list`, `trk`, `newcat`, `bcTot`, `bcList`, `cstSum`, `ed-limit`, `lt`, `lw`, `ed-sum`, `ed-total`, `ed-payhint`, `ed-bal`, `ed-lines`, `ed-lerr`, `ed-pay`, `ed-q`, `ed-res`, `ed-grid`, `ed-cust`, `printArea`, `printStyle`, `pv`, `app`, `rfile`, `lfile`, `logoerr`, `custombox`, `sysout`, `boot`, `bootretry`
