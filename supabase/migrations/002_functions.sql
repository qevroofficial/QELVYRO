-- Helper functions used by RLS and RPCs. All are SECURITY DEFINER with a fixed search_path.

create or replace function public.org_role(p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.role from public.memberships m
  join public.organizations o on o.id = m.org_id
  join public.profiles p on p.id = m.user_id
  where m.org_id = p_org and m.user_id = auth.uid()
    and o.status = 'active' and p.status = 'active'
$$;

create or replace function public.is_active_member(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$ select public.org_role(p_org) is not null $$;

create or replace function public.is_org_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.org_role(p_org) in ('owner','admin'), false) $$;

-- Which collections each role may write / read. Mirrors assets/js/qv-core.js.
create or replace function public.can_write(p_org uuid, p_collection text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare r text := public.org_role(p_org);
begin
  if r is null or r = 'viewer' then return false; end if;
  if r in ('owner','admin','manager') then return true; end if;
  if r = 'staff' then
    return p_collection in ('customers','items','invoices','quotations','payments','stockMoves','appointments','projects','cases','meta');
  end if;
  if r = 'accountant' then
    return p_collection in ('customers','invoices','quotations','payments','expenses','stockMoves','meta');
  end if;
  return false;
end $$;

create or replace function public.can_read(p_org uuid, p_collection text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare r text := public.org_role(p_org);
begin
  if r is null then return false; end if;
  if r = 'staff' and p_collection = 'expenses' then return false; end if;
  return true;
end $$;

-- Effective plan: a paid plan that has expired behaves like Free (data is never deleted; new records/members are limited).
create or replace function public.org_plan_id(p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when o.plan_id <> 'free' and o.plan_until is not null and o.plan_until < now() then 'free' else o.plan_id end
  from public.organizations o where o.id = p_org
$$;

create or replace function public.is_platform_admin() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare need_mfa boolean;
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.platform_admins where user_id = auth.uid()) then return false; end if;
  select coalesce((value)::text::boolean, false) into need_mfa from public.platform_settings where key = 'require_admin_mfa';
  if coalesce(need_mfa,false) and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then return false; end if;
  return true;
end $$;

-- ---------- record guard: validation, immutability of keys, plan limits ----------
create or replace function public.records_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim integer; n integer; k text; ex_found boolean := false; ex_deleted boolean := false;
begin
  if new.collection not in ('customers','items','invoices','quotations','payments','expenses','stockMoves','appointments','projects','cases','meta') then
    raise exception 'unknown collection %', new.collection using errcode = '22023';
  end if;
  if char_length(new.id) < 1 or char_length(new.id) > 64 then raise exception 'bad record id' using errcode = '22023'; end if;
  if new.data is not null and octet_length(new.data::text) > 2500000 then raise exception 'record too large' using errcode = '54000'; end if;
  if tg_op = 'UPDATE' and (new.org_id <> old.org_id or new.collection <> old.collection or new.id <> old.id) then
    raise exception 'record key cannot change' using errcode = '42501';
  end if;
  -- an upsert of an existing row arrives here as an INSERT first; detect it so edits are not treated as new records
  if tg_op = 'INSERT' then
    select true, r.deleted into ex_found, ex_deleted from public.records r where r.org_id = new.org_id and r.collection = new.collection and r.id = new.id;
    ex_found := coalesce(ex_found, false);
  end if;
  -- a device with a wrong clock must not be able to win every conflict forever
  if new.client_ts > (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000 then
    new.client_ts := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  end if;
  -- business settings can only be changed by the owner or an admin (bill counters, theme etc. stay open to writers)
  if new.collection = 'meta' and coalesce(public.org_role(new.org_id),'') not in ('owner','admin') then
    if tg_op = 'INSERT' and not ex_found then raise exception 'only the owner or an admin can create business settings' using errcode = '42501'; end if;
    if tg_op = 'UPDATE' then foreach k in array array['bizName','bizType','owner','phone','email','address','cc','currency','numFmt','taxPct','invPrefix','quoPrefix','casePrefix','logo','brand','footer','custom','setupDone'] loop
      if (old.data->k) is distinct from (new.data->k) then raise exception 'only the owner or an admin can change business settings (%)', k using errcode = '42501'; end if;
    end loop; end if;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' and not (ex_found and not ex_deleted) then
    select p.max_records into lim from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = new.org_id;
    if lim is not null then
      select count(*) into n from public.records where org_id = new.org_id and not deleted;
      if n >= lim then raise exception 'plan record limit reached (%)', lim using errcode = '53400'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists records_guard_trg on public.records;
create trigger records_guard_trg before insert or update on public.records
  for each row execute function public.records_guard();

create or replace function public.records_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.deleted and not old.deleted then
    insert into public.audit_log(org_id, actor, action, detail)
    values (new.org_id, auth.uid(), 'record.deleted', jsonb_build_object('collection', new.collection, 'id', new.id));
  elsif tg_op = 'UPDATE' and new.collection = 'meta' and new.data is distinct from old.data then
    insert into public.audit_log(org_id, actor, action, detail)
    values (new.org_id, auth.uid(), 'settings.changed', '{}'::jsonb);
  end if;
  return null;
end $$;
drop trigger if exists records_audit_trg on public.records;
create trigger records_audit_trg after update on public.records
  for each row execute function public.records_audit();

-- ---------- sync RPC (runs with the caller's rights, so RLS applies) ----------
create or replace function public.push_records(p_org uuid, p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare r jsonb; ok integer := 0; rej jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad batch' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      insert into public.records(org_id, collection, id, data, deleted, client_ts)
      values (p_org, r->>'c', r->>'id', case when coalesce((r->>'deleted')::boolean,false) then null else r->'data' end,
              coalesce((r->>'deleted')::boolean,false), coalesce((r->>'ts')::bigint, 0))
      on conflict (org_id, collection, id) do update
        set data = excluded.data, deleted = excluded.deleted, client_ts = excluded.client_ts
        where public.records.client_ts <= excluded.client_ts;
      ok := ok + 1;
    exception when others then
      rej := rej || jsonb_build_array(jsonb_build_object('c', r->>'c', 'id', r->>'id', 'reason', sqlerrm, 'code', sqlstate));
    end;
  end loop;
  return jsonb_build_object('applied', ok, 'rejected', rej);
end $$;

-- ---------- workspace lifecycle ----------
create or replace function public.create_organization(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare oid uuid; n integer;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and status = 'active') then raise exception 'account suspended' using errcode = '42501'; end if;
  p_name := btrim(coalesce(p_name,''));
  if char_length(p_name) < 2 or char_length(p_name) > 120 then raise exception 'workspace name must be 2 to 120 characters' using errcode = '22023'; end if;
  select count(*) into n from public.organizations where owner_id = auth.uid();
  if n >= 5 then raise exception 'workspace limit reached (5 per account)' using errcode = '53400'; end if;
  insert into public.organizations(name, owner_id) values (p_name, auth.uid()) returning id into oid;
  insert into public.memberships(org_id, user_id, role) values (oid, auth.uid(), 'owner');
  insert into public.audit_log(org_id, actor, action) values (oid, auth.uid(), 'workspace.created');
  return oid;
end $$;

create or replace function public.rename_organization(p_org uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  p_name := btrim(coalesce(p_name,''));
  if char_length(p_name) < 2 or char_length(p_name) > 120 then raise exception 'bad name' using errcode = '22023'; end if;
  update public.organizations set name = p_name where id = p_org;
  insert into public.audit_log(org_id, actor, action) values (p_org, auth.uid(), 'workspace.renamed');
end $$;

create or replace function public.delete_organization(p_org uuid, p_confirm text) returns void
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if coalesce(public.org_role(p_org),'') <> 'owner' then raise exception 'only the owner can delete a workspace' using errcode = '42501'; end if;
  select name into nm from public.organizations where id = p_org;
  if btrim(coalesce(p_confirm,'')) <> nm then raise exception 'confirmation name does not match' using errcode = '22023'; end if;
  delete from public.organizations where id = p_org;
end $$;

create or replace function public.org_usage(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pl public.plans; mem integer; rec integer;
begin
  if not public.is_active_member(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  select p.* into pl from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = p_org;
  select count(*) into mem from public.memberships where org_id = p_org;
  select count(*) into rec from public.records where org_id = p_org and not deleted;
  return jsonb_build_object('plan', pl.name, 'plan_id', pl.id, 'plan_until', (select plan_until from public.organizations where id = p_org), 'members', mem, 'max_members', pl.max_members, 'records', rec, 'max_records', pl.max_records);
end $$;

-- ---------- members and invitations ----------
create or replace function public.list_members(p_org uuid) returns table (user_id uuid, email text, full_name text, role text, joined timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.org_role(p_org),'') not in ('owner','admin','manager') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select m.user_id, p.email, p.full_name, m.role, m.created_at
    from public.memberships m join public.profiles p on p.id = m.user_id
    where m.org_id = p_org order by m.created_at;
end $$;

create or replace function public.create_invitation(p_org uuid, p_email text, p_role text) returns text
language plpgsql security definer set search_path = public as $$
declare tok text; mem integer; lim integer;
begin
  if not public.is_org_admin(p_org) then raise exception 'only owners and admins can invite' using errcode = '42501'; end if;
  if p_role not in ('admin','manager','staff','accountant','viewer') then raise exception 'invalid role' using errcode = '22023'; end if;
  p_email := lower(btrim(coalesce(p_email,'')));
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  select p.max_members into lim from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = p_org;
  select (select count(*) from public.memberships where org_id = p_org) + (select count(*) from public.invitations where org_id = p_org and status = 'pending' and expires_at > now()) into mem;
  if lim is not null and mem >= lim then raise exception 'plan member limit reached (%)', lim using errcode = '53400'; end if;
  update public.invitations set status = 'revoked' where org_id = p_org and lower(email) = p_email and status = 'pending';
  tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.invitations(org_id, email, role, token_hash, invited_by)
  values (p_org, p_email, p_role, encode(sha256(convert_to(tok, 'utf8')), 'hex'), auth.uid());
  insert into public.audit_log(org_id, actor, action, detail) values (p_org, auth.uid(), 'member.invited', jsonb_build_object('role', p_role));
  return tok;   -- shown once; only its hash is stored
end $$;

create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv public.invitations; me text; mem integer; lim integer;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select email into me from public.profiles where id = auth.uid() and status = 'active';
  if me is null then raise exception 'account not active' using errcode = '42501'; end if;
  select * into inv from public.invitations
   where token_hash = encode(sha256(convert_to(coalesce(p_token,''), 'utf8')), 'hex') and status = 'pending' and expires_at > now();
  if inv.id is null then raise exception 'invitation is invalid or expired' using errcode = '22023'; end if;
  if lower(inv.email) <> lower(me) then raise exception 'this invitation was sent to a different email address' using errcode = '42501'; end if;
  if exists (select 1 from public.memberships where org_id = inv.org_id and user_id = auth.uid()) then
    update public.invitations set status = 'accepted' where id = inv.id; return inv.org_id;
  end if;
  if not exists (select 1 from public.organizations where id = inv.org_id and status = 'active') then raise exception 'this workspace is not active' using errcode = '42501'; end if;
  select p.max_members into lim from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = inv.org_id;
  select count(*) into mem from public.memberships where org_id = inv.org_id;
  if lim is not null and mem >= lim then raise exception 'this workspace has reached its member limit' using errcode = '53400'; end if;
  insert into public.memberships(org_id, user_id, role) values (inv.org_id, auth.uid(), inv.role);
  update public.invitations set status = 'accepted' where id = inv.id;
  insert into public.audit_log(org_id, actor, action, detail) values (inv.org_id, auth.uid(), 'member.joined', jsonb_build_object('role', inv.role));
  return inv.org_id;
end $$;

create or replace function public.revoke_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select org_id into o from public.invitations where id = p_invitation;
  if o is null or not public.is_org_admin(o) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.invitations set status = 'revoked' where id = p_invitation and status = 'pending';
end $$;

create or replace function public.set_member_role(p_org uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare cur text; me text := coalesce(public.org_role(p_org),'');
begin
  if me not in ('owner','admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_role not in ('admin','manager','staff','accountant','viewer') then raise exception 'invalid role' using errcode = '22023'; end if;
  select role into cur from public.memberships where org_id = p_org and user_id = p_user;
  if cur is null then raise exception 'member not found' using errcode = '22023'; end if;
  if cur = 'owner' then raise exception 'the owner role cannot be changed; transfer ownership instead' using errcode = '42501'; end if;
  if cur = 'admin' and me <> 'owner' then raise exception 'only the owner can change an admin' using errcode = '42501'; end if;
  if p_role = 'admin' and me <> 'owner' then raise exception 'only the owner can make an admin' using errcode = '42501'; end if;
  update public.memberships set role = p_role where org_id = p_org and user_id = p_user;
  insert into public.audit_log(org_id, actor, action, detail) values (p_org, auth.uid(), 'member.role_changed', jsonb_build_object('user', p_user, 'role', p_role));
end $$;

create or replace function public.remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur text; me text := coalesce(public.org_role(p_org),'');
begin
  if p_user <> auth.uid() and me not in ('owner','admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  select role into cur from public.memberships where org_id = p_org and user_id = p_user;
  if cur is null then return; end if;
  if cur = 'owner' then raise exception 'the owner cannot be removed; transfer ownership or delete the workspace' using errcode = '42501'; end if;
  if cur = 'admin' and me <> 'owner' and p_user <> auth.uid() then raise exception 'only the owner can remove an admin' using errcode = '42501'; end if;
  delete from public.memberships where org_id = p_org and user_id = p_user;
  insert into public.audit_log(org_id, actor, action, detail) values (p_org, auth.uid(), 'member.removed', jsonb_build_object('user', p_user));
end $$;

create or replace function public.transfer_ownership(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.org_role(p_org),'') <> 'owner' then raise exception 'only the owner can transfer ownership' using errcode = '42501'; end if;
  if p_user = auth.uid() or not exists (select 1 from public.memberships where org_id = p_org and user_id = p_user) then raise exception 'choose another member' using errcode = '22023'; end if;
  update public.memberships set role = 'admin' where org_id = p_org and user_id = auth.uid();
  update public.memberships set role = 'owner' where org_id = p_org and user_id = p_user;
  update public.organizations set owner_id = p_user where id = p_org;
  insert into public.audit_log(org_id, actor, action, detail) values (p_org, auth.uid(), 'workspace.ownership_transferred', jsonb_build_object('to', p_user));
end $$;

create or replace function public.org_audit(p_org uuid, p_limit integer default 100) returns table (created_at timestamptz, actor_email text, action text, detail jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select a.created_at, p.email, a.action, a.detail from public.audit_log a left join public.profiles p on p.id = a.actor
    where a.org_id = p_org order by a.created_at desc limit least(coalesce(p_limit,100), 500);
end $$;

-- ---------- Super Admin RPCs (metadata only; tenant records are never exposed) ----------
create or replace function public.admin_log(p_action text, p_target text, p_detail jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.platform_audit(actor, action, target, detail) values (auth.uid(), p_action, p_target, coalesce(p_detail,'{}'::jsonb));
$$;
revoke all on function public.admin_log(text,text,jsonb) from public, anon, authenticated;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'suspended_users', (select count(*) from public.profiles where status = 'suspended'),
    'organizations', (select count(*) from public.organizations),
    'suspended_orgs', (select count(*) from public.organizations where status = 'suspended'),
    'records', (select count(*) from public.records where not deleted),
    'by_plan', coalesce((select jsonb_object_agg(plan_id, c) from (select plan_id, count(*) c from public.organizations group by plan_id) s), '{}'::jsonb),
    'signups_30d', (select count(*) from public.profiles where created_at > now() - interval '30 days'));
end $$;

create or replace function public.admin_list_orgs(p_search text default '', p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, name text, plan_id text, status text, owner_email text, members bigint, records bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select o.id, o.name, o.plan_id, o.status, p.email,
      (select count(*) from public.memberships m where m.org_id = o.id),
      (select count(*) from public.records r where r.org_id = o.id and not r.deleted), o.created_at
    from public.organizations o join public.profiles p on p.id = o.owner_id
    where coalesce(p_search,'') = '' or o.name ilike '%' || p_search || '%' or p.email ilike '%' || p_search || '%'
    order by o.created_at desc limit least(coalesce(p_limit,50),200) offset greatest(coalesce(p_offset,0),0);
end $$;

create or replace function public.admin_list_users(p_search text default '', p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, email text, full_name text, status text, orgs bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select p.id, p.email, p.full_name, p.status, (select count(*) from public.memberships m where m.user_id = p.id), p.created_at
    from public.profiles p where coalesce(p_search,'') = '' or p.email ilike '%' || p_search || '%' or p.full_name ilike '%' || p_search || '%'
    order by p.created_at desc limit least(coalesce(p_limit,50),200) offset greatest(coalesce(p_offset,0),0);
end $$;

create or replace function public.admin_set_org_status(p_org uuid, p_status text, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('active','suspended') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.organizations set status = p_status where id = p_org;
  perform public.admin_log('org.status', p_org::text, jsonb_build_object('status', p_status, 'reason', left(coalesce(p_reason,''), 300)));
end $$;

create or replace function public.admin_set_org_plan(p_org uuid, p_plan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.plans where id = p_plan) then raise exception 'unknown plan' using errcode = '22023'; end if;
  update public.organizations set plan_id = p_plan, plan_until = null where id = p_org;
  perform public.admin_log('org.plan', p_org::text, jsonb_build_object('plan', p_plan));
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_status text, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('active','suspended') then raise exception 'bad status' using errcode = '22023'; end if;
  if p_user = auth.uid() then raise exception 'you cannot suspend yourself' using errcode = '42501'; end if;
  update public.profiles set status = p_status where id = p_user;
  perform public.admin_log('user.status', p_user::text, jsonb_build_object('status', p_status, 'reason', left(coalesce(p_reason,''), 300)));
end $$;

create or replace function public.admin_audit(p_limit integer default 100) returns table (created_at timestamptz, actor_email text, action text, target text, detail jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select a.created_at, p.email, a.action, a.target, a.detail from public.platform_audit a left join public.profiles p on p.id = a.actor order by a.created_at desc limit least(coalesce(p_limit,100),500);
end $$;

create or replace function public.am_i_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$ select public.is_platform_admin() $$;
