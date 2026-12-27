-- 028: signed-out visitors cannot call admin/platform functions.
begin;
do $$ declare f record; begin
 for f in select p.oid::regprocedure as sig, has_function_privilege('authenticated',p.oid,'execute') as auth_ok
   from pg_proc p where p.pronamespace='public'::regnamespace and p.proname ~ '^(platform|admin)_' and p.prorettype<>'trigger'::regtype loop
  execute format('revoke execute on function %s from public, anon', f.sig);
  if f.auth_ok then execute format('grant execute on function %s to authenticated', f.sig); end if;
 end loop;
end $$;
revoke execute on function public.platform_org_has_feature from authenticated;
commit;
