-- QELVYRO schema (Supabase / PostgreSQL). Run files 001..004 in order, or run ../setup_all.sql once.
-- Safe to read before running: nothing here stores secrets.

create table if not exists public.plans (
  id          text primary key,
  name        text not null,
  max_members integer,            -- null = unlimited
  max_records integer,            -- null = unlimited
  features    jsonb not null default '{}'::jsonb,
  sort_order  integer not null default 0,
  price_paisa integer check (price_paisa is null or price_paisa > 0),   -- null = not purchasable online
  billing_days integer not null default 30
);

insert into public.plans (id, name, max_members, max_records, features, sort_order) values
  ('free',     'Free',     3,    5000,   '{"export":true,"multi_user":true}'::jsonb, 1),
  ('pro',      'Pro',      15,   100000, '{"export":true,"multi_user":true}'::jsonb, 2),
  ('business', 'Business', null, null,   '{"export":true,"multi_user":true}'::jsonb, 3)
on conflict (id) do nothing;

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text not null default '',
  status     text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 120),
  owner_id   uuid not null references public.profiles(id),
  plan_id    text not null default 'free' references public.plans(id),
  status     text not null default 'active' check (status in ('active','suspended')),
  plan_until timestamptz,                      -- null = no expiry (manually assigned plans)
  created_at timestamptz not null default now()
);
create index if not exists organizations_owner_idx on public.organizations(owner_id);

create table if not exists public.memberships (
  org_id     uuid not null references public.organizations(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       text not null check (role in ('owner','admin','manager','staff','accountant','viewer')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships(user_id);
create unique index if not exists one_owner_per_org on public.memberships(org_id) where role = 'owner';

create table if not exists public.invitations (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  email       text not null,
  role        text not null check (role in ('admin','manager','staff','accountant','viewer')),
  token_hash  text not null unique,
  status      text not null default 'pending' check (status in ('pending','accepted','revoked')),
  invited_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '7 days')
);
create index if not exists invitations_org_idx on public.invitations(org_id);

-- One row per business record (customers, invoices, payments, ...). The app's own
-- record is stored untouched in "data". Rows are never hard-deleted by users:
-- deletes are tombstones (deleted = true) so financial history stays traceable.
create table if not exists public.records (
  org_id     uuid not null references public.organizations(id) on delete cascade,
  collection text not null,
  id         text not null,
  data       jsonb,
  deleted    boolean not null default false,
  client_ts  bigint not null default 0,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (org_id, collection, id)
);
create index if not exists records_pull_idx on public.records(org_id, updated_at);

create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  org_id     uuid not null references public.organizations(id) on delete cascade,
  actor      uuid,
  action     text not null,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_org_idx on public.audit_log(org_id, created_at desc);

-- Platform (Super Admin) tables: reachable only through SECURITY DEFINER functions.
create table if not exists public.platform_admins (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.platform_settings (
  key   text primary key,
  value jsonb not null
);
insert into public.platform_settings(key, value) values ('require_admin_mfa', 'false'::jsonb)
  on conflict (key) do nothing;
create table if not exists public.platform_audit (
  id         bigint generated always as identity primary key,
  actor      uuid not null,
  action     text not null,
  target     text,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- New auth user -> profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name)
  values (new.id, coalesce(new.email,''), coalesce(left(new.raw_user_meta_data->>'full_name', 120), ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile email in step with the sign-in email (invitations match on it).
create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = coalesce(new.email,'') where id = new.id;
  return new;
end $$;
drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.handle_user_email_change();
