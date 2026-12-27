-- Customer lookup and support-note timeline for scoped support staff.
begin;
create or replace function public.platform_search_customers(p_query text)
returns table(user_id uuid,email text,full_name text,account_status text,created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not (public.platform_has_permission('support.read') or public.platform_has_permission('users.read')) then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_query,'')))<3 then raise exception 'enter at least 3 characters' using errcode='22023'; end if;
 return query select p.id,p.email,p.full_name,p.status,p.created_at from public.profiles p
 where lower(p.email) like '%'||lower(btrim(p_query))||'%' or lower(p.full_name) like '%'||lower(btrim(p_query))||'%'
 order by p.created_at desc limit 30;
end $$;

create or replace function public.platform_list_support_notes(p_user_id uuid)
returns table(id bigint,status text,internal_note text,tags text[],actor uuid,created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('support.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select n.id,n.status,n.internal_note,n.tags,n.actor,n.created_at from public.platform_support_notes n
 where n.user_id=p_user_id order by n.created_at desc limit 100;
end $$;
grant execute on function public.platform_search_customers(text) to authenticated;
grant execute on function public.platform_list_support_notes(uuid) to authenticated;
commit;