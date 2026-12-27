# Frontend change log
1. Shared layer: type, focus, buttons, tables, scroll reveal, hero tilt.
2. Per-page styles for public and account pages.
3. App and admin styles.
4. 3D hero labels and ring, features demo, offline and session-ended notices.
5. QA fixes (invisible Team tabs, notice blocking clicks) and documentation.
HTML: stylesheet/script links, body classes on some pages, hero elements in index.html. sw.js cache version and file list updated. At the initial audit stage no app engine, Supabase or payment code was edited. Later follow-ons added home-route semantic markup and modal accessible names/focus containment/restoration in `app/engine.js`; no business logic or backend/payment code changed.
Phase 4 also changed assets/js/billing-trial.js (use window.QVCore) so manual payment status and the more-information reply box appear.
Final round: billing and support layout shift fixed; features demo placed before paint; desktop two-column dashboard and detail views; grouped admin navigation and card tables on phones; meta descriptions.

## 2026-12-26 — evidence audit handoff
- Read the six-page advanced frontend master prompt and inspected the supplied repository documentation and test runner.
- Ran `npm run check` successfully (214 files).
- Unit tests passed; browser E2E suite blocked by environment localhost navigation restrictions.
- Added requirement-level `FRONTEND_COMPLIANCE_MATRIX.md`; updated `FRONTEND_PROGRESS.md` and `FRONTEND_QA_REPORT.md` with verified results and remaining work.
- No application or backend code changed; no screenshots or final ZIP claimed.


## 2026-12-26 — continued implementation
- Rebuilt homepage visual into an illustrative connected-operations scene with explicit sample-data labelling and reduced-motion support; updated hero headline.
- Fixed pricing-page script initialization order and removed hard-coded fallback plan limits; the page now shows only database-returned plans/prices/limits/feature flags or a clear unavailable state; unused `PLAN_PRICES` config entries were removed.
- Rebuilt About page into an editorial product story with a connected-workspace diagram, principles and workflow narrative.
- Redesigned Security page into a workspace/role/receipt explainer using the existing claims only; clarified Privacy/Terms introductions and added Features/Plans recovery links on 404.
- Added responsive public/account/utility navigation with an 820px breakpoint, accessible menu state, Escape/outside-click handling and active-route indication.
- Rebuilt the feature preview as nine independent feature demo sections with adjustable sample values and sample-only quotation/role/export/offline previews; no values are persisted.
- Removed inline style blocks from Owner Brand, Feature Registry, Staff Access, Support and CMS pages; consolidated responsive page layouts in the scoped admin stylesheet.
- Added `npm run test:unit` for static checks and all six unit tests, separate from the browser E2E runner.
- Added confirmations before global feature availability/default changes, collection-gate writes, plan duplicate/archive/restore, plan pricing/limit/feature edits, trial policy/extension/revocation, staff-role assignment, manual-payment approval/rejection and global brand updates, preserving existing RPCs. Added a visible access-denied notice for users redirected from Team/Billing because they are not workspace members. Refined authentication, workspace picker, team and billing layouts without changing auth, billing or role-gate logic. Added route-specific responsive layouts for the app More, Files, Workspace & account, Install, About, Appointments, Projects, Cases, Reports, record-detail and editor views. Refined the platform overview console layout.
- Added skip links across app/auth/account/CMS/system-check/admin pages, a named/focusable app main region and polite route-heading announcements. Added accessible tabpanel relationships and Arrow/Home/End keyboard navigation to team/settings and platform-overview tabs; exposed a confirmed self-leave action for roles that cannot access the member list, using the existing RPC.
- Bumped service-worker cache to `qv-shell-v65` and added the marketing/admin stylesheets, brand icons, manifest and static marketing pages to the precache list.
- Static checks pass; browser QA and screenshots remain blocked by the execution environment.


## 2026-12-26 — responsive workspace refinement
- Added consistent workspace form focus states, 44px interaction controls, wrapping for long record values, horizontally scrollable wide data surfaces, stacked narrow-screen metadata/columns and a 320–380px fallback.
- Added reduced-motion suppression for app/modal animations and transforms.
- Added responsive CSS source-contract unit tests.
- Hardened test fixture creation with unique temporary directories; browser E2E runner now reports the environment navigation block and skips remaining E2E jobs rather than repeating the same blocked attempt.
- Verification: 219-file static check and all unit jobs pass; browser E2E remains blocked, not passed.
- Bumped the service-worker cache namespace to `qv-shell-v66` for the latest workspace CSS.


## 2026-12-26 — workspace dialog accessibility and dynamic layouts
- Workspace dialogs now use `aria-labelledby` connected to a unique heading ID, trap Tab/Shift+Tab inside the topmost dialog, and restore focus to the opener when closed.
- Added mobile bottom-sheet dialog styling, bounded viewport height, internal scrolling, visible focus treatment and reduced-motion fallback.
- Added route-specific responsive layouts for billing lists, customer/item/quotation lists, expenses, reports, settings, record details and invoice/quotation editors.
- Added modal accessibility source-contract test and expanded responsive route assertions.
- Test runner now cleans temporary mock-site directories in a `finally` block.
- `npm run check` passes (220 files); `npm run test:unit` passes (eight unit tests plus static check). Full Playwright E2E remains blocked by the environment's localhost navigation policy.
- Service-worker shell cache bumped to `qv-shell-v67`.


## 2026-12-26 — dynamic route coverage check
- Added `app_route_coverage_test.mjs` to extract all 23 dynamic workspace routes and verify a route-specific layout selector exists for each.
- Added the route coverage test to the unit runner. Latest static check passes 221 files; all nine unit-test files pass.
