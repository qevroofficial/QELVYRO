
-- 007: a suspended account loses Super Admin access; only owners/admins may overwrite stored files.
create or replace function public.is_platform_admin() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare need_mfa boolean;
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.platform_admins where user_id = auth.uid()) then return false; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and status = 'active') then return false; end if;
  select coalesce((value)::text::boolean, false) into need_mfa from public.platform_settings where key = 'require_admin_mfa';
  if coalesce(need_mfa,false) and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then return false; end if;
  return true;
end $$;
do $$ begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    execute 'drop policy if exists org_files_update on storage.objects';
    execute $p$create policy org_files_update on storage.objects for update to authenticated
      using (bucket_id = 'org-files' and public.is_org_admin(((storage.foldername(name))[1])::uuid))
      with check (bucket_id = 'org-files' and public.is_org_admin(((storage.foldername(name))[1])::uuid))$p$;
  end if;
end $$;
