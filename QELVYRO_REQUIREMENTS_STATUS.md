# Docx status (v14). NOT production ready.
| Section | Status | Missing |
|---|---|---|
| 1 Architecture | Partial | Next.js/TypeScript migration not done |
| 2-5 Design, routes, responsive, a11y | Partial | Some pages only restyled; no full manual review |
| 6 Auth | Mock-tested | Real Supabase |
| 7 Subscriptions | Mostly built | Yearly plans, per-plan feature editing to verify; real test |
| 8 Manual payment | Mostly built | Real Storage and receipt function test |
| 9 Admin review | Mostly built | Browser click test; email delivery |
| 10 Admin/CMS | Existing code | Not verified |
| 11 Database | Local Postgres | Real Supabase, backup/restore |
| 12 Security | Partial | Rate limits, dependency audit, external audit |
| 13 SEO/performance | Partial | Domain, sitemap, measurement |
| 14 Testing | Mock E2E, unit, SQL | Lint, typecheck, real end-to-end |
| 15 Deployment | Not done | Deploy and smoke test |
| 16-17 Handover | Partial | See ENGINEERING_HANDOVER.md |

## Role matrix (local Postgres, sample actions)
| Role | Write bill | Owner billing history | Platform receipts |
|---|---|---|---|
| admin, manager, staff, accountant | yes | no | no |
| viewer | no | no | no |
| stranger | no | no | no |
Owner billing access was tested separately and allowed.
