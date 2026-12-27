-- 024: internal support ticket workflow with audited status and assignment changes.
begin;
create table if not exists public.platform_support_tickets(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null check(char_length(subject) between 3 and 160),
 description text not null check(char_length(description) between 5 and 8000),
 status text not null default 'open' check(status in('open','waiting','resolved','closed')),
 priority text not null default 'normal' check(priority in('low','normal','high','urgent')),
 assigned_to uuid references auth.users(id),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 resolved_at timestamptz
);
create index if not exists platform_support_tickets_status_idx on public.platform_support_tickets(status,priority,updated_at desc);
create index if not exists platform_support_tickets_user_idx on public.platform_support_tickets(user_id,created_at desc);
create table if not exists public.platform_support_ticket_comments(
 id bigint generated always as identity primary key,
 ticket_id bigint not null references public.platform_support_tickets(id) on delete cascade,
 actor uuid not null references auth.users(id),
 internal_comment text not null check(char_length(internal_comment) between 1 and 5000),
 created_at timestamptz not null default now()
);
alter table public.platform_support_tickets enable row level security;
alter table public.platform_support_ticket_comments enable row level security;
revoke all on public.platform_support_tickets,public.platform_support_ticket_comments from anon,authenticated;

create or replace function public.platform_list_support_tickets(p_status text default null,p_limit integer default 100)
returns table(id bigint,user_id uuid,customer_email text,subject text,description text,status text,priority text,assigned_to uuid,created_at timestamptz,updated_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('support.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select t.id,t.user_id,p.email,t.subject,t.description,t.status,t.priority,t.assigned_to,t.created_at,t.updated_at
 from public.platform_support_tickets t join public.profiles p on p.id=t.user_id
 where p_status is null or t.status=p_status order by case t.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end,t.updated_at desc
 limit least(greatest(coalesce(p_limit,100),1),200);
end $$;

create or replace function public.platform_create_support_ticket(p_user_id uuid,p_subject text,p_description text,p_priority text)
returns bigint language plpgsql security definer set search_path=public as $$
declare tid bigint;
begin
 if not public.platform_has_permission('support.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles where id=p_user_id) then raise exception 'customer not found' using errcode='P0002'; end if;
 if char_length(btrim(coalesce(p_subject,''))) not between 3 and 160 or char_length(btrim(coalesce(p_description,''))) not between 5 and 8000 then raise exception 'invalid ticket details' using errcode='22023'; end if;
 if p_priority not in('low','normal','high','urgent') then raise exception 'invalid priority' using errcode='22023'; end if;
 insert into public.platform_support_tickets(user_id,subject,description,priority,created_by)
 values(p_user_id,btrim(p_subject),btrim(p_description),p_priority,auth.uid()) returning id into tid;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'support.ticket_created',tid::text,jsonb_build_object('customer_id',p_user_id,'priority',p_priority));
 return tid;
end $$;

create or replace function public.platform_update_support_ticket(p_ticket_id bigint,p_status text,p_priority text,p_assigned_to uuid,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare t public.platform_support_tickets;
begin
 if not public.platform_has_permission('support.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_status not in('open','waiting','resolved','closed') or p_priority not in('low','normal','high','urgent') then raise exception 'invalid ticket state' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_reason,'')))<5 then raise exception 'enter a reason of at least 5 characters' using errcode='22023'; end if;
 if p_assigned_to is not null and not(exists(select 1 from public.platform_admins where user_id=p_assigned_to) or exists(select 1 from public.platform_roles where user_id=p_assigned_to and role_key in('owner','admin','support_agent'))) then
  raise exception 'assignee must be an authorised platform support member' using errcode='22023';
 end if;
 update public.platform_support_tickets set status=p_status,priority=p_priority,assigned_to=p_assigned_to,updated_at=now(),
 resolved_at=case when p_status in('resolved','closed') then coalesce(resolved_at,now()) else null end
 where id=p_ticket_id returning * into t;
 if t.id is null then raise exception 'ticket not found' using errcode='P0002'; end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'support.ticket_updated',p_ticket_id::text,jsonb_build_object('status',p_status,'priority',p_priority,'assigned_to',p_assigned_to,'reason',left(p_reason,300)));
end $$;

create or replace function public.platform_add_ticket_comment(p_ticket_id bigint,p_comment text)
returns bigint language plpgsql security definer set search_path=public as $$
declare cid bigint;
begin
 if not public.platform_has_permission('support.write') then raise exception 'not allowed' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_comment,''))) not between 1 and 5000 then raise exception 'comment must be 1–5000 characters' using errcode='22023'; end if;
 if not exists(select 1 from public.platform_support_tickets where id=p_ticket_id) then raise exception 'ticket not found' using errcode='P0002'; end if;
 insert into public.platform_support_ticket_comments(ticket_id,actor,internal_comment) values(p_ticket_id,auth.uid(),btrim(p_comment)) returning id into cid;
 update public.platform_support_tickets set updated_at=now() where id=p_ticket_id;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'support.ticket_comment_added',p_ticket_id::text,jsonb_build_object('comment_id',cid));
 return cid;
end $$;

create or replace function public.platform_list_ticket_comments(p_ticket_id bigint)
returns table(id bigint,actor uuid,internal_comment text,created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.platform_has_permission('support.read') then raise exception 'not allowed' using errcode='42501'; end if;
 return query select c.id,c.actor,c.internal_comment,c.created_at from public.platform_support_ticket_comments c where c.ticket_id=p_ticket_id order by c.created_at;
end $$;
grant execute on function public.platform_list_support_tickets(text,integer) to authenticated;
grant execute on function public.platform_create_support_ticket(uuid,text,text,text) to authenticated;
grant execute on function public.platform_update_support_ticket(bigint,text,text,uuid,text) to authenticated;
grant execute on function public.platform_add_ticket_comment(bigint,text) to authenticated;
grant execute on function public.platform_list_ticket_comments(bigint) to authenticated;
commit;
