-- 023: owner analytics from real platform records; currency totals remain separate.
begin;
create or replace function public.platform_analytics_summary(p_from timestamptz default now()-interval '30 days',p_to timestamptz default now())
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare r jsonb;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if p_from is null or p_to is null or p_to<=p_from then raise exception 'invalid analytics date range' using errcode='22023'; end if;
 select jsonb_build_object(
  'accounts_total',(select count(*) from public.profiles),
  'accounts_new_period',(select count(*) from public.profiles where created_at>=p_from and created_at<p_to),
  'workspaces_total',(select count(*) from public.organizations),
  'active_workspaces',(select count(*) from public.organizations where status='active' and public.org_has_product_access(id)),
  'active_trials',(select count(*) from public.trial_claims where status='active' and ends_at>now()),
  'converted_trials',(select count(*) from public.trial_claims where status='converted'),
  'expired_trials',(select count(*) from public.trial_claims where status in('expired','revoked') or (status='active' and ends_at<=now())),
  'trial_claims_total',(select count(*) from public.trial_claims),
  'paid_workspaces',(select count(*) from public.organizations where plan_id<>'free' and status='active' and (plan_until is null or plan_until>now()) and trial_status<>'active'),
  'orders_pending',(select count(*) from public.plan_orders where status='pending'),
  'orders_failed',(select count(*) from public.plan_orders where status='failed'),
  'paid_invoices_pkr',(select count(*) from public.platform_invoices where currency_code='PKR' and status='paid'),
  'paid_invoices_usd',(select count(*) from public.platform_invoices where currency_code='USD' and status='paid'),
  'revenue_paisa_pkr',(select coalesce(sum(amount_paisa-discount_paisa),0) from public.platform_invoices where currency_code='PKR' and status='paid' and issued_at>=p_from and issued_at<p_to),
  'revenue_minor_usd',(select coalesce(sum(amount_paisa-discount_paisa),0) from public.platform_invoices where currency_code='USD' and status='paid' and issued_at>=p_from and issued_at<p_to),
  'estimated_mrr_paisa_pkr',(select coalesce(round(sum(p.price_paisa::numeric*30/nullif(p.billing_days,0))),0) from public.organizations o join public.plans p on p.id=o.plan_id where p.currency_code='PKR' and p.price_paisa is not null and o.status='active' and o.plan_id<>'free' and (o.plan_until is null or o.plan_until>now()) and o.trial_status<>'active'),
  'estimated_mrr_minor_usd',(select coalesce(round(sum(p.price_paisa::numeric*30/nullif(p.billing_days,0))),0) from public.organizations o join public.plans p on p.id=o.plan_id where p.currency_code='USD' and p.price_paisa is not null and o.status='active' and o.plan_id<>'free' and (o.plan_until is null or o.plan_until>now()) and o.trial_status<>'active')
 ) into r;
 return r;
end $$;
grant execute on function public.platform_analytics_summary(timestamptz,timestamptz) to authenticated;
commit;
