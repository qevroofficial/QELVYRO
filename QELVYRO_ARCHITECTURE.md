# Architecture (Phase 2 decision)
**Staged modernisation of the static app.** No framework migration in this release.

| Option | Gain | Cost |
|---|---|---|
| Next.js App Router | server rendering and server checks | rewrite of the 412 KB engine and offline mode; new hosting setup; packages unavailable in the build environment |
| React + Vite | components, typing | same rewrite, little SEO gain |
| Staged static (chosen) | keeps data, behaviour, offline | monolith remains until split |

This departs from the master document's preferred Next.js target; the document allows the closest safe alternative. Confirm it before any future migration.

## Boundaries
- `assets/` shared browser code; `app/` workspace engine; root and `admin/` pages.
- `supabase/` owns authorisation: RLS and database functions. The browser is never trusted.
- `tools/` checks, tests, sitemap. `tests/` unit and mock browser tests.

## Rules
- No runtime npm dependencies; supabase-js is vendored in the browser and pinned to 2.45.4 in Edge Functions.
- `npm test` must pass before a release (Node 22.6+; Python with Playwright for browser tests).
- Split the engine only one module at a time, each with a behaviour test first.
