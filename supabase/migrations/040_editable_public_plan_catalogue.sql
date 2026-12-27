-- 040: editable public plan catalogue and safe legacy-plan retirement.
-- Apply AFTER 039 on the existing Supabase project. Additive and data-preserving.
begin;
alter table public.plans add column if not exists is_public boolean not null default true,
 add column if not exists is_featured boolean not null default false,
 add column if not exists marketing_features jsonb not null default '[]'::jsonb;
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.plans'::regclass and conname='plans_marketing_features_array') then
  alter table public.plans add constraint plans_marketing_features_array check(jsonb_typeof(marketing_features)='array');
 end if;
end $$;

-- Remove every old paid plan from public discovery without deleting referenced rows.
update public.plans set is_archived=true,is_public=false where id<>'free' and id not in('starter-v2','growth-v2','business-v2');

-- Editable starting values; owner can change these in Admin > Plans.
insert into public.plans(id,name,description,max_members,max_records,features,sort_order,price_paisa,billing_days,currency_code,is_archived,is_public,is_featured,marketing_features)
values
('starter-v2','Starter','Essential tools for a small business workspace.',2,5000,'{}'::jsonb,10,99900,30,'PKR',false,true,false,'["Customers and business records","Invoices and billing","Inventory management","Expense tracking","Basic reports"]'::jsonb),
('growth-v2','Growth','More control and collaboration as your business grows.',5,25000,'{}'::jsonb,20,199900,30,'PKR',false,true,true,'["Everything in Starter","Advanced reports","Quotations and projects","Data export and backups","Team invitations and permissions"]'::jsonb),
('business-v2','Business','Expanded capacity and management for growing teams.',15,100000,'{}'::jsonb,30,399900,30,'PKR',false,true,false,'["Everything in Growth","Advanced team management","Full reporting capabilities","Priority support","Complete backup and export"]'::jsonb)
on conflict(id) do update set name=excluded.name,description=excluded.description,max_members=excluded.max_members,max_records=excluded.max_records,
 features=excluded.features,sort_order=excluded.sort_order,price_paisa=excluded.price_paisa,billing_days=excluded.billing_days,
 currency_code=excluded.currency_code,is_archived=false,is_public=true,is_featured=excluded.is_featured,marketing_features=excluded.marketing_features;

create or replace function public.platform_list_plan_catalog_v2()
returns table(id text,name text,description text,max_members integer,max_records integer,features jsonb,sort_order integer,price_paisa integer,billing_days integer,currency_code text,is_archived boolean,is_public boolean,is_featured boolean,marketing_features jsonb)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return query select p.id,p.name,p.description,p.max_members,p.max_records,p.features,p.sort_order,p.price_paisa,p.billing_days,p.currency_code,p.is_archived,p.is_public,p.is_featured,p.marketing_features from public.plans p order by p.sort_order,p.id;
end $$;

create or replace function public.platform_save_plan(
 p_id text,p_name text,p_description text,p_max_members integer,p_max_records integer,p_price_paisa integer,p_billing_days integer,p_sort_order integer,p_features jsonb,p_currency_code text,p_is_public boolean,p_is_featured boolean,p_marketing_features jsonb
) returns void language plpgsql security definer set search_path=public as $$
declare clean_id text;clean_name text;feature_count integer;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 clean_id:=lower(btrim(coalesce(p_id,'')));clean_name:=btrim(coalesce(p_name,''));
 if clean_id !~ '^[a-z][a-z0-9_-]{1,39}$' or clean_id='free' then raise exception 'invalid or reserved plan ID' using errcode='22023'; end if;
 if char_length(clean_name) not between 2 and 80 then raise exception 'plan name must be 2–80 characters' using errcode='22023'; end if;
 if p_max_members is not null and p_max_members<1 then raise exception 'member limit must be positive or unlimited' using errcode='22023'; end if;
 if p_max_records is not null and p_max_records<1 then raise exception 'record limit must be positive or unlimited' using errcode='22023'; end if;
 if p_price_paisa is not null and p_price_paisa<1 then raise exception 'price must be positive or blank for contact pricing' using errcode='22023'; end if;
 if p_billing_days not between 1 and 366 then raise exception 'billing interval must be 1–366 days' using errcode='22023'; end if;
 if coalesce(p_currency_code,'')<>'PKR' then raise exception 'Only PKR is supported by the configured payment methods.' using errcode='22023'; end if;
 if jsonb_typeof(coalesce(p_features,'{}'::jsonb))<>'object' then raise exception 'feature entitlements must be an object' using errcode='22023'; end if;
 if exists(select 1 from jsonb_each(coalesce(p_features,'{}'::jsonb)) as e(k,v) where jsonb_typeof(e.v)<>'boolean') then raise exception 'entitlements must be true/false values' using errcode='22023'; end if;
 if exists(select 1 from jsonb_object_keys(coalesce(p_features,'{}'::jsonb)) as keys(feature_key) where not exists(select 1 from public.feature_registry f where f.feature_key=keys.feature_key)) then
  raise exception 'unknown feature key; add it to the feature registry first' using errcode='22023';
 end if;
 if jsonb_typeof(coalesce(p_marketing_features,'[]'::jsonb))<>'array' then raise exception 'website feature list must be an array' using errcode='22023'; end if;
 select count(*) into feature_count from jsonb_array_elements(coalesce(p_marketing_features,'[]'::jsonb));
 if feature_count>24 or exists(select 1 from jsonb_array_elements(coalesce(p_marketing_features,'[]'::jsonb)) as item(value) where jsonb_typeof(item.value)<>'string' or coalesce(char_length(btrim(item.value#>>'{}')),0) not between 1 and 140) then
  raise exception 'add up to 24 feature labels, each 1–140 characters' using errcode='22023';
 end if;
 insert into public.plans(id,name,description,max_members,max_records,features,sort_order,price_paisa,billing_days,currency_code,is_archived,is_public,is_featured,marketing_features)
 values(clean_id,clean_name,left(coalesce(p_description,''),500),p_max_members,p_max_records,coalesce(p_features,'{}'::jsonb),coalesce(p_sort_order,0),p_price_paisa,p_billing_days,'PKR',false,coalesce(p_is_public,false),coalesce(p_is_featured,false),coalesce(p_marketing_features,'[]'::jsonb))
 on conflict(id) do update set name=excluded.name,description=excluded.description,max_members=excluded.max_members,max_records=excluded.max_records,features=excluded.features,sort_order=excluded.sort_order,price_paisa=excluded.price_paisa,billing_days=excluded.billing_days,currency_code='PKR',is_public=excluded.is_public,is_featured=excluded.is_featured,marketing_features=excluded.marketing_features;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'plan.saved',clean_id,jsonb_build_object('name',clean_name,'public',coalesce(p_is_public,false),'featured',coalesce(p_is_featured,false),'price_paisa',p_price_paisa));
end $$;
grant execute on function public.platform_list_plan_catalog_v2() to authenticated;
grant execute on function public.platform_save_plan(text,text,text,integer,integer,integer,integer,integer,jsonb,text,boolean,boolean,jsonb) to authenticated;

-- Block hidden and archived plans even when the checkout RPC is called directly.
create or replace function public.create_plan_order(p_org uuid,p_plan text)
returns table(order_id uuid,txn_ref text,amount_paisa integer,plan_name text)
language plpgsql security definer set search_path=public as $$
declare pl public.plans;oid uuid;ref text;n integer;
begin
 if coalesce(public.org_role(p_org),'')<>'owner' then raise exception 'only the workspace owner can buy a plan' using errcode='42501'; end if;
 select * into pl from public.plans where id=p_plan;
 if pl.id is null or pl.price_paisa is null or pl.is_archived or not pl.is_public then raise exception 'this plan is not currently available for purchase' using errcode='22023'; end if;
 if pl.currency_code<>'PKR' then raise exception 'unsupported plan currency for configured payment methods' using errcode='22023'; end if;
 select count(*) into n from public.plan_orders where org_id=p_org and status='pending' and created_at>now()-interval '1 day';
 if n>=10 then raise exception 'too many unfinished payments today; try again tomorrow' using errcode='53400'; end if;
 ref:='T'||to_char(now() at time zone 'utc','YYYYMMDDHH24MISS')||substr(replace(gen_random_uuid()::text,'-',''),1,5);
 insert into public.plan_orders(org_id,plan_id,amount_paisa,txn_ref,created_by) values(p_org,p_plan,pl.price_paisa,ref,auth.uid()) returning id into oid;
 return query select oid,ref,pl.price_paisa,pl.name;
end $$;
grant execute on function public.create_plan_order(uuid,text) to authenticated;
commit;
