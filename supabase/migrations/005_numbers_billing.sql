-- Bill numbers (unique across devices) and plan payments (JazzCash).

-- ---------- Bill / quotation / case numbers ----------
-- Each device reserves a small block of numbers from the server, so two people billing at the same
-- time (even offline) never receive the same number. Unused numbers in a block are skipped (gaps are possible).
create table if not exists public.number_counters (
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind   text not null check (kind in ('inv','quo','case')),
  next_value bigint not null default 1,
  primary key (org_id, kind)
);
alter table public.number_counters enable row level security;   -- no policies: only the function below touches it

create or replace function public.reserve_numbers(p_org uuid, p_kind text, p_count integer, p_floor bigint default 1) returns bigint
language plpgsql security definer set search_path = public as $$
declare coll text; start_v bigint;
begin
  coll := case p_kind when 'inv' then 'invoices' when 'quo' then 'quotations' when 'case' then 'cases' else null end;
  if coll is null then raise exception 'unknown number kind' using errcode = '22023'; end if;
  if not public.can_write(p_org, coll) then raise exception 'not allowed' using errcode = '42501'; end if;
  p_count := least(greatest(coalesce(p_count,10),1),50);
  p_floor := least(greatest(coalesce(p_floor,1),1),999999000);
  insert into public.number_counters(org_id, kind, next_value) values (p_org, p_kind, p_floor + p_count)
  on conflict (org_id, kind) do update
    set next_value = greatest(public.number_counters.next_value, p_floor) + p_count
  returning next_value - p_count into start_v;
  return start_v;      -- caller owns start_v .. start_v + p_count - 1
end $$;
grant execute on function public.reserve_numbers(uuid, text, integer, bigint) to authenticated;

-- ---------- Plan payments ----------
create table if not exists public.plan_orders (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  plan_id     text not null references public.plans(id),
  amount_paisa integer not null,
  txn_ref     text not null unique,
  status      text not null default 'pending' check (status in ('pending','paid','failed')),
  created_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now(),
  paid_at     timestamptz,
  gateway_code text,
  gateway_message text
);
create index if not exists plan_orders_org_idx on public.plan_orders(org_id, created_at desc);
alter table public.plan_orders enable row level security;
revoke all on public.plan_orders from anon, authenticated;
grant select on public.plan_orders to authenticated;
drop policy if exists plan_orders_owner_read on public.plan_orders;
create policy plan_orders_owner_read on public.plan_orders for select to authenticated using (public.is_org_admin(org_id));

-- The amount always comes from the plans table, never from the browser.
create or replace function public.create_plan_order(p_org uuid, p_plan text) returns table (order_id uuid, txn_ref text, amount_paisa integer, plan_name text)
language plpgsql security definer set search_path = public as $$
declare pl public.plans; oid uuid; ref text; n integer;
begin
  if coalesce(public.org_role(p_org),'') <> 'owner' then raise exception 'only the workspace owner can buy a plan' using errcode = '42501'; end if;
  select * into pl from public.plans where id = p_plan;
  if pl.id is null or pl.price_paisa is null then raise exception 'this plan cannot be bought online' using errcode = '22023'; end if;
  select count(*) into n from public.plan_orders where org_id = p_org and status = 'pending' and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'too many unfinished payments today; try again tomorrow' using errcode = '53400'; end if;
  ref := 'T' || to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS') || substr(replace(gen_random_uuid()::text,'-',''), 1, 5);   -- 20 characters
  insert into public.plan_orders(org_id, plan_id, amount_paisa, txn_ref, created_by) values (p_org, p_plan, pl.price_paisa, ref, auth.uid()) returning id into oid;
  return query select oid, ref, pl.price_paisa, pl.name;
end $$;
grant execute on function public.create_plan_order(uuid, text) to authenticated;

-- Called ONLY by the server-side payment function (service_role) after it verified JazzCash's signature.
create or replace function public.complete_plan_order(p_txn_ref text, p_paid boolean, p_code text, p_message text, p_amount bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.plan_orders; days integer; base timestamptz;
begin
  select * into o from public.plan_orders where txn_ref = p_txn_ref for update;
  if o.id is null then return jsonb_build_object('status','unknown'); end if;
  if o.status <> 'pending' then return jsonb_build_object('status', o.status, 'repeat', true); end if;   -- idempotent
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
revoke all on function public.complete_plan_order(text, boolean, text, text, bigint) from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.complete_plan_order(text, boolean, text, text, bigint) to service_role; end if; end $$;

create or replace function public.admin_list_orders(p_limit integer default 100) returns table (created_at timestamptz, org_name text, plan_id text, amount_paisa integer, status text, txn_ref text, gateway_code text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select po.created_at, o.name, po.plan_id, po.amount_paisa, po.status, po.txn_ref, po.gateway_code
    from public.plan_orders po join public.organizations o on o.id = po.org_id order by po.created_at desc limit least(coalesce(p_limit,100),500);
end $$;
grant execute on function public.admin_list_orders(integer) to authenticated;

-- Plans are public information (shown on the pricing page before sign-in).
grant select on public.plans to anon;
drop policy if exists plans_public_read on public.plans;
create policy plans_public_read on public.plans for select to anon using (true);

-- Functions created in this file must not be callable by anonymous visitors.
revoke all on all functions in schema public from public, anon;
