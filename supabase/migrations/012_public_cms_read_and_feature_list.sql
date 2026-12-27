-- Public, read-only access to published CMS pages; no draft/revision leakage.
begin;
create or replace function public.get_published_site_page(p_slug text)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('slug',p.slug,'title',p.title,'seo_title',p.seo_title,
  'meta_description',p.meta_description,'canonical_url',p.canonical_url,'social_image',p.social_image,
  'robots',p.robots,'content',p.content,'published_at',p.published_at)
 from public.public_site_pages p where p.slug=lower(btrim(p_slug)) and p.status='published'
 limit 1
$$;
revoke all on function public.get_published_site_page(text) from public;
grant execute on function public.get_published_site_page(text) to anon,authenticated;

create or replace function public.platform_list_features()
returns table(feature_key text,display_name text,description text,category text,status text,dependencies text[],default_enabled boolean)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('features.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select f.feature_key,f.display_name,f.description,f.category,f.status,f.dependencies,f.default_enabled
 from public.feature_registry f order by f.category,f.display_name;
end $$;
grant execute on function public.platform_list_features() to authenticated;
commit;
