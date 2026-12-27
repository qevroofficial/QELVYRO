-- 010: one-time full-access trial and owner control foundations.
-- Additive only. Does not delete, rename or rewrite existing customer/business records.
alter table public.organizations add column if not exists trial_started_at timestamptz, add column if not exists trial_ends_at timestamptz, add column if not exists trial_status text not null default 'not_started';
do $$ begin
 if not exists(select 1 from pg_constraint where conname='organizations_trial_status_check') then
  alter table public.organizations add constraint organizations_trial_status_check check(trial_status in('not_started','active','converted','expired','revoked'));
 end if;
end $$;
create table if not exists public.trial_claims(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 org_id uuid not null unique references public.organizations(id) on delete cascade,
 started_at timestamptz not null, ends_at timestamptz not null,
 status text not null default 'active' check(status in('active','converted','expired','revoked')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(ends_at>started_at)
);
create index if not exists trial_claims_status_end_idx on public.trial_claims(status,ends_at);
alter table public.trial_claims enable row level security;
revoke all on public.trial_claims from anon,authenticated;
insert into public.platform_settings(key,value) values('trial_duration_days','7'::jsonb),('trial_reminder_hours','[48,24]'::jsonb) on conflict(key) do nothing;

-- Existing eligible accounts receive one rollout trial on their oldest free workspace.
with eligible as(
 select distinct on(o.owner_id) o.owner_id,o.id from public.organizations o
 where o.plan_id='free'
 and not exists(select 1 from public.organizations p where p.owner_id=o.owner_id and p.plan_id<>'free' and(p.plan_until is null or p.plan_until>now()))
 and not exists(select 1 from public.trial_claims t where t.user_id=o.owner_id)
 order by o.owner_id,o.created_at,o.id
), claimed as(
 insert into public.trial_claims(user_id,org_id,started_at,ends_at,status)
 select owner_id,id,now(),now()+interval '7 days','active' from eligible
 on conflict(user_id) do nothing returning org_id,started_at,ends_at
)
update public.organizations o set plan_id='pro',plan_until=c.ends_at,trial_started_at=c.started_at,trial_ends_at=c.ends_at,trial_status='active'
from claimed c where o.id=c.org_id;

create or replace function public.org_has_product_access(p_org uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select coalesce((select o.status='active' and(
  (o.plan_id<>'free' and(o.plan_until is null or o.plan_until>now()))
  or exists(select 1 from public.trial_claims t where t.org_id=o.id and t.status='active' and t.ends_at>now())
 ) from public.organizations o where o.id=p_org),false)
$$;
create or replace function public.org_plan_id(p_org uuid) returns text
language sql stable security definer set search_path=public as $$
 select case when public.org_has_product_access(o.id) then o.plan_id else 'free' end from public.organizations o where o.id=p_org
$$;
create or replace function public.can_write(p_org uuid,p_collection text) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare r text:=public.org_role(p_org);
begin
 if r is null or r='viewer' or not public.org_has_product_access(p_org) then return false; end if;
 if r in('owner','admin','manager') then return true; end if;
 if r='staff' then return p_collection in('customers','items','invoices','quotations','payments','stockMoves','appointments','projects','cases','meta'); end if;
 if r='accountant' then return p_collection in('customers','invoices','quotations','payments','expenses','stockMoves','meta'); end if;
 return false;
end $$;

create or replace function public.create_organization(p_name text) returns uuid
language plpgsql security definer set search_path=public as $$
declare oid uuid; claimed_org uuid; n integer; days integer:=7; started timestamptz:=clock_timestamp(); ends_at timestamptz;
begin
 if auth.uid() is null then raise exception 'not signed in' using errcode='28000'; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'account suspended' using errcode='42501'; end if;
 p_name:=btrim(coalesce(p_name,''));
 if char_length(p_name)<2 or char_length(p_name)>120 then raise exception 'workspace name must be 2 to 120 characters' using errcode='22023'; end if;
 select count(*) into n from public.organizations where owner_id=auth.uid();
 if n>=5 then raise exception 'workspace limit reached (5 per account)' using errcode='53400'; end if;
 begin select(value #>> '{}')::integer into days from public.platform_settings where key='trial_duration_days';
 exception when others then days:=7; end;
 days:=least(greatest(coalesce(days,7),1),14); ends_at:=started+make_interval(days=>days);
 insert into public.organizations(name,owner_id,plan_id,trial_status) values(p_name,auth.uid(),'free','not_started') returning id into oid;
 insert into public.memberships(org_id,user_id,role) values(oid,auth.uid(),'owner');
 insert into public.trial_claims(user_id,org_id,started_at,ends_at,status) values(auth.uid(),oid,started,ends_at,'active')
 on conflict(user_id) do nothing returning org_id into claimed_org;
 if claimed_org is not null then
  update public.organizations set plan_id='pro',plan_until=ends_at,trial_started_at=started,trial_ends_at=ends_at,trial_status='active' where id=oid;
  insert into public.audit_log(org_id,actor,action,detail) values(oid,auth.uid(),'trial.created',jsonb_build_object('starts_at',started,'ends_at',ends_at,'duration_days',days));
 else
  insert into public.audit_log(org_id,actor,action,detail) values(oid,auth.uid(),'workspace.created',jsonb_build_object('trial','not_eligible'));
 end if;
 insert into public.audit_log(org_id,actor,action) values(oid,auth.uid(),'workspace.created');
 return oid;
end $$;

create or replace function public.org_trial_status(p_org uuid) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare o public.organizations; t public.trial_claims; access_ok boolean; trial_active boolean; paid_active boolean; current_status text;
begin
 if not public.is_active_member(p_org) then raise exception 'not allowed' using errcode='42501'; end if;
 select * into o from public.organizations where id=p_org;
 select * into t from public.trial_claims where org_id=p_org;
 trial_active:=coalesce(t.status='active' and t.ends_at>now(),false);
 paid_active:=o.plan_id<>'free' and(o.plan_until is null or o.plan_until>now()) and not trial_active;
 access_ok:=public.org_has_product_access(p_org);
 if t.status='active' and t.ends_at<=now() then
  update public.trial_claims set status='expired',updated_at=now() where org_id=p_org and status='active';
  update public.organizations set trial_status='expired' where id=p_org and trial_status='active';
  insert into public.audit_log(org_id,actor,action,detail) values(p_org,null,'trial.expired',jsonb_build_object('ends_at',t.ends_at));
 end if;
 current_status:=case when t.status='active' and t.ends_at<=now() then 'expired' else coalesce(t.status,'not_started') end;
 return jsonb_build_object('has_access',access_ok,'trial_status',current_status,'trial_started_at',t.started_at,'trial_ends_at',t.ends_at,
 'trial_active',trial_active,'paid_active',paid_active,'plan_id',public.org_plan_id(p_org),
 'seconds_remaining',case when trial_active then greatest(0,extract(epoch from(t.ends_at-now()))::bigint) else 0 end);
end $$;

create or replace function public.admin_get_trial_settings() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return jsonb_build_object('duration_days',coalesce((select(value #>> '{}')::integer from public.platform_settings where key='trial_duration_days'),7),
 'reminder_hours',coalesce((select value from public.platform_settings where key='trial_reminder_hours'),'[48,24]'::jsonb));
end $$;
create or replace function public.admin_save_trial_settings(p_duration_days integer,p_reminder_hours integer[]) returns void
language plpgsql security definer set search_path=public as $$
declare hrs integer[];
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if p_duration_days<1 or p_duration_days>14 then raise exception 'trial duration must be between 1 and 14 days' using errcode='22023'; end if;
 if coalesce(array_length(p_reminder_hours,1),0)>8 then raise exception 'use no more than 8 reminders' using errcode='22023'; end if;
 select array_agg(distinct h order by h) into hrs from unnest(coalesce(p_reminder_hours,array[48,24])) h where h between 1 and 168;
 if coalesce(array_length(hrs,1),0)=0 then raise exception 'add at least one reminder between 1 and 168 hours' using errcode='22023'; end if;
 insert into public.platform_settings(key,value) values('trial_duration_days',to_jsonb(p_duration_days)) on conflict(key) do update set value=excluded.value;
 insert into public.platform_settings(key,value) values('trial_reminder_hours',to_jsonb(hrs)) on conflict(key) do update set value=excluded.value;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'trial.settings','platform',jsonb_build_object('duration_days',p_duration_days,'reminder_hours',hrs));
end $$;

create or replace function public.admin_control_overview() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return jsonb_build_object('users',(select count(*) from public.profiles),'workspaces',(select count(*) from public.organizations),
 'active_trials',(select count(*) from public.trial_claims where status='active' and ends_at>now()),
 'expired_trials',(select count(*) from public.trial_claims where status in('expired','revoked') or(status='active' and ends_at<=now())),
 'paid_workspaces',(select count(*) from public.organizations o where o.plan_id<>'free' and(o.plan_until is null or o.plan_until>now())
 and not exists(select 1 from public.trial_claims t where t.org_id=o.id and t.status='active' and t.ends_at>now())),
 'pending_payments',(select count(*) from public.plan_orders where status='pending'));
end $$;
create or replace function public.admin_list_plans()
returns table(id text,name text,max_members integer,max_records integer,features jsonb,sort_order integer,price_paisa integer,billing_days integer)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return query select p.id,p.name,p.max_members,p.max_records,p.features,p.sort_order,p.price_paisa,p.billing_days from public.plans p order by p.sort_order,p.id;
end $$;
create or replace function public.admin_update_plan(p_id text,p_name text,p_max_members integer,p_max_records integer,p_price_paisa integer,p_billing_days integer,p_sort_order integer,p_features jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if p_id='free' then raise exception 'the expired-access state is not a sellable plan' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_name,''))) not between 2 and 80 then raise exception 'plan name must be 2 to 80 characters' using errcode='22023'; end if;
 if p_max_members is not null and p_max_members<1 then raise exception 'member limit must be positive or unlimited' using errcode='22023'; end if;
 if p_max_records is not null and p_max_records<1 then raise exception 'record limit must be positive or unlimited' using errcode='22023'; end if;
 if p_price_paisa is not null and p_price_paisa<1 then raise exception 'price must be positive or not purchasable online' using errcode='22023'; end if;
 if p_billing_days<1 or p_billing_days>366 then raise exception 'billing interval must be 1 to 366 days' using errcode='22023'; end if;
 if jsonb_typeof(coalesce(p_features,'{}'::jsonb))<>'object' then raise exception 'features must be an object' using errcode='22023'; end if;
 update public.plans set name=btrim(p_name),max_members=p_max_members,max_records=p_max_records,price_paisa=p_price_paisa,
 billing_days=p_billing_days,sort_order=coalesce(p_sort_order,0),features=coalesce(p_features,'{}'::jsonb) where id=p_id;
 if not found then raise exception 'plan not found' using errcode='P0002'; end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'plan.updated',p_id,
 jsonb_build_object('name',p_name,'max_members',p_max_members,'max_records',p_max_records,'price_paisa',p_price_paisa,'billing_days',p_billing_days));
end $$;

create or replace function public.admin_set_trial_status(p_org uuid,p_action text,p_days integer,p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare t public.trial_claims; new_end timestamptz;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'enter a reason of at least 8 characters' using errcode='22023'; end if;
 select * into t from public.trial_claims where org_id=p_org for update;
 if t.org_id is null then raise exception 'no trial exists for this workspace' using errcode='P0002'; end if;
 if t.status='converted' then raise exception 'a converted trial cannot be changed' using errcode='22023'; end if;
 if p_action='extend' then
  if p_days is null or p_days<1 or p_days>14 then raise exception 'extension must be 1 to 14 days' using errcode='22023'; end if;
  new_end:=greatest(t.ends_at,now())+make_interval(days=>p_days);
  update public.trial_claims set ends_at=new_end,status='active',updated_at=now() where org_id=p_org;
  update public.organizations set trial_ends_at=new_end,trial_status='active',plan_id='pro',plan_until=new_end where id=p_org;
 elsif p_action='revoke' then
  update public.trial_claims set ends_at=greatest(now(),t.started_at+interval '1 second'),status='revoked',updated_at=now() where org_id=p_org;
  update public.organizations set trial_ends_at=now(),trial_status='revoked',plan_until=now() where id=p_org;
 else raise exception 'unsupported trial action' using errcode='22023';
 end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'trial.'||p_action,p_org::text,jsonb_build_object('days',p_days,'reason',left(p_reason,300)));
end $$;

create or replace function public.complete_plan_order(p_txn_ref text,p_paid boolean,p_code text,p_message text,p_amount bigint) returns jsonb
language plpgsql security definer set search_path=public as $$
declare o public.plan_orders; days integer; base timestamptz;
begin
 select * into o from public.plan_orders where txn_ref=p_txn_ref for update;
 if o.id is null then return jsonb_build_object('status','unknown'); end if;
 if o.status='paid' or(o.status='failed' and not p_paid) then return jsonb_build_object('status',o.status,'repeat',true); end if;
 if p_paid and p_amount is distinct from o.amount_paisa::bigint then
  update public.plan_orders set status='failed',gateway_code=left(p_code,20),gateway_message='amount mismatch' where id=o.id;
  insert into public.audit_log(org_id,action,detail) values(o.org_id,'billing.amount_mismatch',jsonb_build_object('ref',p_txn_ref));
  return jsonb_build_object('status','failed','reason','amount mismatch');
 end if;
 if not p_paid then update public.plan_orders set status='failed',gateway_code=left(p_code,20),gateway_message=left(p_message,200) where id=o.id; return jsonb_build_object('status','failed'); end if;
 select billing_days into days from public.plans where id=o.plan_id;
 select case when plan_id=o.plan_id and plan_until is not null and plan_until>now() then plan_until else now() end into base from public.organizations where id=o.org_id;
 update public.organizations set plan_id=o.plan_id,plan_until=base+make_interval(days=>days) where id=o.org_id;
 update public.trial_claims set status='converted',updated_at=now() where org_id=o.org_id and status='active';
 update public.organizations set trial_status='converted' where id=o.org_id and trial_status='active';
 update public.plan_orders set status='paid',paid_at=now(),gateway_code=left(p_code,20),gateway_message=left(p_message,200) where id=o.id;
 insert into public.audit_log(org_id,action,detail) values(o.org_id,'billing.plan_paid',jsonb_build_object('plan',o.plan_id,'ref',p_txn_ref));
 return jsonb_build_object('status','paid');
end $$;

revoke all on function public.org_has_product_access(uuid) from public,anon;
revoke all on function public.org_trial_status(uuid) from public,anon;
revoke all on function public.admin_get_trial_settings() from public,anon;
revoke all on function public.admin_save_trial_settings(integer,integer[]) from public,anon;
revoke all on function public.admin_control_overview() from public,anon;
revoke all on function public.admin_list_plans() from public,anon;
revoke all on function public.admin_update_plan(text,text,integer,integer,integer,integer,integer,jsonb) from public,anon;
revoke all on function public.admin_set_trial_status(uuid,text,integer,text) from public,anon;
revoke all on function public.complete_plan_order(text,boolean,text,text,bigint) from public,anon,authenticated;
grant execute on function public.org_has_product_access(uuid) to authenticated;
grant execute on function public.org_trial_status(uuid) to authenticated;
grant execute on function public.admin_get_trial_settings() to authenticated;
grant execute on function public.admin_save_trial_settings(integer,integer[]) to authenticated;
grant execute on function public.admin_control_overview() to authenticated;
grant execute on function public.admin_list_plans() to authenticated;
grant execute on function public.admin_update_plan(text,text,integer,integer,integer,integer,integer,jsonb) to authenticated;
grant execute on function public.admin_set_trial_status(uuid,text,integer,text) to authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then grant execute on function public.complete_plan_order(text,boolean,text,text,bigint) to service_role; end if; end $$;

-- Manual platform plan assignment must never bypass payment verification.
create or replace function public.admin_set_org_plan(p_org uuid,p_plan text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 raise exception 'Paid plan activation must come from verified payment confirmation. Manual plan assignment is disabled.' using errcode='42501';
end $$;

-- Manual platform plan assignment must never bypass payment verification.
create or replace function public.admin_set_org_plan(p_org uuid,p_plan text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 raise exception 'Paid plan activation must come from verified payment confirmation. Manual plan assignment is disabled.' using errcode='42501';
end $$;
