# QELVYRO complete audit report

Date: 26 December 2026. Input: `QELVYRO-CURRENT-WORK-SNAPSHOT.zip` (the original was not modified).

**Status: repaired and verified on a local test system. Not verified on live Supabase, so this is not a production sign-off.**

## 1. Architecture

Static HTML, CSS and vanilla JavaScript (no framework or build step) on Supabase: PostgreSQL with row-level security (RLS), `SECURITY DEFINER` functions (RPCs), Storage, Realtime and Deno Edge Functions. The workspace app is local-first: records live in IndexedDB and sync through an outbox. A service worker makes it installable.

## 2. Inventory

| Area | Contents |
|---|---|
| Public pages | index, features, pricing, about, security, privacy, terms, 404, cms-page, check |
| Account pages | auth, workspaces, team, billing |
| Workspace app (`app/`) | home, bills, customers, items, quotations, expenses, reports, appointments, projects, cases, files, settings, more, cloud |
| Admin (`admin/`) | index (overview, workspaces, users, payments, audit), mfa, control, plans, billing, analytics, support, CMS, brand, email, features, roles, manual payments |
| Database | 33 public tables (RLS enabled on all), 37 migrations |
| Edge Functions | jazzcash-checkout, jazzcash-return, send-invitation, trial-notifications, verify-receipt |
| Storage buckets | org-files, payment-receipts |
| Realtime tables | records, platform_change_events |
| Workspace roles | owner, admin, manager, staff, accountant, viewer |
| Platform roles | owner, admin, billing_manager, content_editor, support_agent, analyst |
| Payments | Manual transfer with admin review (in the UI). JazzCash online checkout (server code only) |
| Email | Sign-in mail by Supabase Auth; invitations and trial notices by Resend |

The function list is the output of `npm run test:rpc` (92 functions callable by signed-in users).

## 3. Dependency map

| Frontend | Depends on |
|---|---|
| auth.html | Supabase Auth (+ Google provider if enabled) |
| Workspace app | memberships, plans, org_trial_status, push_records, records, reserve_numbers, org-files, Realtime |
| team.html | list_members, create_invitation, accept_invitation, set_member_role, send-invitation |
| billing.html | plans, create_plan_order, submit_manual_payment, attach_payment_receipt, payment-receipts, verify-receipt |
| Public pages | get_public_brand_config, plans, get_published_site_page, platform_change_events |
| Admin pages | admin_* and platform_* RPCs, platform_change_events |

## 4. Issues found and fixed

| # | Severity | Problem | Root cause | Fix |
|---|---|---|---|---|
| 1 | High | Suspended platform admins and staff kept their powers | Permission checks ignored account status | 036 |
| 2 | High | Unlimited free trials by deleting and recreating a workspace | Trial claim was removed with the workspace | 036 |
| 3 | High (data loss) | Entries refused by the server (record limit, expired access) were deleted from the device | Sync treated "no server copy" as "delete local copy" | `qv-sync.js`: kept on device, retried, shown in the app |
| 4 | High | Admins could invite further admins; no invitation rate limit | Missing checks | 036 |
| 5 | High | Trial extend/revoke could damage a paid subscription | No paid-plan guard | 036 |
| 6 | Medium | Visitors could read payment receiver details; outsiders could probe a workspace's plan | Default function grants | 036 |
| 7 | Medium | Restoring a CMS revision took the live page offline; no unpublish | Restore forced draft status | 036 + Unpublish button |
| 8 | Medium | Feature gates could be added but not removed | Missing function and button | 036 + button |
| 9 | Medium | Analyst and billing roles could not read what they were given | Functions and pages required full admin | 036 + page checks |
| 10 | Medium | Staff search on the Roles page failed for everyone | Ambiguous SQL column | 036 |
| 11 | Medium | Owner of a suspended workspace saw "QELVYRO could not start" | App called a refused function before checking status | `qv-gate.js` |
| 12 | Medium | Archived or non-PKR plans could be ordered | Missing validation | 036 |
| 13 | Medium | Receipt upload failed when the address had no `?org=` | Wrong variable | `billing.html`, `billing-trial.js` |
| 14 | Medium | Live updates missed while disconnected were lost; duplicates possible | No catch-up or de-duplication | `qv-core.js` |
| 15 | Low | Hidden tabs never refreshed after plan or access changes; trial end did not lock an open app | No pending-reload handling | `qv-gate.js` |
| 16 | Low | Suspending a missing user or workspace reported success; payment method edits not audited | Missing checks | 036 |
| 17 | Low | Workspace deletion with payment history gave a raw database error | No explanation | 036 |
| 18 | Low | Logo broke in sub-folder deployments | Absolute path | `qv-core.js` |
| 19 | UI | Desktop app sidebar labels almost invisible | Light background over light text | `v6-app.css` |
| 20 | UI | Search icon covered the placeholder text | CSS override | `v6-app.css` |
| 21 | UI | Team tabs unreadable in dark mode; role label split in two | CSS colours and wrapping | `v6-account.css` |
| 22 | UI | System-check table header invisible in light mode | White header, white text | `vip.css` |
| 23 | UI | Sideways scrolling at 320px on five app screens | Chip row margin | `v6-app.css` |
| 24 | Setup risk | `setup_all.sql` held only migrations 001-005, so a new project would lack later security | Script never regenerated | Regenerated from all 36; `tools/build_setup.py` |
| 25 | Testing | `npm test` reported browser tests as blocked; two old SQL tests expected outdated behaviour | 15s timeout; rules changed in migration 010 | Timeout and tests updated |

The superseded `setup_new_project_001_033.sql` was replaced by the complete `setup_all.sql`. The coupon screen now says plainly that codes cannot be redeemed.

## 5. Remaining issues (not fixed)

| Issue | Effect |
|---|---|
| Coupon redemption not implemented | Codes are stored only |
| JazzCash online checkout not connected to any button | Customers can only pay manually |
| No invoice emails, refunds, or admin backup/restore | Not available |
| Customers cannot open support tickets | Admin creates them |
| Only 3 email templates are editable | Others are fixed |
| Workspace app and account page wording is not editable from admin | Edit the files |
| Removed members get no live event | They lose access at the next server call |
| Non-owner members of a suspended workspace see "no workspaces" | Confusing message |
| The same transaction ID can be submitted under different payment methods | Check the bank statement before approving |
| Scoped platform staff have no menu link to the console | Give them the admin page address |
| Notification permission cannot be granted to a scoped role | Only full admins manage it |
| Invitations are emailed only when `INVITE_EMAILS` is true and Resend is set up | Otherwise copy the link |
| Entries held on a device (issue 3) stay in that browser only | Clearing browser data removes them |
| Unused code: a plan dropdown handler in `admin/index.html`; manual plan assignment is deliberately disabled | None |
| One lint finding: repeated variable in demo data (`app/engine.js` line 4612) | None |

## Added 27 December 2026: website editor

Admin > Website text edits the text, links and images of the 8 public pages. Needs migration `037_site_content.sql`. Header and footer edits apply to all pages. Changes appear when a visitor next opens or returns to the page. Not editable: the interactive demos, plan cards (edit under Plans), logo (under Brand), the workspace app and account pages. Images are given as a path or https link; there is no upload, and the site security policy may block images from other domains.
