# QELVYRO single platform owner setup

## Security model

- There is exactly one QELVYRO platform owner, stored in `public.platform_admins`.
- The database enforces at most one row with a unique constant-expression index.
- Normal public signups remain ordinary QELVYRO users. They cannot assign themselves platform ownership.
- Workspace/business ownership is separate: a customer may still own their own workspace.
- Platform staff/admin roles are disabled. Existing `platform_roles` rows do not grant platform access.
- The owner must sign in with email + password, then verify a TOTP authenticator code.
- The database issues a platform-owner session lasting 180 seconds. Platform RPCs reject expired sessions.

## Apply migration 038

1. Read `MIGRATION_REVIEW.md` and `BACKEND_OPERATIONS_RUNBOOK.md`.
2. Inspect the live Supabase migration history read-only. The project notes report migrations 001–024 as applied, but the applied state of 025–037 is not confirmed.
3. Do not run `supabase db push` until the remote migration history and live schema are reconciled. It could attempt to replay earlier migrations.
4. Test migration 038 on a disposable Supabase project first.
5. First inspect existing platform-admin assignments with the read-only query below. If there are multiple rows, migration 038 deliberately stops. Decide which account is the legitimate owner; do not guess.
6. If and only if you have verified the intended owner email, reconcile duplicate assignments before migration 038 with the privileged SQL Editor transaction below. It removes only rows from `platform_admins`; it does not delete users, workspaces, or customer data.
7. Back up production and verify restore before applying the migration to production.

Read-only inspection:

```sql
select p.email, p.status, a.created_at
from public.platform_admins a
join public.profiles p on p.id=a.user_id
order by a.created_at;
```

Pre-migration reconciliation, only when multiple platform-admin rows exist and the intended owner has been confirmed:

```sql
begin;

do $
declare
  owner_user_id uuid;
begin
  select u.id into owner_user_id
  from auth.users u
  join public.profiles p on p.id=u.id
  where lower(u.email)=lower('OWNER_EMAIL@example.com')
    and u.email_confirmed_at is not null
    and p.status='active';

  if owner_user_id is null then
    raise exception 'No active, email-confirmed owner account found; no changes made.';
  end if;

  delete from public.platform_admins;
  insert into public.platform_admins(user_id) values(owner_user_id);
end $;

commit;
```

This deliberately replaces platform-admin assignments with one verified owner. Run it only after confirming the exact email; it is not a public app action.

## Designate the one owner

The owner must already exist in Supabase Authentication and have a confirmed email address.

After migration 038 is applied, open Supabase Dashboard → SQL Editor. Replace the email placeholder below with the exact email of the intended owner, then run it once:

```sql
do $$
declare
  owner_user_id uuid;
begin
  if exists (select 1 from public.platform_admins) then
    raise exception 'A platform owner is already designated. No changes made.';
  end if;

  select u.id into owner_user_id
  from auth.users u
  join public.profiles p on p.id=u.id
  where lower(u.email)=lower('OWNER_EMAIL@example.com')
    and u.email_confirmed_at is not null
    and p.status='active';

  if owner_user_id is null then
    raise exception 'No active, email-confirmed Auth user matches that email. No changes made.';
  end if;

  insert into public.platform_admins(user_id) values (owner_user_id);
end $$;
```

This privileged SQL Editor action is the one-time owner designation. Do not expose it as a public RPC, browser form, signup option, or Edge Function.

If the intended owner does not yet have an Auth account, create/confirm that account through the trusted Supabase Dashboard first. Public signup must never grant owner access.

Verify the result in SQL Editor:

```sql
select p.email, p.status, a.created_at
from public.platform_admins a
join public.profiles p on p.id=a.user_id;
```

The query must return exactly one row.

If the query returns one row but it belongs to the wrong account, first confirm the intended account's email and UUID, then perform a deliberate owner transfer in SQL Editor. This is a privileged operator action, not an application feature:

```sql
begin;

do $
declare
  new_owner_id uuid;
  current_owner_count integer;
begin
  select count(*) into current_owner_count from public.platform_admins;
  if current_owner_count <> 1 then
    raise exception 'Expected exactly one current owner; found %. Reconcile manually first.', current_owner_count;
  end if;

  select u.id into new_owner_id
  from auth.users u
  join public.profiles p on p.id=u.id
  where lower(u.email)=lower('NEW_OWNER_EMAIL@example.com')
    and u.email_confirmed_at is not null
    and p.status='active';

  if new_owner_id is null then
    raise exception 'No active, email-confirmed account matches the new owner email.';
  end if;

  update public.platform_admins set user_id=new_owner_id;
end $;

commit;
```

Do not run this transfer unless you have verified the account. The unique index continues to enforce one row throughout the update.

## Owner sign-in

Open:

`https://YOUR_DOMAIN/admin/login.html`

1. Enter the designated owner's email and password.
2. On first access, scan the displayed QR code using Google Authenticator, Microsoft Authenticator, 1Password, or another TOTP authenticator.
3. Enter the six-digit code to finish enrollment.
4. On every later admin login, enter the password and the current authenticator code.
5. The admin session expires after 180 seconds. Sign in again when it expires.

Ordinary users should continue using the regular `/auth.html` sign-in and workspace pages. Visiting `/admin/` does not grant access.

## Migration status and safety

Migration 038 is additive and does not delete workspace/customer data. It refuses to apply if multiple platform-admin rows exist. It does not create an Auth user or select an owner automatically. The one-time SQL Editor designation above is required after the migration.

Do not run historical migrations 001–037, `supabase/setup_all.sql`, fixtures, or test SQL against the existing production database.
