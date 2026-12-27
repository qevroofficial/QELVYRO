-- Scoped platform staff roles and revision inspection. Owner assignment is never exposed here.
begin;
create or replace function public.platform_list_roles()
returns table(user_id uuid,email text,full_name text,role_key text,permissions jsonb,updated_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('roles.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select p.id,p.email,p.full_name,r.role_key,r.permissions,r.updated_at
 from public.platform_roles r join public.profiles p on p.id=r.user_id order by p.email;
end $$;

create or replace function public.platform_set_role(p_user_id uuid,p_role text,p_permissions jsonb,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare allowed text[]:=array['cms.read','cms.write','cms.publish','features.read','features.write','support.read','support.write','billing.read','billing.write','users.read','users.write','analytics.read','roles.read'];
begin
 if not public.is_platform_admin() or exists(select 1 from public.platform_roles where user_id=auth.uid() and role_key<>'owner') then
  raise exception 'only the designated platform owner can manage staff roles' using errcode='42501';
 end if;
 if p_user_id=auth.uid() then raise exception 'you cannot change your own platform role' using errcode='22023'; end if;
 if p_role not in ('admin','billing_manager','content_editor','support_agent','analyst') then raise exception 'invalid staff role; owner role is protected' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'provide a reason of at least 8 characters' using errcode='22023'; end if;
 if jsonb_typeof(coalesce(p_permissions,'{}'::jsonb))<>'object' then raise exception 'permissions must be an object' using errcode='22023'; end if;
 if exists(select 1 from jsonb_each(coalesce(p_permissions,'{}'::jsonb)) e where not (e.key=any(allowed)) or jsonb_typeof(e.value)<>'boolean') then
  raise exception 'permission keys or values are not allowed' using errcode='22023';
 end if;
 if exists(select 1 from public.platform_roles where user_id=p_user_id and role_key='owner') then raise exception 'protected owner role cannot be changed' using errcode='42501'; end if;
 insert into public.platform_roles(user_id,role_key,permissions,granted_by)
 values(p_user_id,p_role,coalesce(p_permissions,'{}'::jsonb),auth.uid())
 on conflict(user_id) do update set role_key=excluded.role_key,permissions=excluded.permissions,granted_by=auth.uid(),updated_at=now();
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'platform.role_changed',p_user_id::text,jsonb_build_object('role',p_role,'permissions',p_permissions,'reason',p_reason));
end $$;

create or replace function public.platform_revoke_role(p_user_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() or exists(select 1 from public.platform_roles where user_id=auth.uid() and role_key<>'owner') then raise exception 'only owner can revoke platform roles' using errcode='42501'; end if;
 if p_user_id=auth.uid() or char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'invalid target or reason' using errcode='22023'; end if;
 if exists(select 1 from public.platform_roles where user_id=p_user_id and role_key='owner') then raise exception 'protected owner cannot be revoked' using errcode='42501'; end if;
 delete from public.platform_roles where user_id=p_user_id;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'platform.role_revoked',p_user_id::text,jsonb_build_object('reason',p_reason));
end $$;

create or replace function public.platform_list_page_revisions(p_page_id uuid)
returns table(revision_no integer,action text,actor uuid,reason text,created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('cms.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select r.revision_no,r.action,r.actor,r.reason,r.created_at from public.public_site_revisions r
 where r.page_id=p_page_id order by r.revision_no desc limit 100;
end $$;

grant execute on function public.platform_list_roles() to authenticated;
grant execute on function public.platform_set_role(uuid,text,jsonb,text) to authenticated;
grant execute on function public.platform_revoke_role(uuid,text) to authenticated;
grant execute on function public.platform_list_page_revisions(uuid) to authenticated;
commit;