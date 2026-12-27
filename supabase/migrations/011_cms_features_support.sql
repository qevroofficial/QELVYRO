-- QELVYRO V2 platform content, feature registry and support operations.
-- Additive only. Apply after migrations 001-010; never reset existing data.
begin;

create table if not exists public.platform_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role_key text not null check (role_key in ('owner','admin','billing_manager','content_editor','support_agent','analyst')),
  permissions jsonb not null default '{}'::jsonb,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.feature_registry (
  feature_key text primary key check (feature_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  display_name text not null,
  description text not null default '',
  category text not null default 'product',
  status text not null default 'enabled' check (status in ('enabled','disabled','beta','coming_soon')),
  dependencies text[] not null default '{}',
  default_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.public_site_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+([-/][a-z0-9]+)*$'),
  title text not null,
  seo_title text not null default '',
  meta_description text not null default '',
  canonical_url text not null default '',
  social_image text not null default '',
  robots text not null default 'index,follow' check (robots in ('index,follow','noindex,nofollow')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  content jsonb not null default '{"sections":[]}'::jsonb check (jsonb_typeof(content)='object'),
  published_at timestamptz,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists public_site_pages_status_idx on public.public_site_pages(status, updated_at desc);

create table if not exists public.public_site_revisions (
  id bigint generated always as identity primary key,
  page_id uuid not null references public.public_site_pages(id) on delete cascade,
  revision_no integer not null,
  snapshot jsonb not null,
  action text not null check (action in ('draft_saved','published','restored')),
  actor uuid references auth.users(id),
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique(page_id, revision_no)
);

create table if not exists public.platform_support_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open','waiting','resolved')),
  internal_note text not null check (char_length(internal_note) between 1 and 5000),
  tags text[] not null default '{}',
  actor uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists platform_support_user_idx on public.platform_support_notes(user_id, created_at desc);

create table if not exists public.platform_notification_events (
  id bigint generated always as identity primary key,
  event_key text not null unique,
  recipient_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','processing','sent','failed','skipped')),
  attempts integer not null default 0 check (attempts between 0 and 20),
  available_at timestamptz not null default now(),
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists platform_notification_queue_idx on public.platform_notification_events(status, available_at);

alter table public.platform_roles enable row level security;
alter table public.feature_registry enable row level security;
alter table public.public_site_pages enable row level security;
alter table public.public_site_revisions enable row level security;
alter table public.platform_support_notes enable row level security;
alter table public.platform_notification_events enable row level security;

revoke all on public.platform_roles, public.feature_registry, public.public_site_pages,
  public.public_site_revisions, public.platform_support_notes, public.platform_notification_events
from anon, authenticated;

create or replace function public.platform_has_permission(p_permission text)
returns boolean language plpgsql stable security definer set search_path=public as $$
declare r text; p jsonb;
begin
  if not public.is_platform_admin() then return false; end if;
  select role_key, permissions into r,p from public.platform_roles where user_id=auth.uid();
  if not found then return true; end if; -- legacy platform_admins remain full owner until explicitly assigned a scoped role
  if r='owner' then return true; end if;
  return coalesce((p->>p_permission)::boolean,false);
end $$;

create or replace function public.platform_list_pages()
returns table(id uuid,slug text,title text,seo_title text,meta_description text,robots text,status text,content jsonb,updated_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('cms.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select p.id,p.slug,p.title,p.seo_title,p.meta_description,p.robots,p.status,p.content,p.updated_at
 from public.public_site_pages p order by p.updated_at desc;
end $$;

create or replace function public.platform_save_page(
 p_id uuid,p_slug text,p_title text,p_seo_title text,p_meta_description text,p_robots text,p_content jsonb
) returns uuid language plpgsql security definer set search_path=public as $$
declare pid uuid; rev integer; clean_slug text;
begin
 if not public.platform_has_permission('cms.write') then raise exception 'not allowed' using errcode='42501'; end if;
 clean_slug:=lower(btrim(coalesce(p_slug,'')));
 if clean_slug !~ '^[a-z0-9]+([-/][a-z0-9]+)*$' or char_length(clean_slug)>120 then raise exception 'invalid page slug' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_title,''))) not between 2 and 120 then raise exception 'page title must be 2 to 120 characters' using errcode='22023'; end if;
 if jsonb_typeof(p_content)<>'object' or octet_length(p_content::text)>500000 then raise exception 'invalid page content or content too large' using errcode='22023'; end if;
 if p_robots not in ('index,follow','noindex,nofollow') then raise exception 'invalid robots policy' using errcode='22023'; end if;
 if p_id is null then
  insert into public.public_site_pages(slug,title,seo_title,meta_description,robots,content,created_by,updated_by)
  values(clean_slug,btrim(p_title),left(coalesce(p_seo_title,''),160),left(coalesce(p_meta_description,''),320),p_robots,p_content,auth.uid(),auth.uid())
  returning id into pid;
 else
  update public.public_site_pages set slug=clean_slug,title=btrim(p_title),seo_title=left(coalesce(p_seo_title,''),160),
   meta_description=left(coalesce(p_meta_description,''),320),robots=p_robots,content=p_content,updated_by=auth.uid(),updated_at=now()
   where id=p_id and status<>'archived' returning id into pid;
  if pid is null then raise exception 'page not found or archived' using errcode='P0002'; end if;
 end if;
 select coalesce(max(revision_no),0)+1 into rev from public.public_site_revisions where page_id=pid;
 insert into public.public_site_revisions(page_id,revision_no,snapshot,action,actor)
 select pid,rev,jsonb_build_object('slug',slug,'title',title,'seo_title',seo_title,'meta_description',meta_description,'robots',robots,'content',content),'draft_saved',auth.uid()
 from public.public_site_pages where id=pid;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'cms.draft_saved',pid::text,jsonb_build_object('slug',clean_slug,'revision',rev));
 return pid;
end $$;

create or replace function public.platform_publish_page(p_id uuid,p_confirm boolean)
returns void language plpgsql security definer set search_path=public as $$
declare rev integer;
begin
 if not public.platform_has_permission('cms.publish') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_confirm is not true then raise exception 'explicit publish confirmation required' using errcode='22023'; end if;
 update public.public_site_pages set status='published',published_at=now(),updated_by=auth.uid(),updated_at=now()
 where id=p_id and status<>'archived';
 if not found then raise exception 'page not found or archived' using errcode='P0002'; end if;
 select coalesce(max(revision_no),0)+1 into rev from public.public_site_revisions where page_id=p_id;
 insert into public.public_site_revisions(page_id,revision_no,snapshot,action,actor)
 select id,rev,jsonb_build_object('slug',slug,'title',title,'seo_title',seo_title,'meta_description',meta_description,'robots',robots,'content',content),'published',auth.uid()
 from public.public_site_pages where id=p_id;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'cms.published',p_id::text,jsonb_build_object('revision',rev));
end $$;

create or replace function public.platform_restore_page(p_id uuid,p_revision integer,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare snap jsonb; rev integer;
begin
 if not public.platform_has_permission('cms.publish') then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'restore reason must be at least 8 characters' using errcode='22023'; end if;
 select snapshot into snap from public.public_site_revisions where page_id=p_id and revision_no=p_revision;
 if snap is null then raise exception 'revision not found' using errcode='P0002'; end if;
 update public.public_site_pages set slug=snap->>'slug',title=snap->>'title',seo_title=coalesce(snap->>'seo_title',''),
  meta_description=coalesce(snap->>'meta_description',''),robots=coalesce(snap->>'robots','index,follow'),
  content=snap->'content',status='draft',updated_by=auth.uid(),updated_at=now() where id=p_id;
 if not found then raise exception 'page not found' using errcode='P0002'; end if;
 select coalesce(max(revision_no),0)+1 into rev from public.public_site_revisions where page_id=p_id;
 insert into public.public_site_revisions(page_id,revision_no,snapshot,action,actor,reason)
 values(p_id,rev,snap,'restored',auth.uid(),btrim(p_reason));
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'cms.restored',p_id::text,jsonb_build_object('revision',p_revision,'reason',p_reason));
end $$;

create or replace function public.platform_set_feature(p_key text,p_name text,p_description text,p_category text,p_status text,p_dependencies text[],p_default_enabled boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.platform_has_permission('features.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_status not in ('enabled','disabled','beta','coming_soon') then raise exception 'invalid feature status' using errcode='22023'; end if;
 insert into public.feature_registry(feature_key,display_name,description,category,status,dependencies,default_enabled)
 values(p_key,btrim(p_name),coalesce(p_description,''),coalesce(p_category,'product'),p_status,coalesce(p_dependencies,'{}'),coalesce(p_default_enabled,true))
 on conflict(feature_key) do update set display_name=excluded.display_name,description=excluded.description,category=excluded.category,
 status=excluded.status,dependencies=excluded.dependencies,default_enabled=excluded.default_enabled,updated_at=now();
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'feature.configured',p_key,jsonb_build_object('status',p_status));
end $$;

create or replace function public.platform_add_support_note(p_user_id uuid,p_note text,p_status text,p_tags text[])
returns bigint language plpgsql security definer set search_path=public as $$
declare nid bigint;
begin
 if not public.platform_has_permission('support.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_status not in ('open','waiting','resolved') or char_length(btrim(coalesce(p_note,''))) not between 1 and 5000 then raise exception 'invalid support note' using errcode='22023'; end if;
 insert into public.platform_support_notes(user_id,internal_note,status,tags,actor)
 values(p_user_id,btrim(p_note),p_status,coalesce(p_tags,'{}'),auth.uid()) returning id into nid;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'support.note_added',p_user_id::text,jsonb_build_object('note_id',nid,'status',p_status));
 return nid;
end $$;

grant execute on function public.platform_has_permission(text) to authenticated;
grant execute on function public.platform_list_pages() to authenticated;
grant execute on function public.platform_save_page(uuid,text,text,text,text,text,jsonb) to authenticated;
grant execute on function public.platform_publish_page(uuid,boolean) to authenticated;
grant execute on function public.platform_restore_page(uuid,integer,text) to authenticated;
grant execute on function public.platform_set_feature(text,text,text,text,text,text[],boolean) to authenticated;
grant execute on function public.platform_add_support_note(uuid,text,text,text[]) to authenticated;

commit;
