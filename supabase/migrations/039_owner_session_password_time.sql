-- 039: fix owner session creation (038 read a claim Supabase never issues).
-- Safe to run again. Changes one function; no data is touched.
-- Rollback: re-run the platform_owner_start_session definition from 038.
begin;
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

  -- Supabase tokens have no auth_time claim. The password time is in amr and is
  -- not renewed by token refresh or MFA verification.
  select max((method->>'timestamp')::bigint) into v_auth_time
  from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
  where method->>'method'='password';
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
revoke all on function public.platform_owner_start_session() from public, anon;
grant execute on function public.platform_owner_start_session() to authenticated;
commit;
