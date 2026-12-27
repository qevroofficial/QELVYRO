
-- 009: a verified success that arrives after a failure or pending notice still activates the plan (amount is still checked).
create or replace function public.complete_plan_order(p_txn_ref text, p_paid boolean, p_code text, p_message text, p_amount bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.plan_orders; days integer; base timestamptz;
begin
  select * into o from public.plan_orders where txn_ref = p_txn_ref for update;
  if o.id is null then return jsonb_build_object('status','unknown'); end if;
  if o.status = 'paid' or (o.status = 'failed' and not p_paid) then return jsonb_build_object('status', o.status, 'repeat', true); end if;   -- idempotent
  if p_paid and p_amount is distinct from o.amount_paisa::bigint then
    update public.plan_orders set status = 'failed', gateway_code = left(p_code,20), gateway_message = 'amount mismatch' where id = o.id;
    insert into public.audit_log(org_id, action, detail) values (o.org_id, 'billing.amount_mismatch', jsonb_build_object('ref', p_txn_ref));
    return jsonb_build_object('status','failed','reason','amount mismatch');
  end if;
  if not p_paid then
    update public.plan_orders set status = 'failed', gateway_code = left(p_code,20), gateway_message = left(p_message,200) where id = o.id;
    return jsonb_build_object('status','failed');
  end if;
  select billing_days into days from public.plans where id = o.plan_id;
  select case when plan_id = o.plan_id and plan_until is not null and plan_until > now() then plan_until else now() end into base from public.organizations where id = o.org_id;
  update public.organizations set plan_id = o.plan_id, plan_until = base + make_interval(days => days) where id = o.org_id;
  update public.plan_orders set status = 'paid', paid_at = now(), gateway_code = left(p_code,20), gateway_message = left(p_message,200) where id = o.id;
  insert into public.audit_log(org_id, action, detail) values (o.org_id, 'billing.plan_paid', jsonb_build_object('plan', o.plan_id, 'ref', p_txn_ref));
  return jsonb_build_object('status','paid');
end $$;
