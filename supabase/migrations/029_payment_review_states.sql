-- 029: under review / more information states and customer reply.
begin;
alter table public.manual_payment_submissions drop constraint if exists manual_payment_submissions_status_check;
alter table public.manual_payment_submissions add constraint manual_payment_submissions_status_check check(status in('pending','under_review','more_info','approved','rejected'));
do $$ declare d text; begin
 select pg_get_functiondef('public.platform_review_manual_payment(uuid,boolean,text)'::regprocedure) into d;
 execute replace(d,'s.status<>''pending''','s.status not in (''pending'',''under_review'',''more_info'')');
end $$;
create or replace function public.platform_mark_manual_payment(p_id uuid,p_status text,p_note text default '') returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 if p_status not in('under_review','more_info') or (p_status='more_info' and btrim(coalesce(p_note,''))='') then raise exception 'invalid status or missing question' using errcode='22023'; end if;
 update public.manual_payment_submissions set status=p_status,review_note=left(coalesce(p_note,''),500),reviewed_by=auth.uid(),reviewed_at=now() where id=p_id and status in('pending','under_review','more_info');
 if not found then raise exception 'already reviewed or not found' using errcode='22023'; end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'manual_payment.'||p_status,p_id::text,'{}');
end $$;
create or replace function public.respond_manual_payment(p_order uuid,p_reply text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if char_length(btrim(coalesce(p_reply,''))) not between 2 and 500 then raise exception 'enter a reply (2-500 characters)' using errcode='22023'; end if;
 update public.manual_payment_submissions set status='pending',note=left('Reply: '||btrim(p_reply),500) where order_id=p_order and user_id=auth.uid() and status='more_info' and public.org_role(org_id)='owner';
 if not found then raise exception 'no question is waiting for a reply' using errcode='42501'; end if;
end $$;
revoke all on function public.platform_mark_manual_payment(uuid,text,text), public.respond_manual_payment(uuid,text) from public,anon;
grant execute on function public.platform_mark_manual_payment(uuid,text,text), public.respond_manual_payment(uuid,text) to authenticated;
commit;
