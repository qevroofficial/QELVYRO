-- 019: immutable billing snapshots, coupons and invoice ledger.
-- Additive only. Apply after 018; do not reset or rerun prior migrations.
begin;

alter table public.plan_orders
 add column if not exists plan_name_snapshot text,
 add column if not exists billing_days_snapshot integer,
 add column if not exists currency_code text not null default 'PKR',
 add column if not exists discount_paisa integer not null default 0 check(discount_paisa>=0),
 add column if not exists metadata jsonb not null default '{}'::jsonb;

create or replace function public.snapshot_plan_order() returns trigger
language plpgsql security definer set search_path=public as $$
declare p public.plans;
begin
 select * into p from public.plans where id=new.plan_id;
 if p.id is null then raise exception 'plan not found' using errcode='P0002'; end if;
 new.plan_name_snapshot:=coalesce(new.plan_name_snapshot,p.name);
 new.billing_days_snapshot:=coalesce(new.billing_days_snapshot,p.billing_days);
 return new;
end $$;
drop trigger if exists plan_order_snapshot on public.plan_orders;
create trigger plan_order_snapshot before insert on public.plan_orders for each row execute function public.snapshot_plan_order();

create table if not exists public.platform_coupons(
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code ~ '^[A-Z0-9_-]{3,32}$'),
 description text not null default '',
 discount_type text not null check(discount_type in('percent','fixed')),
 discount_value integer not null check(discount_value>0),
 currency_code text not null default 'PKR' check(currency_code in('PKR','USD')),
 starts_at timestamptz, ends_at timestamptz,
 max_redemptions integer check(max_redemptions is null or max_redemptions>0),
 redemption_count integer not null default 0 check(redemption_count>=0),
 eligible_plan_ids text[] not null default '{}',
 active boolean not null default true,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(ends_at is null or starts_at is null or ends_at>starts_at),
 check(discount_type<>'percent' or discount_value<=10000)
);
create table if not exists public.platform_coupon_redemptions(
 id bigint generated always as identity primary key,
 coupon_id uuid not null references public.platform_coupons(id),
 order_id uuid not null unique references public.plan_orders(id),
 org_id uuid not null references public.organizations(id),
 user_id uuid not null references auth.users(id),
 discount_paisa integer not null check(discount_paisa>=0),
 created_at timestamptz not null default now()
);
create table if not exists public.platform_invoices(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.plan_orders(id),
 org_id uuid not null references public.organizations(id),
 invoice_number text not null unique,
 plan_id text not null,
 plan_name text not null,
 amount_paisa integer not null,
 discount_paisa integer not null default 0,
 currency_code text not null default 'PKR',
 billing_days integer not null,
 status text not null default 'paid' check(status in('paid','refunded','partially_refunded','void')),
 issued_at timestamptz not null default now(),
 metadata jsonb not null default '{}'::jsonb
);
create index if not exists platform_invoices_org_idx on public.platform_invoices(org_id,issued_at desc);
create table if not exists public.platform_payment_events(
 id bigint generated always as identity primary key,
 order_id uuid references public.plan_orders(id),
 provider text not null,
 provider_event_id text,
 event_type text not null,
 verified boolean not null default false,
 outcome text not null check(outcome in('accepted','rejected','duplicate','error')),
 redacted_detail jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(provider,provider_event_id)
);
alter table public.platform_coupons enable row level security;
alter table public.platform_coupon_redemptions enable row level security;
alter table public.platform_invoices enable row level security;
alter table public.platform_payment_events enable row level security;
revoke all on public.platform_coupons,public.platform_coupon_redemptions,public.platform_invoices,public.platform_payment_events from anon,authenticated;

create or replace function public.platform_admin_list_coupons()
returns table(id uuid,code text,description text,discount_type text,discount_value integer,currency_code text,
 starts_at timestamptz,ends_at timestamptz,max_redemptions integer,redemption_count integer,eligible_plan_ids text[],active boolean)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return query select c.id,c.code,c.description,c.discount_type,c.discount_value,c.currency_code,c.starts_at,c.ends_at,
 c.max_redemptions,c.redemption_count,c.eligible_plan_ids,c.active from public.platform_coupons c order by c.created_at desc;
end $$;

create or replace function public.platform_save_coupon(
 p_id uuid,p_code text,p_description text,p_discount_type text,p_discount_value integer,p_currency text,
 p_starts_at timestamptz,p_ends_at timestamptz,p_max_redemptions integer,p_eligible_plan_ids text[],p_active boolean
) returns uuid language plpgsql security definer set search_path=public as $$
declare cid uuid; c text;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 c:=upper(btrim(coalesce(p_code,'')));
 if c !~ '^[A-Z0-9_-]{3,32}$' then raise exception 'invalid coupon code' using errcode='22023'; end if;
 if p_discount_type not in('percent','fixed') or p_discount_value is null or p_discount_value<1 or (p_discount_type='percent' and p_discount_value>10000) then raise exception 'invalid discount' using errcode='22023'; end if;
 if p_currency not in('PKR','USD') then raise exception 'unsupported currency' using errcode='22023'; end if;
 if p_ends_at is not null and p_starts_at is not null and p_ends_at<=p_starts_at then raise exception 'end date must follow start date' using errcode='22023'; end if;
 if p_max_redemptions is not null and p_max_redemptions<1 then raise exception 'invalid redemption limit' using errcode='22023'; end if;
 if exists(select 1 from unnest(coalesce(p_eligible_plan_ids,'{}')) x left join public.plans p on p.id=x where p.id is null) then raise exception 'unknown eligible plan' using errcode='22023'; end if;
 if p_id is null then
  insert into public.platform_coupons(code,description,discount_type,discount_value,currency_code,starts_at,ends_at,max_redemptions,eligible_plan_ids,active,created_by)
  values(c,left(coalesce(p_description,''),300),p_discount_type,p_discount_value,p_currency,p_starts_at,p_ends_at,p_max_redemptions,coalesce(p_eligible_plan_ids,'{}'),coalesce(p_active,true),auth.uid()) returning id into cid;
 else
  update public.platform_coupons set code=c,description=left(coalesce(p_description,''),300),discount_type=p_discount_type,
   discount_value=p_discount_value,currency_code=p_currency,starts_at=p_starts_at,ends_at=p_ends_at,
   max_redemptions=p_max_redemptions,eligible_plan_ids=coalesce(p_eligible_plan_ids,'{}'),
   active=coalesce(p_active,false),updated_at=now() where id=p_id returning id into cid;
  if cid is null then raise exception 'coupon not found' using errcode='P0002'; end if;
 end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'coupon.saved',cid::text,jsonb_build_object('code',c,'active',p_active));
 return cid;
end $$;

create or replace function public.issue_invoice_for_paid_order() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.status='paid' and old.status is distinct from 'paid' then
  insert into public.platform_invoices(order_id,org_id,invoice_number,plan_id,plan_name,amount_paisa,discount_paisa,currency_code,billing_days)
  values(new.id,new.org_id,'QV-'||to_char(coalesce(new.paid_at,now()) at time zone 'utc','YYYYMMDD')||'-'||upper(substr(replace(new.id::text,'-',''),1,8)),
   new.plan_id,coalesce(new.plan_name_snapshot,(select name from public.plans where id=new.plan_id)),
   new.amount_paisa,new.discount_paisa,new.currency_code,
   coalesce(new.billing_days_snapshot,(select billing_days from public.plans where id=new.plan_id)))
  on conflict(order_id) do nothing;
 end if;
 return new;
end $$;
drop trigger if exists plan_order_issue_invoice on public.plan_orders;
create trigger plan_order_issue_invoice after update of status on public.plan_orders for each row execute function public.issue_invoice_for_paid_order();

create or replace function public.platform_billing_summary() returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare r jsonb;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 select jsonb_build_object('orders_total',count(*),'orders_pending',count(*) filter(where status='pending'),
 'orders_paid',count(*) filter(where status='paid'),'orders_failed',count(*) filter(where status='failed'),
 'invoices_total',(select count(*) from public.platform_invoices),
 'revenue_paisa_pkr',(select coalesce(sum(amount_paisa-discount_paisa),0) from public.platform_invoices where currency_code='PKR' and status='paid'),
 'revenue_minor_usd',(select coalesce(sum(amount_paisa-discount_paisa),0) from public.platform_invoices where currency_code='USD' and status='paid'))
 into r from public.plan_orders;
 return coalesce(r,'{}'::jsonb);
end $$;
create or replace function public.platform_list_invoices(p_limit integer default 100,p_offset integer default 0)
returns table(invoice_number text,org_id uuid,plan_name text,amount_paisa integer,discount_paisa integer,currency_code text,status text,issued_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return query select i.invoice_number,i.org_id,i.plan_name,i.amount_paisa,i.discount_paisa,i.currency_code,i.status,i.issued_at
 from public.platform_invoices i order by i.issued_at desc limit least(greatest(coalesce(p_limit,100),1),200) offset greatest(coalesce(p_offset,0),0);
end $$;
grant execute on function public.platform_admin_list_coupons() to authenticated;
grant execute on function public.platform_save_coupon(uuid,text,text,text,integer,text,timestamptz,timestamptz,integer,text[],boolean) to authenticated;
grant execute on function public.platform_billing_summary() to authenticated;
grant execute on function public.platform_list_invoices(integer,integer) to authenticated;
commit;
