# QELVYRO backend test report

## Environment and results

| Test | Result | Evidence / limitation |
|---|---|---|
| `npm run check` | PASS | `checks passed (223 files)` after backend hardening |
| `npm run test:unit` | PASS | 11 unit/static test files pass, including new backend Edge security contracts |
| `node --check tools/test.mjs` | PASS | Node syntax check |
| Backend Edge security source-contract test | PASS | Confirms auth, origin, ownership RPC, token hash validation, size and safe failure behavior in source |
| JazzCash signing/return unit tests | PASS | Pure-code signature/return tests only; not merchant protocol certification |
| `npm test` browser E2E | BLOCKED | Prior run reached `net::ERR_BLOCKED_BY_ADMINISTRATOR` navigating to local mock HTTP server; no browser E2E pass claimed |
| PostgreSQL/Supabase migration tests | NOT RUN | No disposable PostgreSQL/Supabase instance was available; never run fixture SQL against production |
| RLS/storage isolation tests | NOT RUN | Requires disposable Supabase and separate test identities |
| Auth/OAuth/MFA/trial integration | NOT VERIFIED | Requires configured Supabase project and dedicated accounts |
| JazzCash sandbox | NOT VERIFIED | Requires current official merchant guide, eligible merchant account and sandbox credentials |
| Email delivery/scheduler | NOT VERIFIED | Requires verified sender, Resend secret, deployed worker and configured scheduler |
| Backup restore | NOT VERIFIED | No actual backup or restore test was available |
| Live production schema and migration state | NOT VERIFIED | No live database connection was used |

## Important test semantics

- Static source-contract tests do not prove a deployed Edge Function works.
- Unit tests do not prove RLS policies or PostgreSQL transactions work on Supabase.
- A private bucket definition in SQL does not prove the live bucket/policies match.
- A JazzCash signature test does not prove the merchant integration guide uses the same canonicalization or callback contract.
- A successful owner-console page load does not prove every control is authorized server-side.

## Commands run in this pass

```bash
node --check tools/test.mjs
node tests/unit/backend_edge_security_test.mjs
npm run check
npm run test:unit
```

All commands above passed. Full browser E2E and database/provider integration remain release blockers.

## Live-update source verification (2026-12-26)

- `npm run check`: PASS (`checks passed (235 files)`).
- `npm run test:unit`: PASS (static checker plus 11 unit-test files, including `realtime_updates_test.mjs`).
- `node --check` passed for modified JavaScript files; full project JS syntax check passed.
- `npm test`: all static/unit jobs pass; Playwright E2E is BLOCKED at local navigation by `net::ERR_BLOCKED_BY_ADMINISTRATOR`; subsequent browser jobs are skipped.
- PostgreSQL, Supabase CLI and Docker are not installed in this environment. Migration 035 has not been executed or database-validated. Realtime subscriptions have not been verified against a live Supabase project.
