# QELVYRO security audit

Date: 26 December 2026. Method: code review plus tests on a disposable local database. No production system or customer data was touched. This is not an external penetration test.

## Fixed

| Severity | Finding | Fix |
|---|---|---|
| High | Suspended platform staff kept access | 036 requires an active profile |
| High | Trial abuse through workspace deletion | 036 keeps the claim |
| High | Workspace admin could create more admins; unlimited invitations | 036: owner only for admin; 20 per workspace per hour |
| High | Admin trial actions could alter paid subscriptions | 036 refuses |
| Medium | Anonymous access to payment receiver details | 036 revokes |
| Medium | Any user could probe another workspace's plan or access | 036 revokes |
| Medium | Unneeded direct grants on number counters | 036 revokes |
| Medium | Orderable archived / foreign-currency plans | 036 validates |
| Low | Payment method changes not audited | 036 audits |

**Apply `supabase/migrations/036_audit_hardening.sql`: until then the live project keeps these weaknesses.**

## Checked, no defect found

- All tables have RLS; a stranger account saw only public plans and its own profile.
- Customers and visitors were refused on the admin pages and on 9 sampled admin functions.
- Workspace roles: viewers cannot write; staff cannot write expenses.
- XSS browser test passed; content security policy test reported no violations.
- Secret scan found no private keys. `assets/js/config.js` holds your project URL and publishable key, which are public by design.
- Edge Function source review: JazzCash return fails closed on a bad signature. These functions were not executed.

## Outstanding risks

| Severity | Risk | Action |
|---|---|---|
| High until done | Migrations 025-036 may not be applied to the live project | Check with the setup guide |
| Medium | Storage tenant isolation not tested against real Storage | Cross-workspace test |
| Medium | Edge Functions and JazzCash not run | Test on a test project and sandbox |
| Medium | Manual payments rely on a person checking the bank statement; a receipt is not proof | Keep that process |
| Medium | Admin two-factor is optional | Turn on the MFA requirement after enrolling |
| Low | The scheduler secret comparison is not constant-time | Use a long random `CRON_SECRET` |
| Low | Business data is stored unencrypted in the browser | Use "Remove from this device" on shared computers |
| Low | Sign-up and login rate limits depend on Supabase Auth settings | Review them in the dashboard |

Website editor: saving needs the publish permission (customers and visitors refused in tests). Saved text is inserted as plain text, and unsafe link types are ignored.
