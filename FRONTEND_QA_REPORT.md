# FRONTEND_QA_REPORT.md — current verified session

## Commands

| Command | Result | Evidence |
|---|---|---|
| `node --version` | PASS | `v22.16.0` |
| `npm run check` | PASS | `checks passed (221 files)` after follow-on implementation |
| `npm run test:unit` | PASS | Static checks plus all nine unit tests (nine runner jobs including the static checker). |
| `npm test` unit tests | PASS | Eight unit-test files pass, including signing, backup validation, return handling, feature demos, mobile navigation, pricing catalogue, responsive CSS and modal accessibility. |
| `npm test` Playwright E2E | BLOCKED / SKIPPED | First browser E2E navigation returned `net::ERR_BLOCKED_BY_ADMINISTRATOR`; runner now stops launching further browser tests and marks them SKIPPED. `npm test` exits non-zero; it is not a full pass. |

## Static source checks
- Python HTML parser completed on 32 HTML files with no parser exceptions (this is not a full HTML conformance validator).
- 673 local static `src`/`href` references were checked: 0 missing targets; 0 broken same-page anchors.
- `tinycss2` parsed all project CSS stylesheets without syntax errors.
- Checked 673 local static `src`/`href` references across HTML files; 0 missing local targets. Checked 28 skip links; all 28 target existing IDs.

## Configuration/security source scan
- No `.env` file was present; `.env.example` contains empty placeholders only. `assets/js/config.js` contains the documented public Supabase publishable key, and no service-role/private key was found in the current source scan. This does not inspect Git history or every binary artifact.

## Visual evidence
No genuine before/after screenshots were captured and inspected. Chromium navigation to both local mock servers and direct `file://` pages returned `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Screenshot coverage is therefore **0 verified routes/views**. Do not infer visual QA from static inventory or earlier report claims.

## Implementation added after the initial audit
- Shared responsive navigation collapses at 820px and below across marketing, workspace, team, billing, CMS and system-check pages. `mobile_nav_test.mjs` checks active route, toggle, Escape, outside click, desktop reset and admin exclusion; browser visual behavior remains unverified. System-check results now have a polite live table and responsive status columns.
- Connected-operations homepage hero, with sample-data label and reduced-motion fallback; visual appearance not verified.
- About page editorial composition with connected-workspace diagram and product principles; responsive layout is statically authored but not browser-verified.
- Pricing page now initializes config before QVCore and only displays database-returned plan prices/limits and plan feature flags; a clear unavailable state replaces hard-coded fallback plan limits; unused `PLAN_PRICES` config entries were removed. Runtime pricing fetch is not browser-verified.
- Security page redesigned as a workspace-boundary/role/receipt explainer using existing claims only; Privacy and Terms received clearer introductory summaries and 404 now offers recovery links. Visual and responsive behavior not browser-verified.
- Accessible sample feature explorer with nine independent feature sections and adjustable sample controls/previews; all nine interactions are unit-tested, but browser visual behavior remains unverified.
- App, auth, account, CMS, system-check and admin pages gained skip links targeting their main content. The home dashboard markup now groups its hero, KPIs, sales trend and activity columns into labelled semantic sections; business logic and action attributes were preserved. App workspace route heading changes are announced politely. Auth, workspace picker, team, billing, platform-console and workspace utility-view and appointment/project/case/report visual refinements; original auth, billing and RPC business logic retained. Team and platform-overview tabs now have tab/tabpanel relationships and keyboard arrow/Home/End support. Team/Billing non-member redirects now carry an access-denied notice to Workspaces. Feature status/default-availability changes, collection-gate writes, plan duplicate/archive/restore, plan pricing/limit/feature edits, trial policy/extension/revocation, staff-role assignment, manual-payment approval/rejection and global brand changes now prompt for confirmation before existing RPC calls. Inline style blocks were removed from Owner Brand, Feature Registry, Staff Access, Support and CMS pages and moved into scoped admin styles; responsive behavior remains browser-unverified. The existing `admin_set_org_plan` handler/`PLANS` array still have no rendered `select[data-plan]` control; this gap is documented rather than filled with an invented UI; non-owner roles without member-list access are routed to the Workspace tab and have a confirmed leave action using the existing RPC. Runtime behavior is not browser-verified.
- Service worker bumped to `qv-shell-v67` and now precaches `assets/css/site.css`, `assets/css/v6.css`, public/admin stylesheets, brand icons, the manifest and static public pages.

## Scope not verified
- All dynamic `app/engine.js` routes, tabs, modals, wizards, details, print view and business-type-specific states.
- All Owner/Admin subviews and role-gated interactions.
- Every CTA/form/filter/dropdown/upload outcome.
- All nine required viewport widths for every route.
- Keyboard-only flows, screen readers, 200% zoom, forced colors and WCAG 2.2 AA.
- Real phones, Safari, Firefox and live/test Supabase.
- LCP/CLS/INP and current asset budgets.
- New responsive CSS source-contract test covers narrow breakpoints, focus styles, reduced motion, 44px controls and overflow wrapping; it does not validate rendered pixels.

## Notes
The prior `FRONTEND_QA_REPORT.md` contained historical claims; they were not independently reproduced here. The current report intentionally records only this session's command results and blockers. See `FRONTEND_COMPLIANCE_MATRIX.md` and `FRONTEND_PROGRESS.md`.

## Exact latest check
`npm run check` output: `checks passed (221 files)`. `node --check assets/js/v6-public.js`, `node --check assets/js/v6-demo.js`, and `node --check assets/js/v6.js` completed successfully. All nine unit tests were run individually after the latest UI changes and passed; the feature demo test checks all nine independent previews and interactions, the mobile-nav test checks toggle, Escape, outside click, desktop reset and admin exclusion, and the pricing test checks database-backed prices, limits, feature flags and empty/error states. `node tools/csp.mjs` regenerated hashes after the inline team-tab script change, and `npm run check` passed afterward.


## Latest dialog and dynamic-route refinement (2026-12-26)
- Workspace dialogs now have a heading-based accessible name, a topmost-dialog Tab/Shift+Tab focus trap, and focus restoration to the opener on close. `tests/unit/app_modal_accessibility_test.mjs` asserts these source contracts. This is not a screen-reader or real-browser test.
- Dialog visual styling now constrains height, allows content scrolling, separates header/footer, provides visible focus and uses a mobile bottom-sheet composition with reduced-motion fallback. Visual rendering remains unverified.
- Added route-specific layout rules and static assertions for Bills, Customers, Items, Quotations, Expenses, Reports, Settings, record details and bill/quote editors. Visual rendering remains unverified.
- `tools/test.mjs` now removes its temporary mock site in `finally`; a full test run left zero newly-created fixture directories.
- Latest checks: `npm run check` PASS (`checks passed (221 files)`); `npm run test:unit` PASS (static checker plus nine unit tests). `npm test` unit jobs pass, but Playwright remains BLOCKED at the first local navigation with `net::ERR_BLOCKED_BY_ADMINISTRATOR`; command exits non-zero.


## Dynamic route coverage source test (2026-12-26)
- Added a route registry test that finds all 23 registered workspace routes in `app/engine.js` and verifies each has an explicit `data-r` layout selector in `v6-app.css`.
- Latest `npm run check`: PASS (`checks passed (221 files)`). Latest `npm run test:unit`: PASS (static checker plus nine unit tests). This source-contract check does not replace browser visual QA.

## Live-update pass (2026-12-26)

`npm run check` PASS (`checks passed (235 files)`). `npm run test:unit` PASS (11/11 unit-test files). Full JavaScript syntax check across `assets/js`, `admin` and `app` passed. The new source-contract test checks event-feed RLS audiences, platform/workspace triggers, CMS published snapshots and frontend listeners. `npm test` still has all unit jobs passing but Playwright navigation is blocked by `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No disposable database or live Realtime test was possible because PostgreSQL, Supabase CLI and Docker are unavailable. Migration 035 is proposed only.
