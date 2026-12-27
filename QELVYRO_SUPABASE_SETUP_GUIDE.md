# QELVYRO Supabase setup guide

## 1. Which path are you on?

- **Existing live project** (your notes say 001-024 are applied): apply only the missing migrations. **Never run `supabase/setup_all.sql` there.**
- **New empty project**: run `supabase/setup_all.sql` once in the SQL Editor. It contains 001-037.

Rehearse on a separate test project first, and take a database backup before touching live.

## 2. Upgrading an existing project

Run this read-only query to see what is already there:

```sql
select to_regclass('public.manual_payment_submissions') is not null as m025,
       to_regprocedure('public.my_manual_payments(uuid)') is not null as m026,
       to_regclass('public.manual_payment_notes') is not null as m031,
       to_regclass('public.subscription_events') is not null as m032,
       to_regclass('public.manual_method_details') is not null as m033,
       to_regclass('public.platform_change_events') is not null as m035,
       to_regprocedure('public.platform_unpublish_page(uuid,text)') is not null as m036,
       to_regclass('public.site_content') is not null as m037;
```

It does not prove 027-030 or 034. Check your own migration history for those.

Then run each missing file from `supabase/migrations/` in number order, one at a time:
025, 026, 027, 028, 029, 030, 031, 032, 033, 034, 035, 036, 037.

034-036 were re-run safely on a local database. 036 is one transaction: if it stops with `unexpected body for ...`, nothing is applied; your live function differs from the source, so stop and compare.

Deploy the database first, then the website.

## 3. Verify RLS

```sql
select tablename from pg_tables where schemaname='public' and not rowsecurity;  -- expect no rows
```

Then run `supabase/diagnostics.sql` and open `check.html` on your site. With two test accounts, confirm neither can see the other's workspace.

## 4. First platform owner

Sign up normally, then in the SQL Editor:

```sql
insert into public.platform_admins(user_id)
select id from auth.users where email = 'you@example.com';
```

## 5. Authentication

In Authentication settings, set the Site URL, add your `auth.html` address to redirect URLs, require email confirmation, and configure your own SMTP sender. Enable Google only if you want the Google button to work.

## 6. Storage and Realtime

Migrations create the private buckets `org-files` and `payment-receipts`, their policies, and add `records` and `platform_change_events` to the `supabase_realtime` publication. Confirm both under Database > Publications.

## 7. Edge Functions (optional features)

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy send-invitation
supabase functions deploy verify-receipt
supabase functions deploy trial-notifications
supabase functions deploy jazzcash-checkout
supabase functions deploy jazzcash-return --no-verify-jwt
```

`trial-notifications` checks its own `CRON_SECRET`; if your scheduler cannot send a Supabase token, deploy it with `--no-verify-jwt` too.

## 8. Environment variables

Set with `supabase secrets set NAME=value`. Names are in `.env.example`.

| Name | Needed for |
|---|---|
| SITE_URL | All functions |
| RESEND_API_KEY, MAIL_FROM | Invitation and trial email |
| CRON_SECRET | Trial notices |
| JAZZCASH_MERCHANT_ID, JAZZCASH_PASSWORD, JAZZCASH_INTEGRITY_SALT, JAZZCASH_FORM_URL, JAZZCASH_TXN_TYPE | JazzCash |

`SUPABASE_*` values are provided by Supabase. Never put a service-role or secret key in website files.

## 9. Testing

See the commands in `QELVYRO_COMPLETE_TEST_REPORT.md`. Point database tests only at a local PostgreSQL, never at Supabase.
