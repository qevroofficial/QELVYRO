-- 032: history, cancellation and downgrade rule. Plans are prepaid and never auto-renew.
-- Upgrade: starts on approval (unused days of the old plan are not carried). Downgrade: only after the current plan ends.
begin;
alter table public.organizations add column if not exists cancel_requested_at timestamptz;
create table if not exists public.subscription_events(id bigint generated always as identity primary key,org_id uuid not null references public.organizations(id) on delete cascade,event text not null,plan_id text,plan_until timestamptz,created_at timestamptz not null default now());
alter table public.subscription_events enable row level security;
revoke all on public.subscription_events from anon,authenticated;
create or replace function public.log_subscription_change() returns trigger language plpgsql security definer set search_path=public as $$
declare e text;
begin
 if new.plan_id is distinct from old.plan_id or new.plan_until is distinct from old.plan_until then
  e:=case when new.plan_id='free' then 'ended' when new.plan_id=old.plan_id then 'renewed' else 'plan_changed' end;
  new.cancel_requested_at:=null;
 elsif new.cancel_requested_at is distinct from old.cancel_requested_at then
  e:=case when new.cancel_requested_at is null then 'resumed' else 'cancel_requested' end;
 else return new; end if;
 insert into public.subscription_events(org_id,event,plan_id,plan_until) values(new.id,e,new.plan_id,new.plan_until);
 return new;
end $$;
drop trigger if exists org_subscription_log on public.organizations;
create trigger org_subscription_log before update on public.organizations for each row execute function public.log_subscription_change();
create or replace function public.set_subscription_cancel(p_org uuid,p_cancel boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 if public.org_role(p_org) is distinct from 'owner' then raise exception 'owner access required' using errcode='42501'; end if;
 update public.organizations set cancel_requested_at=case when p_cancel then now() end where id=p_org and plan_id<>'free' and plan_until>now();
 if not found then raise exception 'no active plan' using errcode='22023'; end if;
end $$;
create or replace function public.my_subscription_history(p_org uuid) returns table(event text,plan_id text,plan_until timestamptz,created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if public.org_role(p_org) is distinct from 'owner' then raise exception 'owner access required' using errcode='42501'; end if;
 return query select s.event,s.plan_id,s.plan_until,s.created_at from public.subscription_events s where s.org_id=p_org order by s.id desc limit 30;
end $$;
create or replace function public.block_midterm_downgrade() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from public.organizations o join public.plans c on c.id=o.plan_id join public.plans n on n.id=new.plan_id
   where o.id=new.org_id and o.plan_until>now() and n.price_paisa<c.price_paisa
   and not exists(select 1 from public.trial_claims t where t.org_id=o.id and t.status='active')) then
  raise exception 'A cheaper plan can be bought after your current plan ends.' using errcode='22023';
 end if;
 return new;
end $$;
drop trigger if exists plan_order_downgrade on public.plan_orders;
create trigger plan_order_downgrade before insert on public.plan_orders for each row execute function public.block_midterm_downgrade();
-- no renewal reminders for cancelled plans
do $$ declare d text; begin
 select pg_get_functiondef('public.enqueue_plan_expiry_notifications()'::regprocedure) into d;
 execute replace(d,'where o.plan_id<>''free''','where o.cancel_requested_at is null and o.plan_id<>''free''');
end $$;
revoke all on function public.set_subscription_cancel(uuid,boolean),public.my_subscription_history(uuid) from public,anon;
grant execute on function public.set_subscription_cancel(uuid,boolean),public.my_subscription_history(uuid) to authenticated;
commit;
