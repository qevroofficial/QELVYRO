# QELVYRO manual payment implementation notes

## Added in this source snapshot
- Additive Supabase migration `025_manual_payment_review.sql`.
- Customer plan checkout now supports manual EasyPaisa, JazzCash and SadaPay transfer submission.
- Customer submission records sender name, transfer method, transaction reference and optional note. It does not activate a plan.
- New owner console at `admin/owner-manual-payments.html` to configure customer-facing receiving details and review requests.
- Owner approval is restricted to platform admins, audited, idempotency/status checked, and activates the linked plan through the existing server-side order completion function.
- `RUN_LOCAL_PREVIEW.bat` starts a local static preview.

## Required before manual payments can work against Supabase
1. Back up the target database and verify the backup can be restored.
2. Apply `supabase/migrations/025_manual_payment_review.sql` to a disposable copy of the exact current schema and run the SQL/RLS tests there.
3. Review and explicitly approve applying migration 025 to the target project. Do not run `supabase/setup_all.sql`, do not reset the database, and do not rerun migrations 001–024.
4. Sign in with the authorised platform owner account and configure receiver name/details at `/admin/owner-manual-payments.html`. To route all transfers to SadaPay, enter the same SadaPay IBAN/account detail in the SadaPay, JazzCash-transfer and EasyPaisa-transfer receiver fields, after confirming those source apps can transfer to that destination.
5. Test with small amounts and a dedicated test workspace. Approve only after checking the funds in the actual SadaPay account ledger.

## Limitations / release gates
- This is manual transfer review, not an automated payment gateway.
- It does not accept Visa/Mastercard card payments and does not automatically reconcile wallet transfers.
- Customer-submitted transaction references are claims, not proof of payment. The owner must verify actual funds.
- No SadaPay settlement guarantee or provider approval is implied.
- The migration was not applied to any live Supabase database in this environment. Live Supabase, auth, RLS, merchant eligibility, settlement, email and production hosting were not verified.

## Verification performed in this environment
- `node tools/csp.mjs`: run after page updates.
- `npm run check`: PASS (166 files).
- `node --check admin/owner-manual-payments.js`: PASS.
- JazzCash signing, backup validation and return unit tests: PASS.
- `npm test`: unit tests PASS; browser E2E tests BLOCKED because Playwright Chromium is not installed in this environment. Install it with `python -m playwright install chromium` before rerunning.
