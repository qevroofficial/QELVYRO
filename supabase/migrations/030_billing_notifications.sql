-- 030: payment result and plan expiry emails (sent by trial-notifications function).
begin;
create or replace function public.queue_payment_status_event() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status is distinct from old.status and new.status in('approved','rejected','more_info') then
  insert into public.platform_notification_events(event_key,recipient_user_id,event_type,payload)
  select 'payment:'||new.id||':'||new.status||':'||extract(epoch from clock_timestamp()),new.user_id,'payment_'||new.status,jsonb_build_object('email',p.email)
  from public.profiles p where p.id=new.user_id
  on conflict(event_key) do nothing;
 end if;
 return new;
end $$;
drop trigger if exists manual_payment_notify on public.manual_payment_submissions;
create trigger manual_payment_notify after update of status on public.manual_payment_submissions for each row execute function public.queue_payment_status_event();
create or replace function public.enqueue_plan_expiry_notifications() returns void language sql security definer set search_path=public as $$
 insert into public.platform_notification_events(event_key,recipient_user_id,event_type,payload)
 select 'plan.ending:'||o.id||':'||o.plan_until::date,m.user_id,'plan_ending',jsonb_build_object('email',p.email,'ends_at',o.plan_until)
 from public.organizations o join public.memberships m on m.org_id=o.id and m.role='owner' join public.profiles p on p.id=m.user_id
 where o.plan_id<>'free' and o.plan_until between now() and now()+interval '3 days'
  and not exists(select 1 from public.trial_claims t where t.org_id=o.id and t.ends_at>=o.plan_until)
 on conflict(event_key) do nothing;
$$;
revoke all on function public.enqueue_plan_expiry_notifications() from public,anon,authenticated;
grant execute on function public.enqueue_plan_expiry_notifications() to service_role;
commit;
