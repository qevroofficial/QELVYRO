-- 027: private payment receipt upload.
begin;
alter table public.manual_payment_submissions add column if not exists receipt_path text;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('payment-receipts','payment-receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists receipts_insert on storage.objects;
create policy receipts_insert on storage.objects for insert to authenticated with check(
 bucket_id='payment-receipts' and exists(select 1 from public.organizations o where o.id::text=(storage.foldername(objects.name))[1] and public.org_role(o.id)='owner'));
drop policy if exists receipts_select on storage.objects;
create policy receipts_select on storage.objects for select to authenticated using(
 bucket_id='payment-receipts' and (public.is_platform_admin() or exists(select 1 from public.organizations o where o.id::text=(storage.foldername(objects.name))[1] and public.org_role(o.id)='owner')));
create or replace function public.attach_payment_receipt(p_submission uuid,p_path text) returns void
language plpgsql security definer set search_path=public as $$
begin
 update public.manual_payment_submissions s set receipt_path=p_path
  where s.id=p_submission and s.user_id=auth.uid() and s.status='pending' and s.receipt_path is null
  and public.org_role(s.org_id)='owner' and p_path like s.org_id::text||'/'||s.order_id::text||'/%';
 if not found then raise exception 'receipt cannot be attached' using errcode='42501'; end if;
end $$;
create or replace function public.platform_payment_receipts()
returns table(id uuid,receipt_path text) language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 return query select s.id,s.receipt_path from public.manual_payment_submissions s where s.receipt_path is not null order by s.created_at desc limit 500;
end $$;
revoke all on function public.attach_payment_receipt(uuid,text), public.platform_payment_receipts() from public,anon;
grant execute on function public.attach_payment_receipt(uuid,text), public.platform_payment_receipts() to authenticated;
commit;
