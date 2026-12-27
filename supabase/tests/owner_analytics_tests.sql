-- Run after migration 023 in a disposable Supabase project.
do $$
begin
 if to_regprocedure('public.platform_analytics_summary(timestamp with time zone,timestamp with time zone)') is null then raise exception 'owner analytics RPC missing'; end if;
 if has_function_privilege('anon','public.platform_analytics_summary(timestamp with time zone,timestamp with time zone)','execute') then raise exception 'anon must not execute owner analytics'; end if;
end $$;
