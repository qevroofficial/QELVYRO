-- Trial email event enqueueing. Delivery is handled by the separately deployed scheduled Edge Function.
begin;
create or replace function public.queue_trial_welcome_event()
returns trigger language plpgsql security definer set search_path=public as $$
declare em text;
begin
 select email into em from public.profiles where id=new.user_id;
 insert into public.platform_notification_events(event_key,recipient_user_id,event_type,payload)
 values('trial.started:'||new.user_id::text,new.user_id,'trial_started',jsonb_build_object('email',em,'ends_at',new.ends_at,'org_id',new.org_id))
 on conflict(event_key) do nothing;
 return new;
end $$;
drop trigger if exists trial_welcome_event_trg on public.trial_claims;
create trigger trial_welcome_event_trg after insert on public.trial_claims
for each row when (new.status='active') execute function public.queue_trial_welcome_event();

create or replace function public.enqueue_due_trial_notifications()
returns integer language plpgsql security definer set search_path=public as $$
declare n integer:=0; hrs integer[]; h integer; r integer;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 update public.platform_notification_events set status=case when attempts>=5 then 'failed' else 'queued' end,updated_at=now(),last_error='Recovered stale processing event' where status='processing' and updated_at<now()-interval '15 minutes';
 select array(select jsonb_array_elements_text(value)::integer from public.platform_settings where key='trial_reminder_hours') into hrs;
 hrs:=coalesce(hrs,array[48,24]);
 foreach h in array hrs loop
  insert into public.platform_notification_events(event_key,recipient_user_id,event_type,payload,available_at)
  select 'trial.reminder:'||t.user_id::text||':'||h::text,t.user_id,'trial_ending',
   jsonb_build_object('email',p.email,'ends_at',t.ends_at,'hours_before',h,'org_id',t.org_id),
   t.ends_at-make_interval(hours=>h)
  from public.trial_claims t join public.profiles p on p.id=t.user_id
  where t.status='active' and t.ends_at>now()
  on conflict(event_key) do nothing;
  get diagnostics r=row_count; n:=n+r;
 end loop;
 insert into public.platform_notification_events(event_key,recipient_user_id,event_type,payload,available_at)
 select 'trial.ended:'||t.user_id::text,t.user_id,'trial_ended',
  jsonb_build_object('email',p.email,'ends_at',t.ends_at,'org_id',t.org_id),t.ends_at
 from public.trial_claims t join public.profiles p on p.id=t.user_id
 where t.ends_at<=now() and t.status in('active','expired')
 on conflict(event_key) do nothing;
 get diagnostics r=row_count; n:=n+r;
 return n;
end $$;
revoke all on function public.enqueue_due_trial_notifications() from public,anon,authenticated;
grant execute on function public.enqueue_due_trial_notifications() to service_role;
commit;