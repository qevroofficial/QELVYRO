# Security notes (not a certification; review is partial)
Fixed: staff deleting business settings; record limit bypass on restore of deleted rows; CSV tab/CR formulas; unsafe record IDs accepted from backup files.
Checked: script payload in mock names did not execute on workspaces, team, billing, admin first views. Other views not tested.
Residual: CSP allows inline styles; Edge Functions import from esm.sh; CORS falls back to * if SITE_URL is unset; JazzCash signing unverified; RLS tests not executed. No conclusion on remaining critical/high issues. Release: BLOCKED.

## Authentication and tenancy (Phase 4, code review only)
| Role | Records | Members | Workspace |
|---|---|---|---|
| owner | read, write all | manage all, make admins | rename, delete, transfer, buy plan |
| admin | read, write all | manage non-admins, invite | rename |
| manager | read, write all | none | none |
| staff | limited collections, no expenses | none | none |
| accountant | limited collections | none | none |
| viewer | read only | none | none |

Fixed: password-reset link could skip the new-password form (race); suspended platform admin kept access; staff could overwrite stored files.
Required settings in Supabase: keep "Confirm email" on; add `<site>/auth.html**` to redirect URLs; after enrolling MFA set platform_settings.require_admin_mfa to true.
Open: staff can upload files and edit settings counters by design of the current rules; member-limit check is not locked against simultaneous accepts; local offline data stays on a shared device until "Remove from this device"; RLS tests not executed.

## Hardening (Phase 8)
- Scripts: 'unsafe-inline' replaced by hashes. After editing an inline script run `node tools/csp.mjs`. Styles still allow inline.
- Payloads in synced record and settings fields did not run or create elements on 17 workspace screens (mock). Dialogs, print output, team and admin data were not all covered.
- CSP served on public, account, admin and app first views with no reported violations.
- CSRF: the site authenticates with a bearer token, not cookies.
- Open: dependency advisory check (no network), upload content scanning, rate limiting of invitation email, RLS execution tests.
- Deploy note: verify sign-in, the workspace and JazzCash redirect on your host, because the policy is stricter.
