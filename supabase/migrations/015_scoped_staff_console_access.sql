-- Scoped platform staff may use only RPCs protected by platform_has_permission.
-- Legacy owner/admin RPCs continue to require the original platform_admins allowlist.
begin;
create or replace function public.is_platform_admin() returns boolean
language plpgsql stable security definer set search_path=public as $$
declare need_mfa boolean;
begin
 if auth.uid() is null or not exists(select 1 from public.platform_admins where user_id=auth.uid()) then return false; end if;
 select coalesce((value)::text::boolean,false) into need_mfa from public.platform_settings where key='require_admin_mfa';
 if coalesce(need_mfa,false) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then return false; end if;
 return true;
end $$;

create or replace function public.platform_has_permission(p_permission text)
returns boolean language plpgsql stable security definer set search_path=public as $$
declare r text; p jsonb; need_mfa boolean;
begin
 if auth.uid() is null then return false; end if;
 select coalesce((value)::text::boolean,false) into need_mfa from public.platform_settings where key='require_admin_mfa';
 if coalesce(need_mfa,false) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then return false; end if;
 if exists(select 1 from public.platform_admins where user_id=auth.uid()) then
  return true;
 end if;
 select role_key,permissions into r,p from public.platform_roles where user_id=auth.uid();
 if not found or r='owner' then return false; end if;
 return coalesce((p->>p_permission)::boolean,false);
end $$;
commit;