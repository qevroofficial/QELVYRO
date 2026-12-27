
## Manual payment release gate (new additive migration 025)
- Migration 025 is a new schema change and is NOT applied automatically by the local preview command. Review and test it on a disposable copy first, take/verify a backup, then explicitly apply it to the intended Supabase project.
- After applying it, configure receiving details in `/admin/owner-manual-payments.html` using the authorised platform owner account.
- Verify EasyPaisa/JazzCash/SadaPay funds in the actual receiving account before approving a request. The approval is audited and activates the associated plan. Never approve based only on a screenshot or customer-provided reference.
- Card payments remain disabled/unavailable until a compliant merchant gateway and settlement account are approved and tested.
