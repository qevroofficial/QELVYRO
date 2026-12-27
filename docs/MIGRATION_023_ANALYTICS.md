# Migration 023 — owner analytics

Apply after migration 022 in a disposable Supabase project.
- Adds an owner-only analytics summary RPC over actual profile, workspace, trial, order and invoice records.
- Reports account/workspace counts, trial counts, paid workspaces, pending/failed orders, paid invoice counts and revenue in separate currencies.
- Reports estimated monthly recurring value separately for PKR and USD, derived from current active paid plan prices normalized by billing days. This is an estimate, not actual recurring charge revenue or a forecast.
- Adds `/admin/owner-analytics.html` with date-range reporting.
- Does not fabricate sample data or combine currencies.
