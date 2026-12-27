-- Run after migration 024 in a disposable Supabase project.
do $$
declare t text; rel oid;
begin
 foreach t in array array['platform_support_tickets','platform_support_ticket_comments'] loop
  rel:=to_regclass('public.'||t);
  if rel is null then raise exception 'missing support table %',t; end if;
  if not (select relrowsecurity from pg_class where oid=rel) then raise exception 'RLS not enabled on %',t; end if;
  if has_table_privilege('anon',rel,'select') or has_table_privilege('authenticated',rel,'select') then raise exception 'direct reads must be revoked on %',t; end if;
 end loop;
 if to_regprocedure('public.platform_create_support_ticket(uuid,text,text,text)') is null then raise exception 'ticket create RPC missing'; end if;
 if to_regprocedure('public.platform_update_support_ticket(bigint,text,text,uuid,text)') is null then raise exception 'ticket update RPC missing'; end if;
 if to_regprocedure('public.platform_add_ticket_comment(bigint,text)') is null then raise exception 'ticket comment RPC missing'; end if;
end $$;
