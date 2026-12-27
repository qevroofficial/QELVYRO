-- Run after migrations 001–019 in a disposable Supabase project.
-- These checks validate structural security and invoice idempotency prerequisites;
-- they do not replace a real provider sandbox payment or full RLS test suite.
do $$
declare t text; rel oid;
begin
 foreach t in array array['platform_coupons','platform_coupon_redemptions','platform_invoices','platform_payment_events'] loop
  rel:=to_regclass('public.'||t);
  if rel is null then raise exception 'missing table public.%',t; end if;
  if not (select relrowsecurity from pg_class where oid=rel) then raise exception 'RLS is not enabled on public.%',t; end if;
  if has_table_privilege('anon',rel,'select') then raise exception 'anon unexpectedly has SELECT on public.%',t; end if;
  if has_table_privilege('authenticated',rel,'select') then raise exception 'authenticated unexpectedly has direct SELECT on public.%',t; end if;
 end loop;
 if to_regprocedure('public.platform_admin_list_coupons()') is null then raise exception 'missing coupon list RPC'; end if;
 if to_regprocedure('public.platform_save_coupon(uuid,text,text,text,integer,text,timestamp with time zone,timestamp with time zone,integer,text[],boolean)') is null then raise exception 'missing coupon save RPC'; end if;
 if to_regprocedure('public.platform_billing_summary()') is null then raise exception 'missing billing summary RPC'; end if;
 if to_regprocedure('public.platform_list_invoices(integer,integer)') is null then raise exception 'missing invoice list RPC'; end if;
 if not exists(select 1 from pg_trigger where tgname='plan_order_issue_invoice' and not tgisinternal) then raise exception 'missing paid-order invoice trigger'; end if;
 if not exists(select 1 from pg_indexes where schemaname='public' and tablename='platform_invoices' and indexdef ilike '%UNIQUE%' and indexdef ilike '%order_id%') then
  raise exception 'invoice order id is not protected by a unique index';
 end if;
end $$;
