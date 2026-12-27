-- 035: secure realtime invalidation events and immutable published CMS snapshots.
-- Additive only. Test on a disposable Supabase project before proposing production application.
begin;

-- Keep the last published slug separate from the editable CMS draft row. This prevents
-- draft edits to an already-published page from changing the public version prematurely.
alter table public.public_site_pages add column if not exists published_slug text;
update public.public_site_pages p
set published_slug = coalesce(
  (select r.snapshot->>'slug' from public.public_site_revisions r
   where r.page_id=p.id and r.action='published' order by r.revision_no desc limit 1),
  p.slug
)
where p.status='published' and p.published_slug is null;
create unique index if not exists public_site_pages_published_slug_uidx
  on public.public_site_pages(published_slug) where status='published' and published_slug is not null;

create or replace function public.get_published_site_page(p_slug text)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'slug', coalesce(r.snapshot->>'slug',p.published_slug,p.slug),
    'title', coalesce(r.snapshot->>'title',p.title),
    'seo_title', coalesce(r.snapshot->>'seo_title',p.seo_title),
    'meta_description', coalesce(r.snapshot->>'meta_description',p.meta_description),
    'canonical_url', p.canonical_url,
    'social_image', p.social_image,
    'robots', coalesce(r.snapshot->>'robots',p.robots),
    'content', coalesce(r.snapshot->'content',p.content),
    'published_at', p.published_at
  )
  from public.public_site_pages p
  left join lateral (
    select rev.snapshot from public.public_site_revisions rev
    where rev.page_id=p.id and rev.action='published'
    order by rev.revision_no desc limit 1
  ) r on true
  where coalesce(p.published_slug,p.slug)=lower(btrim(p_slug))
    and p.status='published'
  limit 1
$$;
revoke all on function public.get_published_site_page(text) from public;
grant execute on function public.get_published_site_page(text) to anon, authenticated;

-- A publish operation updates the published slug and stores an immutable published
-- revision in the same transaction. Saving a draft never replaces that snapshot.
create or replace function public.platform_publish_page(p_id uuid,p_confirm boolean)
returns void language plpgsql security definer set search_path=public as $$
declare rev integer;
begin
  if not public.platform_has_permission('cms.publish') then
    raise exception 'not allowed' using errcode='42501';
  end if;
  if p_confirm is not true then
    raise exception 'explicit publish confirmation required' using errcode='22023';
  end if;
  update public.public_site_pages
  set status='published', published_slug=slug, published_at=now(),
      updated_by=auth.uid(), updated_at=now()
  where id=p_id and status<>'archived';
  if not found then raise exception 'page not found or archived' using errcode='P0002'; end if;
  select coalesce(max(revision_no),0)+1 into rev
  from public.public_site_revisions where page_id=p_id;
  insert into public.public_site_revisions(page_id,revision_no,snapshot,action,actor)
  select id,rev,jsonb_build_object(
    'slug',slug,'title',title,'seo_title',seo_title,
    'meta_description',meta_description,'robots',robots,'content',content
  ),'published',auth.uid()
  from public.public_site_pages where id=p_id;
  insert into public.platform_audit(actor,action,target,detail)
  values(auth.uid(),'cms.published',p_id::text,jsonb_build_object('revision',rev));
end $$;
grant execute on function public.platform_publish_page(uuid,boolean) to authenticated;

create table if not exists public.platform_change_events (
  id bigint generated always as identity primary key,
  audience text not null check (audience in ('platform','public','workspace')),
  org_id uuid references public.organizations(id) on delete cascade,
  event_type text not null check (event_type ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  entity_key text not null default '',
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists platform_change_events_created_idx
  on public.platform_change_events(audience,created_at desc);
create index if not exists platform_change_events_retention_idx
  on public.platform_change_events(created_at);

alter table public.platform_change_events enable row level security;
revoke all on public.platform_change_events from anon,authenticated;
grant select on public.platform_change_events to anon,authenticated;
drop policy if exists platform_change_events_public_read on public.platform_change_events;
create policy platform_change_events_public_read on public.platform_change_events
  for select to anon,authenticated using (audience='public');
drop policy if exists platform_change_events_platform_read on public.platform_change_events;
create policy platform_change_events_platform_read on public.platform_change_events
  for select to authenticated using (audience='platform' and public.is_platform_admin());
drop policy if exists platform_change_events_workspace_read on public.platform_change_events;
create policy platform_change_events_workspace_read on public.platform_change_events
  for select to authenticated using (audience='workspace' and org_id is not null and exists (
    select 1 from public.memberships m where m.org_id=platform_change_events.org_id and m.user_id=auth.uid()
  ));

create or replace function public.emit_platform_change_event(
  p_audience text,p_event_type text,p_entity_key text default '',p_org_id uuid default null
) returns void language plpgsql security definer set search_path=public as $$
begin
  if p_audience not in ('platform','public','workspace') then return; end if;
  if p_event_type !~ '^[a-z][a-z0-9_.-]{1,79}$' then return; end if;
  if p_audience='workspace' and p_org_id is null then return; end if;
  insert into public.platform_change_events(audience,org_id,event_type,entity_key)
  values(p_audience,p_org_id,p_event_type,left(coalesce(p_entity_key,''),160));
  delete from public.platform_change_events where created_at < now()-interval '7 days';
end $$;
revoke all on function public.emit_platform_change_event(text,text,text,uuid) from public,anon,authenticated;

-- Some operational queues are updated by customer-facing RPCs or service-role jobs
-- rather than an admin audit RPC. Emit a table-name-only signal for open admin consoles.
create or replace function public.notify_platform_table_change()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  perform public.emit_platform_change_event('platform','platform.changed',tg_table_name);
  if tg_table_name='manual_method_details' then
    perform public.emit_platform_change_event('public','payment.instructions_updated','');
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;

-- Workspace owners and teammates receive a scoped event when platform actions
-- change access, plan or trial state. RLS limits delivery to current workspace members.
create or replace function public.notify_workspace_access_change()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.status is distinct from new.status
     or old.plan_id is distinct from new.plan_id
     or old.plan_until is distinct from new.plan_until
     or old.trial_status is distinct from new.trial_status
     or old.trial_ends_at is distinct from new.trial_ends_at then
    perform public.emit_platform_change_event('workspace','workspace.access_changed','',new.id);
  end if;
  return new;
end $$;
drop trigger if exists organizations_realtime_access_notify on public.organizations;
create trigger organizations_realtime_access_notify
  after update of status,plan_id,plan_until,trial_status,trial_ends_at on public.organizations
  for each row execute function public.notify_workspace_access_change();

-- These tables contain private customer/payment/support data. Only a generic event
-- is emitted; no row values, IDs, comments, receipts or payment references are exposed.
do $$ begin
  if to_regclass('public.manual_payment_submissions') is not null then
    drop trigger if exists manual_payment_submissions_realtime_notify on public.manual_payment_submissions;
    create trigger manual_payment_submissions_realtime_notify after insert or update or delete on public.manual_payment_submissions
      for each row execute function public.notify_platform_table_change();
  end if;
  if to_regclass('public.manual_payment_notes') is not null then
    drop trigger if exists manual_payment_notes_realtime_notify on public.manual_payment_notes;
    create trigger manual_payment_notes_realtime_notify after insert or update or delete on public.manual_payment_notes
      for each row execute function public.notify_platform_table_change();
  end if;
  if to_regclass('public.manual_method_details') is not null then
    drop trigger if exists manual_method_details_realtime_notify on public.manual_method_details;
    create trigger manual_method_details_realtime_notify after insert or update or delete on public.manual_method_details
      for each row execute function public.notify_platform_table_change();
  end if;
  if to_regclass('public.platform_support_tickets') is not null then
    drop trigger if exists platform_support_tickets_realtime_notify on public.platform_support_tickets;
    create trigger platform_support_tickets_realtime_notify after insert or update or delete on public.platform_support_tickets
      for each row execute function public.notify_platform_table_change();
  end if;
  if to_regclass('public.platform_support_ticket_comments') is not null then
    drop trigger if exists platform_support_comments_realtime_notify on public.platform_support_ticket_comments;
    create trigger platform_support_comments_realtime_notify after insert or update or delete on public.platform_support_ticket_comments
      for each row execute function public.notify_platform_table_change();
  end if;
end $$;

-- Every audited admin operation emits a minimal platform event. Only explicitly
-- allowlisted public-facing operations also emit a public invalidation event.
create or replace function public.notify_platform_audit_change()
returns trigger language plpgsql security definer set search_path=public as $$
declare public_event text;
begin
  perform public.emit_platform_change_event('platform','platform.changed',coalesce(new.action,''));
  public_event := case
    when new.action='cms.published' then 'cms.published'
    when new.action='brand.config_updated' then 'brand.updated'
    when new.action='manual_payment.instructions_updated' then 'payment.instructions_updated'
    when new.action like 'plan.%' then 'plans.updated'
    when new.action like 'feature.%' then 'features.updated'
    else null end;
  if public_event is not null then
    perform public.emit_platform_change_event('public',public_event,
      case when public_event='cms.published' then '*' else '' end);
  end if;
  return new;
end $$;
drop trigger if exists platform_audit_realtime_notify on public.platform_audit;
create trigger platform_audit_realtime_notify after insert on public.platform_audit
  for each row execute function public.notify_platform_audit_change();

-- Supabase Realtime publication is additive and duplicate-safe.
do $$ begin
  begin alter publication supabase_realtime add table public.platform_change_events;
  exception when duplicate_object then null; when undefined_object then null; end;
end $$;

commit;
