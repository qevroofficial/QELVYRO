-- Run after migration 021 in a disposable Supabase project.
do $$
begin
 if to_regclass('public.platform_collection_feature_rules') is null then raise exception 'missing collection feature rules'; end if;
 if not (select relrowsecurity from pg_class where oid='public.platform_collection_feature_rules'::regclass) then raise exception 'collection rules require RLS'; end if;
 if has_table_privilege('anon','public.platform_collection_feature_rules','select') or has_table_privilege('authenticated','public.platform_collection_feature_rules','select') then raise exception 'collection rules must not be directly readable'; end if;
 if to_regprocedure('public.platform_org_has_feature(uuid,text)') is null then raise exception 'missing entitlement evaluator'; end if;
 if to_regprocedure('public.platform_set_collection_feature_rule(text,text)') is null then raise exception 'missing collection gate setter'; end if;
end $$;
