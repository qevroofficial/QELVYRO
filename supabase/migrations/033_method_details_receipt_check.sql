-- 033: per-method title, instructions, QR; receipt content check result.
begin;
create table if not exists public.manual_method_details(method text primary key check(method in('easypaisa','jazzcash','sadapay')),
 account_title text not null default '' check(char_length(account_title)<=100),instructions text not null default '' check(char_length(instructions)<=500),
 qr_data text not null default '' check(qr_data='' or (qr_data ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$' and char_length(qr_data)<=300000)));
alter table public.manual_method_details enable row level security;
revoke all on public.manual_method_details from anon,authenticated;
grant select on public.manual_method_details to authenticated;
drop policy if exists method_details_read on public.manual_method_details;
create policy method_details_read on public.manual_method_details for select to authenticated using(true);
create or replace function public.platform_set_method_details(p_method text,p_title text,p_instructions text,p_qr text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 insert into public.manual_method_details values(p_method,coalesce(p_title,''),coalesce(p_instructions,''),coalesce(p_qr,''))
 on conflict(method) do update set account_title=excluded.account_title,instructions=excluded.instructions,
  qr_data=case when excluded.qr_data='' then manual_method_details.qr_data else excluded.qr_data end;
end $$;
revoke all on function public.platform_set_method_details(text,text,text,text) from public,anon;
grant execute on function public.platform_set_method_details(text,text,text,text) to authenticated;
alter table public.manual_payment_submissions add column if not exists receipt_check text not null default 'not_run';
drop function if exists public.platform_payment_receipts();
create function public.platform_payment_receipts() returns table(id uuid,receipt_path text,receipt_check text) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 return query select s.id,s.receipt_path,s.receipt_check from public.manual_payment_submissions s where s.receipt_path is not null order by s.created_at desc limit 500;
end $$;
revoke all on function public.platform_payment_receipts() from public,anon;
grant execute on function public.platform_payment_receipts() to authenticated;
grant select,update on public.manual_payment_submissions to service_role;
commit;
