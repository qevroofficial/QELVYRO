-- 021: trusted server-side feature entitlements for record writes.
-- Collection rules are opt-in so existing workflows remain unchanged until mapped by the owner.
begin;
create table if not exists public.platform_collection_feature_rules(
 collection text primary key,
 feature_key text not null references public.feature_registry(feature_key) on update cascade on delete restrict,
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.platform_collection_feature_rules enable row level security;
revoke all on public.platform_collection_feature_rules from anon,authenticated;

create or replace function public.platform_list_collection_feature_rules()
returns table(collection text,feature_key text,display_name text,updated_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('features.write') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select r.collection,r.feature_key,f.display_name,r.updated_at
 from public.platform_collection_feature_rules r join public.feature_registry f using(feature_key) order by r.collection;
end $$;

create or replace function public.platform_set_collection_feature_rule(p_collection text,p_feature_key text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.platform_has_permission('features.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_collection is null or p_collection !~ '^[a-zA-Z][a-zA-Z0-9_-]{0,79}$' then raise exception 'invalid collection key' using errcode='22023'; end if;
 if p_feature_key is null or not exists(select 1 from public.feature_registry where feature_key=p_feature_key) then raise exception 'feature does not exist' using errcode='22023'; end if;
 insert into public.platform_collection_feature_rules(collection,feature_key,updated_by,updated_at)
 values(p_collection,p_feature_key,auth.uid(),now())
 on conflict(collection) do update set feature_key=excluded.feature_key,updated_by=auth.uid(),updated_at=now();
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'feature.collection_rule_set',p_collection,jsonb_build_object('feature_key',p_feature_key));
end $$;

create or replace function public.platform_org_has_feature(p_org uuid,p_feature_key text)
returns boolean language plpgsql stable security definer set search_path=public as $$
declare active_trial boolean; plan_key text; enabled boolean;
begin
 if not public.org_has_product_access(p_org) then return false; end if;
 select exists(select 1 from public.trial_claims t where t.org_id=p_org and t.status='active' and t.ends_at>now()) into active_trial;
 select o.plan_id into plan_key from public.organizations o where o.id=p_org;
 if not exists(select 1 from public.feature_registry f where f.feature_key=p_feature_key and f.status='enabled') then return false; end if;
 if active_trial then
  select coalesce(default_enabled,false) into enabled from public.feature_registry where feature_key=p_feature_key;
 else
  select coalesce((p.features->>p_feature_key)::boolean,false) into enabled
  from public.plans p where p.id=plan_key;
 end if;
 return coalesce(enabled,false);
exception when others then return false;
end $$;

create or replace function public.can_write(p_org uuid,p_collection text) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare r text:=public.org_role(p_org); required_feature text;
begin
 if r is null or r='viewer' or not public.org_has_product_access(p_org) then return false; end if;
 if r not in('owner','admin','manager','staff','accountant') then return false; end if;
 if r='staff' and p_collection not in('customers','items','invoices','quotations','payments','stockMoves','appointments','projects','cases','meta') then return false; end if;
 if r='accountant' and p_collection not in('customers','invoices','quotations','payments','expenses','stockMoves','meta') then return false; end if;
 select feature_key into required_feature from public.platform_collection_feature_rules where collection=p_collection;
 if required_feature is not null and not public.platform_org_has_feature(p_org,required_feature) then return false; end if;
 return true;
end $$;
grant execute on function public.platform_list_collection_feature_rules() to authenticated;
grant execute on function public.platform_set_collection_feature_rule(text,text) to authenticated;
grant execute on function public.platform_org_has_feature(uuid,text) to authenticated;
commit;
