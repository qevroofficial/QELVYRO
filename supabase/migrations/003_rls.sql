-- Row Level Security. Every table is locked; clients only get the access below.

alter table public.plans              enable row level security;
alter table public.profiles           enable row level security;
alter table public.organizations      enable row level security;
alter table public.memberships        enable row level security;
alter table public.invitations        enable row level security;
alter table public.records            enable row level security;
alter table public.audit_log          enable row level security;
alter table public.platform_admins    enable row level security;
alter table public.platform_settings  enable row level security;
alter table public.platform_audit     enable row level security;

-- Start from nothing, then grant narrowly.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

grant select on public.plans to authenticated;
grant select on public.profiles, public.organizations, public.memberships, public.invitations, public.audit_log to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, update on public.records to authenticated;   -- no DELETE: deletes are tombstones

drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select to authenticated using (true);

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists org_member_read on public.organizations;
create policy org_member_read on public.organizations for select to authenticated using (public.is_active_member(id) or owner_id = auth.uid());

drop policy if exists memberships_own_read on public.memberships;
create policy memberships_own_read on public.memberships for select to authenticated using (user_id = auth.uid());

drop policy if exists invitations_admin_read on public.invitations;
create policy invitations_admin_read on public.invitations for select to authenticated using (public.is_org_admin(org_id));

drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log for select to authenticated using (public.is_org_admin(org_id));

drop policy if exists records_read on public.records;
create policy records_read on public.records for select to authenticated using (public.can_read(org_id, collection));
drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert to authenticated with check (public.can_write(org_id, collection));
drop policy if exists records_update on public.records;
create policy records_update on public.records for update to authenticated using (public.can_write(org_id, collection)) with check (public.can_write(org_id, collection));
-- platform_* tables: RLS on and no policies = unreachable except through SECURITY DEFINER functions.

-- RPCs callable by signed-in users only (anon gets nothing).
grant execute on function public.push_records(uuid, jsonb)            to authenticated;
grant execute on function public.create_organization(text)            to authenticated;
grant execute on function public.rename_organization(uuid, text)      to authenticated;
grant execute on function public.delete_organization(uuid, text)      to authenticated;
grant execute on function public.org_usage(uuid)                      to authenticated;
grant execute on function public.list_members(uuid)                   to authenticated;
grant execute on function public.create_invitation(uuid, text, text)  to authenticated;
grant execute on function public.accept_invitation(text)              to authenticated;
grant execute on function public.revoke_invitation(uuid)              to authenticated;
grant execute on function public.set_member_role(uuid, uuid, text)    to authenticated;
grant execute on function public.remove_member(uuid, uuid)            to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid)       to authenticated;
grant execute on function public.org_audit(uuid, integer)             to authenticated;
grant execute on function public.am_i_platform_admin()                to authenticated;
grant execute on function public.admin_overview()                     to authenticated;
grant execute on function public.admin_list_orgs(text, integer, integer)  to authenticated;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;
grant execute on function public.admin_set_org_status(uuid, text, text)   to authenticated;
grant execute on function public.admin_set_org_plan(uuid, text)           to authenticated;
grant execute on function public.admin_set_user_status(uuid, text, text)  to authenticated;
grant execute on function public.admin_audit(integer)                     to authenticated;
-- RLS helper functions are used inside policies, which run as the caller:
grant execute on function public.org_role(uuid), public.is_active_member(uuid), public.is_org_admin(uuid),
  public.can_write(uuid, text), public.can_read(uuid, text), public.is_platform_admin() to authenticated;
