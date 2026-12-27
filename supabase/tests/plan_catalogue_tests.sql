-- Run after migration 022 in a disposable Supabase project.
do $$
begin
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='is_archived') then raise exception 'plans.is_archived missing'; end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='currency_code') then raise exception 'plans.currency_code missing'; end if;
 if to_regprocedure('public.platform_create_plan(text,text,text,integer,integer,integer,integer,integer,jsonb,text)') is null then raise exception 'plan create RPC missing'; end if;
 if to_regprocedure('public.platform_archive_plan(text,boolean,text)') is null then raise exception 'plan archive RPC missing'; end if;
 if to_regprocedure('public.platform_duplicate_plan(text,text,text)') is null then raise exception 'plan duplicate RPC missing'; end if;
end $$;

-- 040 editable public catalogue checks (run after migration 040).
do $$
begin
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='is_public') then raise exception 'plans.is_public missing'; end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='is_featured') then raise exception 'plans.is_featured missing'; end if;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='plans' and column_name='marketing_features') then raise exception 'plans.marketing_features missing'; end if;
 if to_regprocedure('public.platform_list_plan_catalog_v2()') is null then raise exception 'editable catalogue RPC missing'; end if;
 if to_regprocedure('public.platform_save_plan(text,text,text,integer,integer,integer,integer,integer,jsonb,text,boolean,boolean,jsonb)') is null then raise exception 'plan save RPC missing'; end if;
 if (select count(*) from public.plans where id in('starter-v2','growth-v2','business-v2') and not is_archived and is_public)<>3 then raise exception 'three new public plans must exist'; end if;
 if exists(select 1 from public.plans where id not in('free','starter-v2','growth-v2','business-v2') and not is_archived) then raise exception 'legacy paid plans must be archived'; end if;
 if exists(select 1 from public.organizations o left join public.plans p on p.id=o.plan_id where p.id is null) then raise exception 'organization plan references must remain valid'; end if;
end $$;
