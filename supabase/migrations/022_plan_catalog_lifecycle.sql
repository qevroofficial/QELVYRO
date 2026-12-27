-- 022: safe plan catalogue lifecycle (create, duplicate, archive without deleting history).
begin;
alter table public.plans add column if not exists description text not null default '';
alter table public.plans add column if not exists is_archived boolean not null default false;
alter table public.plans add column if not exists currency_code text not null default 'PKR' check(currency_code in('PKR','USD'));
create index if not exists plans_public_catalog_idx on public.plans(is_archived,sort_order);

create or replace function public.platform_list_plan_catalog()
returns table(id text,name text,description text,max_members integer,max_records integer,features jsonb,sort_order integer,
 price_paisa integer,billing_days integer,currency_code text,is_archived boolean)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return query select p.id,p.name,p.description,p.max_members,p.max_records,p.features,p.sort_order,p.price_paisa,p.billing_days,p.currency_code,p.is_archived
 from public.plans p order by p.sort_order,p.id;
end $$;

create or replace function public.platform_create_plan(
 p_id text,p_name text,p_description text,p_max_members integer,p_max_records integer,
 p_price_paisa integer,p_billing_days integer,p_sort_order integer,p_features jsonb,p_currency_code text
) returns void language plpgsql security definer set search_path=public as $$
declare clean_id text;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 clean_id:=lower(btrim(coalesce(p_id,'')));
 if clean_id !~ '^[a-z][a-z0-9_-]{1,39}$' or clean_id='free' then raise exception 'plan ID must be 2–40 lowercase letters/numbers/_/- and cannot be free' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_name,''))) not between 2 and 80 then raise exception 'plan name must be 2–80 characters' using errcode='22023'; end if;
 if p_max_members is not null and p_max_members<1 then raise exception 'member limit must be positive or unlimited' using errcode='22023'; end if;
 if p_max_records is not null and p_max_records<1 then raise exception 'record limit must be positive or unlimited' using errcode='22023'; end if;
 if p_price_paisa is not null and p_price_paisa<1 then raise exception 'price must be positive or not purchasable online' using errcode='22023'; end if;
 if p_billing_days not between 1 and 366 then raise exception 'billing interval must be 1–366 days' using errcode='22023'; end if;
 if jsonb_typeof(coalesce(p_features,'{}'::jsonb))<>'object' then raise exception 'features must be an object' using errcode='22023'; end if;
 if p_currency_code not in('PKR','USD') then raise exception 'unsupported currency' using errcode='22023'; end if;
 if p_currency_code<>'PKR' and p_price_paisa is not null then raise exception 'online checkout currently supports PKR only; USD plans must be not purchasable until a matching gateway is configured' using errcode='22023'; end if;
 insert into public.plans(id,name,description,max_members,max_records,features,sort_order,price_paisa,billing_days,currency_code,is_archived)
 values(clean_id,btrim(p_name),left(coalesce(p_description,''),500),p_max_members,p_max_records,coalesce(p_features,'{}'),coalesce(p_sort_order,0),p_price_paisa,p_billing_days,p_currency_code,false);
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'plan.created',clean_id,jsonb_build_object('name',p_name,'currency',p_currency_code));
end $$;

create or replace function public.platform_archive_plan(p_id text,p_archive boolean,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if p_id='free' then raise exception 'internal free/expired state cannot be archived' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'enter a reason of at least 8 characters' using errcode='22023'; end if;
 update public.plans set is_archived=coalesce(p_archive,false) where id=p_id;
 if not found then raise exception 'plan not found' using errcode='P0002'; end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),case when p_archive then 'plan.archived' else 'plan.restored' end,p_id,jsonb_build_object('reason',left(p_reason,300)));
end $$;

create or replace function public.platform_duplicate_plan(p_source_id text,p_new_id text,p_new_name text)
returns void language plpgsql security definer set search_path=public as $$
declare p public.plans;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 select * into p from public.plans where id=p_source_id;
 if p.id is null then raise exception 'source plan not found' using errcode='P0002'; end if;
 perform public.platform_create_plan(p_new_id,p_new_name,p.description,p.max_members,p.max_records,p.price_paisa,p.billing_days,p.sort_order+1,p.features,p.currency_code);
end $$;
grant execute on function public.platform_list_plan_catalog() to authenticated;
grant execute on function public.platform_create_plan(text,text,text,integer,integer,integer,integer,integer,jsonb,text) to authenticated;
grant execute on function public.platform_archive_plan(text,boolean,text) to authenticated;
grant execute on function public.platform_duplicate_plan(text,text,text) to authenticated;
commit;
