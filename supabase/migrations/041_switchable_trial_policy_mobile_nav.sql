begin;
-- 041: switchable trial issuance and screen-edge mobile workspace navigation support.
-- Existing trial_claims and organizations expiry timestamps are intentionally preserved.
insert into public.platform_settings(key,value)
values('trial_enabled','false'::jsonb)
on conflict(key) do nothing;

create or replace function public.public_trial_enabled()
returns boolean
language sql stable security definer set search_path=public as $$
 select coalesce((select (value #>> '{}')::boolean from public.platform_settings where key='trial_enabled'),false)
$$;
revoke all on function public.public_trial_enabled() from public;
grant execute on function public.public_trial_enabled() to anon,authenticated;

create or replace function public.admin_get_trial_settings() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 return jsonb_build_object(
  'enabled',public.public_trial_enabled(),
  'duration_days',coalesce((select(value #>> '{}')::integer from public.platform_settings where key='trial_duration_days'),7),
  'reminder_hours',coalesce((select value from public.platform_settings where key='trial_reminder_hours'),'[48,24]'::jsonb)
 );
end $$;

create or replace function public.admin_save_trial_settings_v2(
 p_enabled boolean,p_duration_days integer,p_reminder_hours integer[]
) returns void
language plpgsql security definer set search_path=public as $$
declare hrs integer[];
begin
 if not public.is_platform_admin() then raise exception 'not allowed' using errcode='42501'; end if;
 if p_duration_days<1 or p_duration_days>14 then raise exception 'trial duration must be between 1 and 14 days' using errcode='22023'; end if;
 if coalesce(array_length(p_reminder_hours,1),0)>8 then raise exception 'use no more than 8 reminders' using errcode='22023'; end if;
 select array_agg(distinct h order by h) into hrs
 from unnest(coalesce(p_reminder_hours,array[48,24])) h where h between 1 and 168;
 if coalesce(array_length(hrs,1),0)=0 then raise exception 'add at least one reminder between 1 and 168 hours' using errcode='22023'; end if;
 insert into public.platform_settings(key,value) values('trial_enabled',to_jsonb(coalesce(p_enabled,false)))
 on conflict(key) do update set value=excluded.value;
 insert into public.platform_settings(key,value) values('trial_duration_days',to_jsonb(p_duration_days))
 on conflict(key) do update set value=excluded.value;
 insert into public.platform_settings(key,value) values('trial_reminder_hours',to_jsonb(hrs))
 on conflict(key) do update set value=excluded.value;
 insert into public.platform_audit(actor,action,target,detail)
 values(auth.uid(),'trial.settings','platform',jsonb_build_object('enabled',p_enabled,'duration_days',p_duration_days,'reminder_hours',hrs));
end $$;
revoke all on function public.admin_save_trial_settings_v2(boolean,integer,integer[]) from public;
grant execute on function public.admin_save_trial_settings_v2(boolean,integer,integer[]) to authenticated;

-- Trial issuance is account-scoped and one-time: the claim stores this account's own
-- server-generated started_at/ends_at. Turning trials off only affects future claims.
create or replace function public.create_organization(p_name text) returns uuid
language plpgsql security definer set search_path=public as $$
declare
 oid uuid; claimed_org uuid; n integer; days integer:=7;
 started timestamptz:=clock_timestamp(); ends_at timestamptz;
 trial_on boolean:=public.public_trial_enabled();
begin
 if auth.uid() is null then raise exception 'not signed in' using errcode='28000'; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'account suspended' using errcode='42501'; end if;
 p_name:=btrim(coalesce(p_name,''));
 if char_length(p_name)<2 or char_length(p_name)>120 then raise exception 'workspace name must be 2 to 120 characters' using errcode='22023'; end if;
 select count(*) into n from public.organizations where owner_id=auth.uid();
 if n>=5 then raise exception 'workspace limit reached (5 per account)' using errcode='53400'; end if;
 begin
  select(value #>> '{}')::integer into days from public.platform_settings where key='trial_duration_days';
 exception when others then days:=7;
 end;
 days:=least(greatest(coalesce(days,7),1),14);
 ends_at:=started+make_interval(days=>days);
 insert into public.organizations(name,owner_id,plan_id,trial_status)
 values(p_name,auth.uid(),'free','not_started') returning id into oid;
 insert into public.memberships(org_id,user_id,role) values(oid,auth.uid(),'owner');
 if trial_on then
  insert into public.trial_claims(user_id,org_id,started_at,ends_at,status)
  values(auth.uid(),oid,started,ends_at,'active')
  on conflict(user_id) do nothing returning org_id into claimed_org;
 end if;
 if claimed_org is not null then
  update public.organizations
  set plan_id='pro',plan_until=ends_at,trial_started_at=started,trial_ends_at=ends_at,trial_status='active'
  where id=oid;
  insert into public.audit_log(org_id,actor,action,detail)
  values(oid,auth.uid(),'trial.created',jsonb_build_object('starts_at',started,'ends_at',ends_at,'duration_days',days));
 else
  insert into public.audit_log(org_id,actor,action,detail)
  values(oid,auth.uid(),'workspace.created',jsonb_build_object('trial',case when trial_on then 'not_eligible' else 'disabled' end));
 end if;
 insert into public.audit_log(org_id,actor,action) values(oid,auth.uid(),'workspace.created');
 return oid;
end $$;
commit;
