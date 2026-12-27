# QELVYRO admin feature matrix

"Fully working (local)" means: clicked in Chromium, saved in real PostgreSQL with RLS, and refused for non-admins. Live Supabase still needs a check.

| Page | Control | Status |
|---|---|---|
| Console | Overview, workspace, user, payment and audit tabs | Fully working (local) |
| Console | Suspend / reactivate workspace | Fully working (local) |
| Console | Suspend / reactivate user | Fully working (local) |
| Console | Search workspaces and users | Not verified |
| Two-factor | Set up and require MFA | Not verified (needs Supabase Auth) |
| Control centre | Save trial length and reminders | Fully working (local) |
| Control centre | Extend / revoke a trial | Fully working (local) |
| Control centre | Edit plan price, limits, days, features | Price and member limit fully working (local); other fields not verified |
| Plans | Create, duplicate, archive, restore | Fully working (local) |
| Billing | Summary and invoice list | Fully working (local) |
| Billing | Create / edit / pause coupon | Fully working (local), storage only |
| Billing | Coupon redemption at checkout | Not implemented |
| Analytics | Report and date range | Report fully working (local); date range not verified |
| Support | Search, note, create ticket, change status, comment | Fully working (local) |
| Support | Assign ticket to a staff member, filter | Not verified |
| CMS | Save draft, publish, unpublish, restore revision | Fully working (local) |
| CMS | Section builder, preview sizes | Not verified |
| CMS | Scheduled publishing, image library | Not implemented |
| Brand | Name, colour, save; applied to public homepage | Colour fully working (local); font, radius, theme, logo paths not verified |
| Email | Edit templates | Save fully working (local); delivery blocked by missing credentials |
| Features | Create feature, add and remove gate | Fully working (local) |
| Features | Edit status or dependencies | Not verified |
| Roles | Search, assign, revoke | Fully working (local) |
| Manual payments | Receiving details, method details, approve, reject, CSV export | Fully working (local) |
| Manual payments | QR image, ask for more information, internal notes, receipt viewing | Not verified (receipt viewing needs Storage) |
| Platform | JazzCash online payments | Blocked by missing credentials; also no checkout button |
| Platform | Backup and restore | Not implemented |
| Platform | Refunds, invoice emails | Not implemented |
| Website text | Edit text and links on 8 public pages, restore original | Fully working (local) |
| Website text | Replace images | Not verified |
