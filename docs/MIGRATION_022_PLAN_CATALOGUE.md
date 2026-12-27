# Migration 022 — plan catalogue lifecycle

Apply after 021 in a disposable Supabase project first.
- Adds plan description, archive state and explicit currency code.
- Adds owner-only list, create, duplicate and archive/restore RPCs.
- Archiving hides a plan from public pricing and billing selection without deleting old subscriptions or invoices.
- New paid online plans are PKR-only because the current checkout adapter is PKR-specific. USD plan entries can be created only as not-online-purchasable until a verified USD provider path exists.
- Adds `/admin/owner-plans.html`. Existing price/limit/feature edits remain in Owner Control Centre.
- Public pricing and billing screens filter archived plans and the internal expired-access state.

Test plan create, duplicate, archive, restore, stable ID uniqueness, current subscribers on archived plans, public visibility, and the PKR-only checkout guard. No plan should be hard-deleted.
