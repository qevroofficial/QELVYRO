-- 026: allow resubmission after rejection, case-insensitive duplicate references, owner can see status.
begin;
alter table public.manual_payment_submissions drop constraint if exists manual_payment_submissions_order_id_key;
alter table public.manual_payment_submissions drop constraint if exists manual_payment_submissions_method_transaction_ref_key;
create unique index if not exists manual_payment_one_live_order on public.manual_payment_submissions(order_id) where status<>'rejected';
create unique index if not exists manual_payment_live_ref on public.manual_payment_submissions(method,lower(btrim(transaction_ref))) where status<>'rejected';
create or replace function public.my_manual_payments(p_org uuid)
returns table(order_id uuid,method text,status text,review_note text,created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if auth.uid() is null or public.org_role(p_org) is distinct from 'owner' then raise exception 'owner access required' using errcode='42501'; end if;
 return query select s.order_id,s.method,s.status,s.review_note,s.created_at from public.manual_payment_submissions s where s.org_id=p_org order by s.created_at desc limit 20;
end $$;
revoke all on function public.my_manual_payments(uuid) from public,anon;
grant execute on function public.my_manual_payments(uuid) to authenticated;
commit;
