-- 038: enforce one platform owner and remove platform staff/admin elevation.
-- Additive and data-preserving. Does not modify workspace memberships or customer records.
begin;

do $$
declare owner_count integer;
begin
  select count(*) into owner_count from public.platform_admins;
  if owner_count > 1 then
    raise exception 'Migration 038 stopped: platform_admins contains % rows. Choose the single intended owner before applying this migration; no account was changed.', owner_count;
  end if;
end $$;

-- A constant-expression unique index makes a second platform owner impossible,
-- including concurrent inserts made by privileged operators.
create unique index if not exists platform_admins_single_owner_idx
  on public.platform_admins ((true));

comment on table public.platform_admins is
  'Exactly one designated QELVYRO platform owner. Workspace owners are separate memberships.';

-- The owner session is server-side and expires after 180 seconds. Auth sessions alone
-- never grant access to platform administration.
create table if not exists public.platform_owner_sessions (
  user_id uuid primary key references public.platform_admins(user_id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.platform_owner_sessions enable row level security;
revoke all on public.platform_owner_sessions from public, anon, authenticated;
revoke all on public.platform_admins from public, anon, authenticated;
revoke all on public.platform_roles from public, anon, authenticated;

-- MFA is mandatory for the sole platform owner.
insert into public.platform_settings(key,value)
values ('require_admin_mfa','true'::jsonb)
on conflict(key) do update set value='true'::jsonb;

create or replace function public.am_i_platform_owner_identity()
returns boolean
language sql stable security definer set search_path=public as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.platform_admins a
      join public.profiles p on p.id=a.user_id
      where a.user_id=auth.uid() and p.status='active'
    )
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path=public as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.platform_admins a
      join public.profiles p on p.id=a.user_id
      join public.platform_owner_sessions s on s.user_id=a.user_id
      where a.user_id=auth.uid()
        and p.status='active'
        and s.expires_at > now()
        and coalesce(auth.jwt()->>'aal','aal1')='aal2'
        and exists (
          select 1
          from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
          where method->>'method'='totp'
        )
    )
$$;

create or replace function public.platform_owner_start_session()
returns timestamptz
language plpgsql security definer set search_path=public as $$
declare
  v_auth_time bigint;
  v_expiry timestamptz;
begin
  if not public.am_i_platform_owner_identity() then
    raise exception 'This account is not the designated platform owner.' using errcode='42501';
  end if;
  if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
    raise exception 'Authenticator verification is required.' using errcode='42501';
  end if;
  if not exists (
    select 1
    from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
    where method->>'method'='totp'
  ) then
    raise exception 'A verified authenticator-app code is required.' using errcode='42501';
  end if;

  v_auth_time := nullif(auth.jwt()->>'auth_time','')::bigint;
  if v_auth_time is null
     or v_auth_time < extract(epoch from clock_timestamp())::bigint - 180
     or v_auth_time > extract(epoch from clock_timestamp())::bigint + 30 then
    raise exception 'Your password sign-in is too old. Sign in again.' using errcode='42501';
  end if;

  v_expiry := clock_timestamp() + interval '180 seconds';
  insert into public.platform_owner_sessions(user_id,expires_at,created_at)
  values(auth.uid(),v_expiry,clock_timestamp())
  on conflict(user_id) do update
    set expires_at=excluded.expires_at,created_at=excluded.created_at;
  return v_expiry;
end $$;

create or replace function public.platform_owner_session_expires_at()
returns timestamptz
language sql stable security definer set search_path=public as $$
  select s.expires_at
  from public.platform_owner_sessions s
  where s.user_id=auth.uid() and s.expires_at>now()
    and public.is_platform_admin()
$$;

create or replace function public.platform_owner_end_session()
returns void
language sql security definer set search_path=public as $$
  delete from public.platform_owner_sessions where user_id=auth.uid()
$$;

create or replace function public.am_i_platform_admin()
returns boolean
language sql stable security definer set search_path=public as $$
  select public.is_platform_admin()
$$;

-- Platform staff roles are disabled. There is one platform owner and no platform admins.
create or replace function public.platform_has_permission(p_permission text)
returns boolean
language sql stable security definer set search_path=public as $$
  select public.is_platform_admin()
$$;

create or replace function public.platform_set_role(p_user_id uuid,p_role text,p_permissions jsonb,p_reason text)
returns void
language plpgsql security definer set search_path=public as $$
begin
  raise exception 'QELVYRO uses a single-owner platform model. Platform staff role assignment is disabled.' using errcode='42501';
end $$;

create or replace function public.platform_revoke_role(p_user_id uuid,p_reason text)
returns void
language plpgsql security definer set search_path=public as $$
begin
  raise exception 'QELVYRO uses a single-owner platform model. Platform staff role assignment is disabled.' using errcode='42501';
end $$;

revoke all on function public.am_i_platform_owner_identity() from public, anon;
revoke all on function public.platform_owner_start_session() from public, anon;
revoke all on function public.platform_owner_session_expires_at() from public, anon;
revoke all on function public.platform_owner_end_session() from public, anon;
revoke all on function public.platform_set_role(uuid,text,jsonb,text) from public, anon, authenticated;
revoke all on function public.platform_revoke_role(uuid,text) from public, anon, authenticated;
revoke all on function public.platform_search_users(text) from public, anon, authenticated;
revoke all on function public.platform_list_roles() from public, anon, authenticated;

grant execute on function public.am_i_platform_owner_identity() to authenticated;
grant execute on function public.platform_owner_start_session() to authenticated;
grant execute on function public.platform_owner_session_expires_at() to authenticated;
grant execute on function public.platform_owner_end_session() to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.am_i_platform_admin() to authenticated;
grant execute on function public.platform_has_permission(text) to authenticated;

commit;
