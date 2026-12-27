# QELVYRO setup and rollout

## Existing Supabase project — do not reset or rerun migrations

The owner reports migrations 001–024 are already applied. Do not run `supabase/setup_all.sql` or any of migrations 001–024 against that project. Do not reset the project, drop/truncate tables, or recreate existing data. First take a verified backup and use `supabase/diagnostics.sql` for read-only inspection. The migration files are retained as source history and disposable-test fixtures.

## Application configuration

- Keep the existing Supabase URL and public publishable/anon key in `assets/js/config.js`. Never place a service-role key there.
- Set Edge Function secrets in Supabase, not in the browser or Git. `.env.example` contains names only.
- Confirm Auth site URL, redirect URLs, email/SMTP provider and OAuth providers in the existing Supabase project.
- Confirm the current hosting project and deployment environment before publishing.

## Owner pages

- `/admin/owner-control.html` — trial policy and owner operations.
- `/admin/owner-cms.html` — structured content drafts and publishing.
- `/admin/owner-roles.html` — scoped staff roles.
- `/admin/owner-brand.html` — brand tokens.
- `/admin/owner-features.html` — feature registry and optional collection write gates.
- `/admin/owner-support.html` — customer lookup and support workflow.
- `/admin/owner-billing.html` — billing review and invoice ledger.
- `/admin/owner-email.html` — transactional email templates.
- `/admin/owner-plans.html` — plan catalogue.
- `/admin/owner-analytics.html` — platform analytics.

## Feature gates and known limitations

Collection gates are opt-in. Do not map a collection until all relevant write paths are proven to enforce the server-side gate. Coupon configuration is not proof of customer checkout redemption. JazzCash is not live-verified; refunds, disputes, and international card processing must not be represented as available without a verified provider. Email delivery requires deployed functions, configured secrets, a verified sender and an observed test delivery.

## Release gate

Run `npm run check`, `npm test`, SQL/RLS tests in a disposable database, and browser/responsive checks. Separately verify live sign-in, OAuth/OTP callbacks, trial lifecycle, owner/staff isolation, payment callbacks and email delivery before production. Never claim a check passed if it was skipped or blocked by missing dependencies/credentials.
