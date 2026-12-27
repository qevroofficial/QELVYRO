-- Owner-scoped user lookup for platform role assignment. Returns no auth secrets.
begin;
create or replace function public.platform_search_users(p_query text)
returns table(user_id uuid,email text,full_name text,has_platform_access boolean,role_key text)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() or exists(select 1 from public.platform_roles where user_id=auth.uid() and role_key<>'owner') then
  raise exception 'only the platform owner can search staff accounts' using errcode='42501';
 end if;
 if char_length(btrim(coalesce(p_query,'')))<3 then raise exception 'enter at least 3 characters' using errcode='22023'; end if;
 return query select p.id,p.email,p.full_name,exists(select 1 from public.platform_admins a where a.user_id=p.id),r.role_key
 from public.profiles p left join public.platform_roles r on r.user_id=p.id
 where lower(p.email) like '%'||lower(btrim(p_query))||'%' or lower(p.full_name) like '%'||lower(btrim(p_query))||'%'
 order by p.email limit 25;
end $$;
grant execute on function public.platform_search_users(text) to authenticated;
commit;