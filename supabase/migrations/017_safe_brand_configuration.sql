-- Safe global brand configuration. Values are tokens/assets, never executable markup or CSS.
begin;
create or replace function public.get_public_brand_config()
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce((select value from public.platform_settings where key='brand_config'),'{}'::jsonb)
$$;
revoke all on function public.get_public_brand_config() from public;
grant execute on function public.get_public_brand_config() to anon,authenticated;

create or replace function public.admin_save_brand_config(p_config jsonb)
returns void language plpgsql security definer set search_path=public as $$
declare k text; v text;
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 if jsonb_typeof(p_config)<>'object' or octet_length(p_config::text)>12000 then raise exception 'invalid brand configuration' using errcode='22023'; end if;
 if exists(select 1 from jsonb_object_keys(p_config) as x(key) where key not in ('primary','primary_dark','product_name','font','radius','logo_light','logo_dark','theme_default')) then raise exception 'unsupported brand setting' using errcode='22023'; end if;
 foreach k in array array['primary','primary_dark'] loop
  v:=p_config->>k;
  if v is not null and v !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'invalid brand color' using errcode='22023'; end if;
 end loop;
 v:=coalesce(p_config->>'product_name','QELVYRO');
 if char_length(v) not between 2 and 40 then raise exception 'product display name must be 2 to 40 characters' using errcode='22023'; end if;
 if coalesce(p_config->>'font','inter') not in ('inter','system') then raise exception 'font must be an approved preset' using errcode='22023'; end if;
 if coalesce(p_config->>'radius','standard') not in ('compact','standard','rounded') then raise exception 'invalid radius preset' using errcode='22023'; end if;
 if coalesce(p_config->>'theme_default','system') not in ('system','light','dark') then raise exception 'invalid theme default' using errcode='22023'; end if;
 foreach k in array array['logo_light','logo_dark'] loop
  v:=p_config->>k;
  if v is not null and v<>'' and (v !~ '^assets/img/[A-Za-z0-9._/-]+$' or position('..' in v)>0) then raise exception 'logo must use a safe local assets/img path' using errcode='22023'; end if;
 end loop;
 insert into public.platform_settings(key,value) values('brand_config',p_config)
 on conflict(key) do update set value=excluded.value;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'brand.config_updated','platform',jsonb_build_object('keys',array(select jsonb_object_keys(p_config))));
end $$;
grant execute on function public.admin_save_brand_config(jsonb) to authenticated;
commit;