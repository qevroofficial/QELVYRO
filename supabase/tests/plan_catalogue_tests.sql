-- Run after migration 022 in a disposable Supabase project.
do $$
begin
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='is_archived') then raise exception 'plans.is_archived missing'; end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='currency_code') then raise exception 'plans.currency_code missing'; end if;
 if to_regprocedure('public.platform_create_plan(text,text,text,integer,integer,integer,integer,integer,jsonb,text)') is null then raise exception 'plan create RPC missing'; end if;
 if to_regprocedure('public.platform_archive_plan(text,boolean,text)') is null then raise exception 'plan archive RPC missing'; end if;
 if to_regprocedure('public.platform_duplicate_plan(text,text,text)') is null then raise exception 'plan duplicate RPC missing'; end if;
end $$;
