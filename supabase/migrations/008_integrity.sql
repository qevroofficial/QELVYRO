
-- 008: data integrity. Additive; safe to run again. No rows are changed or deleted.
create index if not exists records_live_idx on public.records(org_id) where not deleted;   -- plan record-limit count
create index if not exists invitations_email_idx on public.invitations(org_id, lower(email)) where status = 'pending';
do $$ begin
  -- NOT VALID: existing rows are not re-checked, new and updated rows are.
  if not exists (select 1 from pg_constraint where conname = 'plan_orders_amount_positive') then
    alter table public.plan_orders add constraint plan_orders_amount_positive check (amount_paisa > 0) not valid; end if;
  if not exists (select 1 from pg_constraint where conname = 'invitations_email_len') then
    alter table public.invitations add constraint invitations_email_len check (char_length(email) <= 254) not valid; end if;
end $$;

-- Lock the workspace row so simultaneous invitations or joins cannot pass the member limit.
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
  perform 1 from public.organizations where id = inv.org_id for update;   -- serialise joins
  select p.max_members into lim from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = inv.org_id;
  select count(*) into mem from public.memberships where org_id = inv.org_id;
  if lim is not null and mem >= lim then raise exception 'this workspace has reached its member limit' using errcode = '53400'; end if;
  insert into public.memberships(org_id, user_id, role) values (inv.org_id, auth.uid(), inv.role);
  update public.invitations set status = 'accepted' where id = inv.id;
  insert into public.audit_log(org_id, actor, action, detail) values (inv.org_id, auth.uid(), 'member.joined', jsonb_build_object('role', inv.role));
  return inv.org_id;
end $$;

create or replace function public.create_invitation(p_org uuid, p_email text, p_role text) returns text
language plpgsql security definer set search_path = public as $$
declare tok text; mem integer; lim integer;
begin
  if not public.is_org_admin(p_org) then raise exception 'only owners and admins can invite' using errcode = '42501'; end if;
  if p_role not in ('admin','manager','staff','accountant','viewer') then raise exception 'invalid role' using errcode = '22023'; end if;
  p_email := lower(btrim(coalesce(p_email,'')));
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  perform 1 from public.organizations where id = p_org for update;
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
