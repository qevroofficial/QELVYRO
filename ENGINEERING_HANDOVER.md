# QELVYRO engineering handover
## Structure
- Static HTML/CSS/JS, no build step. Public pages in the root, customer app in `app/`, admin in `admin/`.
- `assets/js/qv-core.js` (client, roles), `qv-gate.js` (access, trial), `app/engine.js` (business app), `sw.js` (offline cache; bump its version on every asset change).
- Supabase: `supabase/migrations/` (001-033), Edge Functions in `supabase/functions/`.
- Styles: `assets/css/qv.css`, `app/app.css`. Later "redesign" blocks override earlier rules.
## Commands
- `node tools/check.mjs` (static checks), `node tools/csp.mjs` (after inline script or style changes), `tests/e2e/*.py` (Playwright, mock Supabase).
## Payment states
pending -> under_review / more_info -> approved or rejected. Customer reply returns more_info to pending. No automatic renewal.
## Security checks done (local Postgres)
- Unrelated user: sees only public plans and own profile; could delete nothing (`tests/security_isolation.sql`).
- Receipts: private bucket, owner upload and read, platform admin read.
## Not verified / not done
- Real Supabase, Auth emails, Storage, Edge Functions, Resend, JazzCash, deployment, backup restore.
- Column-level and update attacks on every table; role-by-role matrix; external security audit.
- Lint/typecheck, performance measurement, sitemap (needs domain), legal review.
- Some screens keep their old layout with new styling only.
## Known risks
- CSS overrides have piled up and should be consolidated.
- Uploaded receipts whose submission failed stay in storage.
