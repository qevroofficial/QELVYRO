# Developer tests (not needed to run the site)

- `../supabase/tests/` : database behaviour tests (PostgreSQL + stand-in for Supabase auth).
- `e2e/` : Python + Playwright browser tests against an in-memory mock of Supabase. Serve a copy of the project at /tmp/e2e/site with assets/js/config.js pointing to https://mock.supabase.co.
- `unit/jazzcash_signing_test.mjs` : run with `node --experimental-strip-types tests/unit/jazzcash_signing_test.mjs` (Node 22+).
These tests check behaviour against mocks. They do not replace the manual checklist in the guide (Section 5), which runs against your real Supabase project.
