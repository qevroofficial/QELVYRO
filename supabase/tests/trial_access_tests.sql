-- Trial access smoke tests. Run only in a disposable Supabase test project after migration 010.
-- These queries are intentionally observational; use dedicated test accounts to exercise RPCs.
do $$
begin
  if to_regprocedure('public.org_has_product_access(uuid)') is null then
    raise exception 'org_has_product_access is missing; apply migration 010';
  end if;
  if to_regprocedure('public.org_trial_status(uuid)') is null then
    raise exception 'org_trial_status is missing; apply migration 010';
  end if;
  if to_regprocedure('public.admin_save_trial_settings(integer,integer[])') is null then
    raise exception 'admin trial settings RPC is missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='trial_claims_status_end_idx') then
    raise exception 'trial claims index is missing';
  end if;
end $$;

-- Manual test matrix (use two test users and at least two workspaces):
-- 1. First eligible workspace gets trial_status=active, plan_id=pro, end=start+7 days.
-- 2. A second workspace for the same user gets no second trial.
-- 3. A different eligible user gets their own trial.
-- 4. After setting trial_claims.ends_at in the past in the disposable DB,
--    org_has_product_access=false and can_write=false while can_read remains role-based.
-- 5. A verified payment updates the plan, sets trial_claims.status=converted, and retains records.
-- 6. A pending/failed payment does not grant access.
-- 7. admin_set_trial_status requires platform-admin access and a reason.
