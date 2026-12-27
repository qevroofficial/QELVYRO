# QELVYRO audit (Phase 1)
Method: full automated inventory of the repository plus reading of the security-critical SQL, Edge Functions, auth redirect and backup code. The 5,200-line engine was not read line by line; module behaviour is verified in Phases 5 and 11.

## Shape
- Static HTML and vanilla JS; no package.json, build or lint. `app/engine.js` is a 412 KB monolith; `app/app.css` and `assets/css/qv.css` are separate style systems.
- Supabase: 12 tables, records stored as JSON in `records`, three Edge Functions, vendored supabase-js.
- 15 business types: shop, freelancer, restaurant, clinic, tutor, home, services, ecom, wholesale, agency, salon, lab, law, other, custom.
- Scan: no eval or document.write, no broken local links in HTML; flagged buttons all have ACT handlers.

## Feature parity checklist (tick after behaviour is verified)
| Module | Where | State |
|---|---|---|
| Dashboard | #home | [ ] present |
| Customers | #customers, #customer | [~] save and offline sync pass on mock |
| Products / services | #items, #item | [ ] present |
| Invoices | #bills, #bill | [~] numbering passes on mock |
| Quotations | #quotes, #quote | [ ] present |
| Payments, receipts, statements | ACT.recv, ACT.statement | [ ] present |
| Expenses | #expenses | [ ] present |
| Inventory | stockMoves | [ ] present |
| Profit and reports, CSV | #reports | [ ] present |
| Appointments | #appts | [ ] present |
| Projects, cases | #projects, #cases | [ ] present |
| Files | #files | [~] upload and delete pass on mock |
| Settings, backup, restore | #settings | [~] ID validation tested |
| Cloud sync, offline | #cloud, sw.js | [~] passes on mock |
| Team, invitations, roles | team.html | [ ] live unverified |
| Workspaces, billing | workspaces.html, billing.html | [~] mock checkout hand-off |
| Super Admin, MFA | admin/ | [ ] live unverified |
| Sign up, sign in, reset | auth.html | [ ] live unverified |
| Deliveries | restaurant order type only | no separate module; do not invent one |

## Findings by phase
| Priority | Finding | Phase |
|---|---|---|
| High | RLS and SQL tests never run here (no PostgreSQL); tenant isolation unproven | 4, 11 |
| High | JazzCash signing not checked against merchant guide | 7 |
| Medium | Record limit check counts all workspace records on each new insert; slow at large volumes | 6 |
| Medium | 35 innerHTML sites in engine not individually reviewed | 8 |
| Medium | CSP allows inline scripts | 8 |
| Medium | Edge Functions import supabase-js from esm.sh; CORS is * if SITE_URL unset | 7, 8 |
| Medium | No rate limiting of our own on invitation email function | 7 |
| Medium | Monolithic engine, no lint or package scripts | 2 |
| Low | JazzCash return does not compare merchant ID | 7 |
| Low | No canonical or Open Graph URLs (domain needed) | 9 |

## Already fixed
See CHANGELOG.md. Database fixes remain untested.

## Phase 5 results (mock backend, 390 px)
- 19 routes for each of 15 business types (285 screen loads) and 137 add/new/receive/statement clicks: no script errors or blank pages. This does not prove each form saves correctly.
- Balance with discount, tax, payment, void payment and cancelled bill: correct for one case.
- Still unverified: saving items, bills, quotations, expenses, stock moves, appointments, projects and cases; printing; reports and profit; restore end to end.
- No feature defect found by these checks, and no feature code was changed.
- Follow-up: new item, customer, expense, appointment, project, case, bill and quotation each saved one record to the mock cloud. Still unverified: editing and deleting, stock moves, receiving payments, printing, reports, restore.
