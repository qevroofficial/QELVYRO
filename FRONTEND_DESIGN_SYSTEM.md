# QELVYRO design system (v6)
## Palette
Neutrals come from each surface's existing tokens (site.css --bg --fg --card --line --mute; qv/vip --qv-*). Accent --qv-accent #0F766E, dark #5EEAD4. Status --qv-ok/warn/bad: #15803D/#B45309/#B91C1C, dark #4ADE80/#FBBF24/#F87171. Never colour alone: pair with text.
## Type
Existing families are kept (display sans, script accent on marketing). Sizes --qv-fs-sm .875, md 1, lg 1.375rem; page h1 is fluid.
## Spacing, shape, motion
--qv-s1..s6: .25 .5 1 1.5 2.5 4rem. Radius --qv-r-sm 8, --qv-r 12, --qv-r-pill. Motion --qv-fast .18s, --qv-slow .6s, --ease.
## Icons
24px grid, 1.8 stroke, round caps (.qv-ico, --qv-icon 20px). The app keeps its own ic() set.
## Components
Buttons .qv-btn (.pri), app .btn; forms min 44px high; tables .qv-tbl/.p-table; cards .qv-card/.card; badge .qv-c-badge; alert .qv-c-alert; skeleton .qv-c-skel; dialogs app .modal; tabs role=tablist. The badge, alert and skeleton classes are defined but not yet used in pages.
## Signature
The signature is a connected-operations motif: a central workspace preview linked to Billing, Udhaar, Stock and Profit nodes. The public-site mobile navigation collapses to a labelled menu button; the authentication panel uses a restrained dark/teal brand field. The older open-ring heading ornament remains in place on selected page headings.
## Motion
Scroll progress, hero parallax, workflow step highlight, hover lift, connected-node float/orbit, and cross-page view transition (supporting browsers only). Off with reduced motion; CSS animations pause in hidden tabs. Feature preview controls are user-driven and do not persist sample values.

## Added components (2026-12-26 follow-on)
- `.qv-ops-scene`: illustrative connected workspace composition; all figures visibly marked as sample data.
- `.v-about .about-*`: editorial About-page layout with a connected-workspace map, principle cards and a three-step narrative.
- `.p-owner-cms .cms-*`, `.p-owner-brand`, `.p-owner-features`, `.p-owner-roles`, `.p-owner-support`: scoped admin layouts for the CMS builder/preview, brand settings, feature registry, staff access and support tools.
- `.v-security .security-*`: workspace/role/receipt boundary diagram and a readable security-details hierarchy, without certification badges or unsupported claims.
- `.qv-feature-demo`: nine independent feature demo cards, including sample-only range controls, quotation-state preview, role selector, CSV preview and offline-state preview.
- `.qv-menu-toggle`: accessible mobile navigation toggle used on public, account and utility pages; admin navigation is separate.
- Authentication panel: split desktop layout and compact mobile brand panel; preserves existing auth form IDs and behavior.
- Skip links are present across app/auth/account/CMS/system-check/admin surfaces; the app route title announces route changes.
- Workspace picker, team and billing pages share an operational layout system; app More/Files/Workspace & account/Install/About/Appointments/Projects/Cases/Reports and record-detail/editor views use route-specific responsive surfaces; platform admin overview tabs and data surfaces receive a matching dense console treatment; team tabs use a roving-tabindex keyboard pattern and tabpanel association; non-owner members without list access can leave through the Workspace panel using the existing role-gated RPC.
- Workspace shell: visual-only sidebar, topbar, KPI and card refinements in `v6-app.css`.

- App home route now has semantic labelled sections for the hero, KPI grid, sales trend and activity columns; existing actions and calculations remain intact.


## Workspace dialogs and dynamic routes (2026-12-26)
- Dialogs use a heading reference (`aria-labelledby`), modal semantics, focus containment for Tab/Shift+Tab, and return focus to the invoking element on close.
- Dialog layout has a bounded viewport height, a scrollable body, separate header/footer surfaces, visible focus rings, a mobile bottom-sheet variant and reduced-motion fallback.
- Dynamic list/detail/editor routes use consistent card borders, list row rhythm, status summaries, table overflow and responsive metadata stacking.
- These patterns have source-level unit tests; actual rendered visual quality, keyboard behavior and screen-reader announcements still need browser/device validation.
