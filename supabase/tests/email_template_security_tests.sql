-- Run after migrations 001–020 in a disposable Supabase project.
do $$
begin
 if to_regclass('public.platform_email_templates') is null then raise exception 'missing email template table'; end if;
 if not (select relrowsecurity from pg_class where oid='public.platform_email_templates'::regclass) then raise exception 'email templates must have RLS enabled'; end if;
 if has_table_privilege('anon','public.platform_email_templates','select') then raise exception 'anon must not read email templates'; end if;
 if has_table_privilege('authenticated','public.platform_email_templates','select') then raise exception 'authenticated must not read email templates directly'; end if;
 if to_regprocedure('public.platform_list_email_templates()') is null then raise exception 'missing email template list RPC'; end if;
 if to_regprocedure('public.platform_save_email_template(text,text,text,text,boolean)') is null then raise exception 'missing email template save RPC'; end if;
end $$;
