# Migration 019 — billing integrity and owner billing

Apply this migration only after 001–018 have been applied successfully in a disposable Supabase project and then the target project, with a verified backup.

## Added
- Plan name and billing-duration snapshots on new plan orders, so later plan edits do not rewrite the order's displayed plan identity or duration.
- Owner-only coupon definitions with validation for code, discount, currency, schedule, redemption cap and eligible plans.
- Private coupon redemption ledger foundation.
- Private invoice ledger with immutable order-level plan, price, discount, currency and billing-duration fields.
- Invoice issuance trigger when an order transitions to `paid`. This transition must still come from the existing verified payment completion path; a browser return is not sufficient.
- Redacted payment event ledger foundation.
- Owner-only coupon list/save, billing summary and invoice-list RPCs.
- New owner page: `/admin/owner-billing.html`.

## Important limitations
- Coupon definitions are manageable but are **not yet applied to checkout**. Do not advertise coupon redemption as available until server-side quote validation, redemption reservation, atomic discount calculation and checkout amount binding are implemented and tested.
- The current JazzCash integration remains unverified against the user's official merchant guide. This migration does not add a new payment provider, webhook or refund API.
- Invoice issuance is triggered on the existing paid status transition; it does not prove that the payment provider verification path itself is correct.
- USD reporting is schema-ready only; existing order creation remains PKR-oriented. Do not interpret a default PKR order amount as USD.
- Existing historical paid orders are not backfilled into invoices by this migration. Backfill only after reconciling the provider ledger and business records.

## Verification
Run migrations 001–019 in order in a disposable Supabase project. Exercise a pending-to-paid test order through the verified server-side completion function and confirm exactly one invoice is produced. Confirm unauthorised/anonymous coupon and invoice table access is denied, and only the platform owner can call the owner RPCs. Test duplicate paid callbacks and ensure the unique order invoice remains singular. Do not merge based on static review alone.
