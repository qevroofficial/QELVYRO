# QELVYRO test report

Date: 26 December 2026.

## Environment

- Linux sandbox, Node 22, Python 3 with Playwright (Chromium), PostgreSQL 16.
- Supabase was **not** available. Two substitutes were used:
  - **Mock browser tests**: invented server responses. They test the frontend only.
  - **Database browser tests** (`tests/db_e2e/shim.py`): real pages, real migrations and RLS in PostgreSQL, with a small bridge in place of Supabase's API. Not PostgREST, Auth, Storage or Realtime.

## Results

| Suite | Command | Passed | Failed | What it covers |
|---|---|---|---|---|
| Static check | `npm run check` (inside `npm test`) | 1 | 0 | Syntax, references, project rules |
| Unit | `npm test` | 13 | 0 | Signing, backup validation, navigation, pricing, modals, routes, edge source rules, sync, live catch-up |
| Mock browser | `npm test` | 14 | 0 | Workspace actions, forms, modules, money, sync, XSS, auth code/reset, CSP, smoke |
| Database | `npm run test:db` | 12 | 0 | 9 SQL test files and 3 migration re-runs; includes 34 regression checks |
| Function sweep | `npm run test:rpc` | 92 | 0 | Structural SQL errors only (not business results) |
| Admin controls | `npm run test:admin` | 95 | 0 | Click, database value, reload, refusal for customers and visitors |
| Two-session updates | `npm run test:live` | 8 | 0 | Catch-up delivery only, not the websocket |
| Sizes and themes | `npm run test:responsive` | 780 | 0 | Overflow and page errors at 10 widths, light and dark; contrast at 1280px |
| Fresh install | `supabase/setup_all.sql` on an empty database | 1 | 0 | 32 tables, none without RLS |
| Lint | ESLint | - | 1 | One harmless repeated variable in demo data |
| Type check | `tsc` on Edge Functions | 1 | 0 | Deno and remote imports were stubbed, so this is shallow |
| CSS | Every top-level rule parsed in Chromium | 1441 | 0 | Not a full standards validator |

## Website editor (27 December 2026)

`npm run test:content`: 22 passed, 0 failed (local database). After the change, `npm test` 28/28, database 13/13, admin 95/95 and the 780 layout checks were rerun and passed. The two-session live test and function sweep were not rerun.

## Notes on the mock browser tests

The runner marks a script PASS when it finishes, so each script's printed output was also read.

- `numbers_files_billing_mock_test.py` still expects a JazzCash checkout redirect after "Buy". None happens, because the billing page now uses manual payment. That step is **not a pass**.
- `check_page_mock_test.py` prints 2 FAIL and 3 WARN against the mock server (plain HTTP, only two made-up plans, no real Realtime or headers). Judge your site with the real `check.html`.

## Blocked (not passed)

| Test | Blocker | How to verify |
|---|---|---|
| Real sign-up, email verification, Google login, password reset mail | No Supabase project | Register two test accounts on a test project |
| Realtime websocket | No Supabase project | Two browsers; change a price in admin; watch the pricing page |
| Storage upload, receipt view, file isolation | No Storage service | Upload as workspace A, try to open as workspace B |
| Edge Functions running | No Deno or Supabase CLI | Deploy to a test project and call each |
| JazzCash payment and callback | No merchant credentials or guide | JazzCash sandbox |
| Email delivery | No Resend key | Send to your own address and check the Resend log |
| Scheduled trial notices | No scheduler | Create the schedule, check `notification_outbox` |

## Not tested

- Team page actions clicked in the browser (change role, remove, transfer ownership, accept invitation). Some are covered at database level only.
- Full keyboard walk-through, focus visibility, screen readers, reduced motion. Only control names, Escape on a dialog and contrast were checked.
- Service worker, offline install, real phones, Safari and Firefox.
- Load or performance testing.

## Evidence

Screenshot sheets taken with test data are in `docs/screenshots/`. They were captured before the last one-line label fix on the Team page. Rerun any suite with the commands above; database suites create and delete their own disposable databases.
