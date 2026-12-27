-- 031: internal admin notes and Expired payment state (docx sections 8-9).
begin;
alter table public.manual_payment_submissions drop constraint if exists manual_payment_submissions_status_check;
alter table public.manual_payment_submissions add constraint manual_payment_submissions_status_check check(status in('pending','under_review','more_info','approved','rejected','expired'));
drop index if exists public.manual_payment_one_live_order;
drop index if exists public.manual_payment_live_ref;
create unique index manual_payment_one_live_order on public.manual_payment_submissions(order_id) where status not in('rejected','expired');
create unique index manual_payment_live_ref on public.manual_payment_submissions(method,lower(btrim(transaction_ref))) where status not in('rejected','expired');
create table if not exists public.manual_payment_notes(id bigint generated always as identity primary key,submission_id uuid not null references public.manual_payment_submissions(id) on delete cascade,author uuid not null,note text not null check(char_length(note) between 1 and 1000),created_at timestamptz not null default now());
alter table public.manual_payment_notes enable row level security;
revoke all on public.manual_payment_notes from anon,authenticated;
create or replace function public.platform_payment_note(p_id uuid,p_note text default null) returns table(note text,created_at timestamptz)
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 if btrim(coalesce(p_note,''))<>'' then insert into public.manual_payment_notes(submission_id,author,note) values(p_id,auth.uid(),left(btrim(p_note),1000)); end if;
 return query select n.note,n.created_at from public.manual_payment_notes n where n.submission_id=p_id order by n.created_at;
end $$;
-- Requests left waiting for the customer for 14 days expire.
create or replace function public.platform_expire_manual_payments() returns integer language plpgsql security definer set search_path=public as $$
declare c integer; begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 update public.manual_payment_submissions set status='expired' where status='more_info' and reviewed_at<now()-interval '14 days';
 get diagnostics c=row_count; return c;
end $$;
revoke all on function public.platform_payment_note(uuid,text), public.platform_expire_manual_payments() from public,anon;
grant execute on function public.platform_payment_note(uuid,text), public.platform_expire_manual_payments() to authenticated;
commit;
