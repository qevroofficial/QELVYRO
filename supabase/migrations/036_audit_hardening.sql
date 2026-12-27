-- 036: security, billing and data-integrity fixes from the December 2026 audit.
-- Additive: no table is dropped and no row is deleted. Safe to run twice.
-- Test on a disposable Supabase project and take a backup before applying to a live project.
begin;

-- 1. Suspended accounts lose platform access (015 had dropped the check added in 007).
create or replace function public.is_platform_admin() returns boolean
language plpgsql stable security definer set search_path=public as $$
declare need_mfa boolean;
begin
 if auth.uid() is null or not exists(select 1 from public.platform_admins where user_id=auth.uid()) then return false; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then return false; end if;
 select coalesce((value)::text::boolean,false) into need_mfa from public.platform_settings where key='require_admin_mfa';
 if coalesce(need_mfa,false) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then return false; end if;
 return true;
end $$;

create or replace function public.platform_has_permission(p_permission text) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare r text; p jsonb; need_mfa boolean;
begin
 if auth.uid() is null then return false; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then return false; end if;
 select coalesce((value)::text::boolean,false) into need_mfa from public.platform_settings where key='require_admin_mfa';
 if coalesce(need_mfa,false) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then return false; end if;
 if exists(select 1 from public.platform_admins where user_id=auth.uid()) then return true; end if;
 select role_key,permissions into r,p from public.platform_roles where user_id=auth.uid();
 if not found or r='owner' then return false; end if;
 return coalesce((p->>p_permission)::boolean,false);
end $$;

-- 2. A trial claim outlives its workspace, so deleting a workspace cannot earn a second trial.
alter table public.trial_claims alter column org_id drop not null;
alter table public.trial_claims drop constraint if exists trial_claims_org_id_fkey;
alter table public.trial_claims add constraint trial_claims_org_id_fkey
  foreign key (org_id) references public.organizations(id) on delete set null;

-- Workspaces with financial history cannot be deleted by their owner; say so plainly.
create or replace function public.delete_organization(p_org uuid, p_confirm text) returns void
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if coalesce(public.org_role(p_org),'') <> 'owner' then raise exception 'only the owner can delete a workspace' using errcode = '42501'; end if;
  select name into nm from public.organizations where id = p_org for update;
  if btrim(coalesce(p_confirm,'')) <> nm then raise exception 'confirmation name does not match' using errcode = '22023'; end if;
  if exists(select 1 from public.platform_invoices where org_id=p_org)
     or exists(select 1 from public.manual_payment_submissions where org_id=p_org)
     or exists(select 1 from public.plan_orders where org_id=p_org and status='paid') then
    raise exception 'this workspace has payment history that must be kept; contact support to close it' using errcode='55000';
  end if;
  delete from public.organizations where id = p_org;
end $$;

-- Two simultaneous requests must not pass the five-workspace limit.
do $$ declare d text; marker text := 'select count(*) into n from public.organizations where owner_id=auth.uid();'; begin
 select pg_get_functiondef('public.create_organization(text)'::regprocedure) into d;
 if position('pg_advisory_xact_lock' in d)=0 then
  if position(marker in d)=0 then raise exception 'create_organization has an unexpected body'; end if;
  execute replace(d, marker, 'perform pg_advisory_xact_lock(hashtext(auth.uid()::text)); '||marker);
 end if;
end $$;

-- 3. Only the owner can invite an admin; at most 20 invitations per workspace per hour.
create or replace function public.create_invitation(p_org uuid, p_email text, p_role text) returns text
language plpgsql security definer set search_path = public as $$
declare tok text; mem integer; lim integer;
begin
  if not public.is_org_admin(p_org) then raise exception 'only owners and admins can invite' using errcode = '42501'; end if;
  if p_role not in ('admin','manager','staff','accountant','viewer') then raise exception 'invalid role' using errcode = '22023'; end if;
  if p_role = 'admin' and public.org_role(p_org) <> 'owner' then raise exception 'only the owner can invite an admin' using errcode = '42501'; end if;
  p_email := lower(btrim(coalesce(p_email,'')));
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 254 then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  perform 1 from public.organizations where id = p_org for update;
  if (select count(*) from public.invitations where org_id = p_org and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too many invitations in the last hour; try again later' using errcode = '53400'; end if;
  select p.max_members into lim from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = p_org;
  update public.invitations set status = 'revoked' where org_id = p_org and lower(email) = p_email and status = 'pending';
  select (select count(*) from public.memberships where org_id = p_org) + (select count(*) from public.invitations where org_id = p_org and status = 'pending' and expires_at > now()) into mem;
  if lim is not null and mem >= lim then raise exception 'plan member limit reached (%)', lim using errcode = '53400'; end if;
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.invitations(org_id, email, role, token_hash, invited_by)
  values (p_org, p_email, p_role, encode(sha256(convert_to(tok, 'utf8')), 'hex'), auth.uid());
  insert into public.audit_log(org_id, actor, action, detail) values (p_org, auth.uid(), 'member.invited', jsonb_build_object('role', p_role));
  return tok;
end $$;

-- 4. Archived or non-PKR plans cannot be ordered.
create or replace function public.create_plan_order(p_org uuid, p_plan text) returns table (order_id uuid, txn_ref text, amount_paisa integer, plan_name text)
language plpgsql security definer set search_path = public as $$
declare pl public.plans; oid uuid; ref text; n integer;
begin
  if coalesce(public.org_role(p_org),'') <> 'owner' then raise exception 'only the workspace owner can buy a plan' using errcode = '42501'; end if;
  select * into pl from public.plans where id = p_plan;
  if pl.id is null or pl.id = 'free' or pl.price_paisa is null or pl.is_archived or pl.currency_code <> 'PKR' then
    raise exception 'this plan cannot be bought online' using errcode = '22023'; end if;
  select count(*) into n from public.plan_orders o where o.org_id = p_org and o.status = 'pending' and o.created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'too many unfinished payments today; try again tomorrow' using errcode = '53400'; end if;
  ref := 'T' || to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS') || substr(replace(gen_random_uuid()::text,'-',''), 1, 5);
  insert into public.plan_orders(org_id, plan_id, amount_paisa, txn_ref, created_by) values (p_org, p_plan, pl.price_paisa, ref, auth.uid()) returning id into oid;
  return query select oid, ref, pl.price_paisa, pl.name;
end $$;

-- 5. A trial override can never shorten or replace paid access.
create or replace function public.admin_set_trial_status(p_org uuid,p_action text,p_days integer,p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare t public.trial_claims; o public.organizations; new_end timestamptz;
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'enter a reason of at least 8 characters' using errcode='22023'; end if;
 select * into o from public.organizations where id=p_org for update;
 select * into t from public.trial_claims where org_id=p_org for update;
 if t.org_id is null then raise exception 'no trial exists for this workspace' using errcode='P0002'; end if;
 if t.status='converted' then raise exception 'a converted trial cannot be changed' using errcode='22023'; end if;
 if o.plan_id<>'free' and (o.plan_until is null or o.plan_until>now()) and not (t.status='active' and t.ends_at>now()) then
  raise exception 'this workspace has a paid plan; its trial cannot be changed' using errcode='22023'; end if;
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

-- 6. Least privilege. Supabase grants new functions to anon by default, so revoke explicitly.
revoke all on function public.manual_payment_instructions() from public, anon;
grant execute on function public.manual_payment_instructions() to authenticated;
revoke all on function public.org_plan_id(uuid) from public, anon, authenticated;
revoke all on function public.org_has_product_access(uuid) from public, anon, authenticated;
revoke all on public.number_counters from anon, authenticated;

-- 7. CMS: restoring a revision edits the draft only; add an explicit unpublish.
create or replace function public.platform_restore_page(p_id uuid,p_revision integer,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare snap jsonb; rev integer;
begin
 if not public.platform_has_permission('cms.publish') then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'restore reason must be at least 8 characters' using errcode='22023'; end if;
 select snapshot into snap from public.public_site_revisions where page_id=p_id and revision_no=p_revision;
 if snap is null then raise exception 'revision not found' using errcode='P0002'; end if;
 -- a page published before 035 may have no published revision; keep its live copy first
 insert into public.public_site_revisions(page_id,revision_no,snapshot,action,actor,reason)
 select p.id,(select coalesce(max(revision_no),0)+1 from public.public_site_revisions where page_id=p.id),
   jsonb_build_object('slug',p.slug,'title',p.title,'seo_title',p.seo_title,'meta_description',p.meta_description,'robots',p.robots,'content',p.content),
   'published',auth.uid(),'live copy preserved before restore'
 from public.public_site_pages p where p.id=p_id and p.status='published'
   and not exists(select 1 from public.public_site_revisions r where r.page_id=p.id and r.action='published');
 update public.public_site_pages set slug=snap->>'slug',title=snap->>'title',seo_title=coalesce(snap->>'seo_title',''),
  meta_description=coalesce(snap->>'meta_description',''),robots=coalesce(snap->>'robots','index,follow'),
  content=snap->'content',updated_by=auth.uid(),updated_at=now() where id=p_id and status<>'archived';
 if not found then raise exception 'page not found or archived' using errcode='P0002'; end if;
 select coalesce(max(revision_no),0)+1 into rev from public.public_site_revisions where page_id=p_id;
 insert into public.public_site_revisions(page_id,revision_no,snapshot,action,actor,reason)
 values(p_id,rev,snap,'restored',auth.uid(),btrim(p_reason));
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'cms.restored',p_id::text,jsonb_build_object('revision',p_revision,'reason',p_reason));
end $$;

create or replace function public.platform_unpublish_page(p_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.platform_has_permission('cms.publish') then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<8 then raise exception 'reason must be at least 8 characters' using errcode='22023'; end if;
 update public.public_site_pages set status='draft',updated_by=auth.uid(),updated_at=now() where id=p_id and status='published';
 if not found then raise exception 'page is not published' using errcode='P0002'; end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'cms.unpublished',p_id::text,jsonb_build_object('reason',left(p_reason,300)));
end $$;
revoke all on function public.platform_unpublish_page(uuid,text) from public, anon;
grant execute on function public.platform_unpublish_page(uuid,text) to authenticated;

-- 8. A feature gate can be removed, not only created.
create or replace function public.platform_remove_collection_feature_rule(p_collection text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.platform_has_permission('features.write') then raise exception 'not allowed' using errcode='42501'; end if;
 delete from public.platform_collection_feature_rules where collection=p_collection;
 if not found then raise exception 'no gate exists for this collection' using errcode='P0002'; end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'feature.collection_rule_removed',p_collection,'{}');
end $$;
revoke all on function public.platform_remove_collection_feature_rule(text) from public, anon;
grant execute on function public.platform_remove_collection_feature_rule(text) to authenticated;

-- 9. The analyst and billing manager roles can actually read what their role promises.
do $$ declare f record; d text; marker text := 'if not public.is_platform_admin() then'; begin
 for f in select * from (values
   ('public.platform_analytics_summary(timestamptz,timestamptz)','analytics.read'),
   ('public.platform_billing_summary()','billing.read'),
   ('public.platform_list_invoices(integer,integer)','billing.read'),
   ('public.platform_admin_list_coupons()','billing.read')) v(sig,perm) loop
  select pg_get_functiondef(f.sig::regprocedure) into d;
  if position(marker in d)>0 then
   execute replace(d, marker, 'if not public.platform_has_permission('''||f.perm||''') then');
  elsif position(f.perm in d)=0 then raise exception 'unexpected body for %', f.sig;
  end if;
 end loop;
end $$;

-- 10. Admin actions on a missing target must fail instead of reporting success.
create or replace function public.admin_set_org_status(p_org uuid, p_status text, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('active','suspended') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.organizations set status = p_status where id = p_org;
  if not found then raise exception 'workspace not found' using errcode = 'P0002'; end if;
  perform public.admin_log('org.status', p_org::text, jsonb_build_object('status', p_status, 'reason', left(coalesce(p_reason,''), 300)));
end $$;
create or replace function public.admin_set_user_status(p_user uuid, p_status text, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('active','suspended') then raise exception 'bad status' using errcode = '22023'; end if;
  if p_user = auth.uid() then raise exception 'you cannot suspend yourself' using errcode = '42501'; end if;
  update public.profiles set status = p_status where id = p_user;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  perform public.admin_log('user.status', p_user::text, jsonb_build_object('status', p_status, 'reason', left(coalesce(p_reason,''), 300)));
end $$;

-- 11. Changes to payment receiving details are audited.
create or replace function public.platform_set_method_details(p_method text,p_title text,p_instructions text,p_qr text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 insert into public.manual_method_details values(p_method,coalesce(p_title,''),coalesce(p_instructions,''),coalesce(p_qr,''))
 on conflict(method) do update set account_title=excluded.account_title,instructions=excluded.instructions,
  qr_data=case when excluded.qr_data='' then manual_method_details.qr_data else excluded.qr_data end;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'manual_payment.method_updated',p_method,jsonb_build_object('qr_changed',coalesce(p_qr,'')<>''));
end $$;

-- 12. Live events: unpublish reaches visitors; role changes reach the workspace.
create or replace function public.notify_platform_audit_change()
returns trigger language plpgsql security definer set search_path=public as $$
declare public_event text;
begin
  perform public.emit_platform_change_event('platform','platform.changed',coalesce(new.action,''));
  public_event := case
    when new.action in ('cms.published','cms.unpublished') then 'cms.published'
    when new.action='brand.config_updated' then 'brand.updated'
    when new.action='manual_payment.instructions_updated' then 'payment.instructions_updated'
    when new.action like 'plan.%' then 'plans.updated'
    when new.action like 'feature.%' then 'features.updated'
    else null end;
  if public_event is not null then
    perform public.emit_platform_change_event('public',public_event, case when public_event='cms.published' then '*' else '' end);
  end if;
  return new;
end $$;

create or replace function public.notify_workspace_role_change()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.role is distinct from new.role then
    perform public.emit_platform_change_event('workspace','workspace.role_changed','',new.org_id);
  end if;
  return new;
end $$;
drop trigger if exists memberships_realtime_role_notify on public.memberships;
create trigger memberships_realtime_role_notify after update of role on public.memberships
  for each row execute function public.notify_workspace_role_change();

-- 13. Indexes for lookups and cascades.
create index if not exists manual_payment_org_idx on public.manual_payment_submissions(org_id, created_at desc);
create index if not exists manual_payment_notes_submission_idx on public.manual_payment_notes(submission_id);
create index if not exists subscription_events_org_idx on public.subscription_events(org_id, id desc);
create index if not exists platform_change_events_org_idx on public.platform_change_events(org_id);
create index if not exists ticket_comments_ticket_idx on public.platform_support_ticket_comments(ticket_id, created_at);

-- 14. Staff search on the Roles page failed for everyone: "user_id" clashed with the output column.
create or replace function public.platform_search_users(p_query text)
returns table(user_id uuid,email text,full_name text,has_platform_access boolean,role_key text)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() or exists(select 1 from public.platform_roles r where r.user_id=auth.uid() and r.role_key<>'owner') then
  raise exception 'only the platform owner can search staff accounts' using errcode='42501';
 end if;
 if char_length(btrim(coalesce(p_query,'')))<3 then raise exception 'enter at least 3 characters' using errcode='22023'; end if;
 return query select p.id,p.email,p.full_name,exists(select 1 from public.platform_admins a where a.user_id=p.id),r.role_key
 from public.profiles p left join public.platform_roles r on r.user_id=p.id
 where lower(p.email) like '%'||lower(btrim(p_query))||'%' or lower(p.full_name) like '%'||lower(btrim(p_query))||'%'
 order by p.email limit 25;
end $$;
revoke all on function public.platform_search_users(text) from public, anon;
grant execute on function public.platform_search_users(text) to authenticated;

commit;
