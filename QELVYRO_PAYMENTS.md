
## Manual wallet payments (migration 025)
- The repository now includes additive migration `025_manual_payment_review.sql` and customer/owner UI for EasyPaisa, JazzCash and SadaPay manual transfers.
- Apply migration 025 only after reviewing and testing it on a disposable copy of the target schema. Do not rerun `setup_all.sql` or migrations 001–024.
- After applying migration 025, sign in as the authorised platform owner and open `/admin/owner-manual-payments.html`. Configure the account holder name and the receiving details you intend to show. Leave a method blank if it is not configured.
- Customers select a plan, transfer the exact amount, then submit sender name and transaction reference. Requests remain pending; screenshots/claims do not activate plans.
- Owner approval calls the existing server-side order completion function and activates the plan only after the owner independently confirms the funds have arrived. Reject requests that do not match the bank/wallet ledger.
- This workflow does not automatically reconcile transfers, accept card payments, or guarantee SadaPay settlement. Refunds and chargebacks remain manual. Never expose PINs, OTPs, passwords, full card details, or service-role keys.
