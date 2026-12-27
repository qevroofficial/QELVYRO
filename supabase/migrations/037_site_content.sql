-- 037: admin-editable public website text, links and image paths. Additive and re-runnable.
begin;
create table if not exists public.site_content (
  page text not null check (page in ('site','index','features','pricing','about','security','privacy','terms','404')),
  key text not null check (key ~ '^[sp]_[0-9a-f]{10}(_[0-9]{1,3})?$'),
  value text not null check (char_length(value) between 1 and 3000),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (page,key)
);
alter table public.site_content enable row level security;
revoke all on public.site_content from anon,authenticated;

create or replace function public.get_site_content(p_page text) returns jsonb
language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) from public.site_content where page in ('site',p_page)
$$;
revoke all on function public.get_site_content(text) from public;
grant execute on function public.get_site_content(text) to anon,authenticated;

-- p_changes: {"key": "new value"} saves; {"key": null} restores the value in the HTML file.
-- Keys starting s_ (header and footer) are stored once and shared by all pages.
create or replace function public.platform_save_site_content(p_page text,p_changes jsonb) returns integer
language plpgsql security definer set search_path=public as $$
declare k text; v jsonb; n integer:=0; target text;
begin
  if not public.platform_has_permission('cms.publish') then raise exception 'not allowed' using errcode='42501'; end if;
  if p_page not in ('index','features','pricing','about','security','privacy','terms','404') then
    raise exception 'unknown page' using errcode='22023'; end if;
  if jsonb_typeof(p_changes) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_changes)) > 300 then
    raise exception 'invalid changes' using errcode='22023'; end if;
  for k,v in select * from jsonb_each(p_changes) loop
    target := case when k like 's\_%' then 'site' else p_page end;
    if jsonb_typeof(v)='null' or btrim(coalesce(v#>>'{}',''))='' then
      delete from public.site_content where page=target and key=k;
    elsif jsonb_typeof(v)<>'string' then raise exception 'values must be text' using errcode='22023';
    else
      insert into public.site_content(page,key,value,updated_by) values(target,k,v#>>'{}',auth.uid())
      on conflict (page,key) do update set value=excluded.value,updated_by=excluded.updated_by,updated_at=now();
    end if;
    n:=n+1;
  end loop;
  insert into public.platform_audit(actor,action,target,detail)
  values(auth.uid(),'cms.content_saved',p_page,jsonb_build_object('fields',n));
  perform public.emit_platform_change_event('public','cms.published','*');
  return n;
end $$;
revoke all on function public.platform_save_site_content(text,jsonb) from public,anon;
grant execute on function public.platform_save_site_content(text,jsonb) to authenticated;
commit;
