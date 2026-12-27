-- 025: manual wallet/bank-transfer payment review. Additive; never run setup_all.sql on an existing project.
begin;

create table if not exists public.manual_payment_submissions (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.plan_orders(id) on delete restrict,
 org_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id),
 method text not null check (method in ('easypaisa','jazzcash','sadapay','bank_transfer')),
 sender_name text not null check (char_length(btrim(sender_name)) between 2 and 120),
 transaction_ref text not null check (char_length(btrim(transaction_ref)) between 4 and 120),
 note text not null default '' check (char_length(note) <= 500),
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 reviewed_by uuid references auth.users(id), reviewed_at timestamptz, review_note text not null default '',
 created_at timestamptz not null default now(),
 unique(method, transaction_ref)
);
create index if not exists manual_payment_pending_idx on public.manual_payment_submissions(status,created_at desc);
alter table public.manual_payment_submissions enable row level security;
revoke all on public.manual_payment_submissions from anon, authenticated;

-- Receiver instructions are deliberately configured by the platform owner; no account details are hard-coded.
insert into public.platform_settings(key,value) values
 ('manual_payment_enabled', 'true'::jsonb),
 ('manual_payment_receiver_name', '""'::jsonb),
 ('manual_payment_receiver_sadapay', '""'::jsonb),
 ('manual_payment_receiver_jazzcash', '""'::jsonb),
 ('manual_payment_receiver_easypaisa', '""'::jsonb)
on conflict (key) do nothing;

create or replace function public.manual_payment_instructions() returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object(
  'enabled', coalesce((select (value #>> '{}')::boolean from public.platform_settings where key='manual_payment_enabled'),false),
  'receiver_name', coalesce((select value #>> '{}' from public.platform_settings where key='manual_payment_receiver_name'),''),
  'sadapay', coalesce((select value #>> '{}' from public.platform_settings where key='manual_payment_receiver_sadapay'),''),
  'jazzcash', coalesce((select value #>> '{}' from public.platform_settings where key='manual_payment_receiver_jazzcash'),''),
  'easypaisa', coalesce((select value #>> '{}' from public.platform_settings where key='manual_payment_receiver_easypaisa'),'')
 )
$$;

create or replace function public.admin_save_manual_payment_instructions(
 p_enabled boolean,p_receiver_name text,p_sadapay text,p_jazzcash text,p_easypaisa text
) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_receiver_name,'')))>120 or char_length(coalesce(p_sadapay,''))>80 or char_length(coalesce(p_jazzcash,''))>80 or char_length(coalesce(p_easypaisa,''))>80 then
  raise exception 'payment details are too long' using errcode='22023';
 end if;
 insert into public.platform_settings(key,value) values
 ('manual_payment_enabled',to_jsonb(coalesce(p_enabled,false))),
 ('manual_payment_receiver_name',to_jsonb(btrim(coalesce(p_receiver_name,'')))),
 ('manual_payment_receiver_sadapay',to_jsonb(btrim(coalesce(p_sadapay,'')))),
 ('manual_payment_receiver_jazzcash',to_jsonb(btrim(coalesce(p_jazzcash,'')))),
 ('manual_payment_receiver_easypaisa',to_jsonb(btrim(coalesce(p_easypaisa,''))))
 on conflict(key) do update set value=excluded.value;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),'manual_payment.instructions_updated','platform',jsonb_build_object('enabled',p_enabled));
end $$;

create or replace function public.submit_manual_payment(
 p_order_id uuid,p_method text,p_sender_name text,p_transaction_ref text,p_note text default ''
) returns uuid language plpgsql security definer set search_path=public as $$
declare o public.plan_orders; sid uuid; cfg jsonb;
begin
 if auth.uid() is null then raise exception 'sign in required' using errcode='28000'; end if;
 cfg:=public.manual_payment_instructions();
 if coalesce((cfg->>'enabled')::boolean,false) is not true then raise exception 'manual payments are temporarily unavailable' using errcode='55000'; end if;
 if p_method not in ('easypaisa','jazzcash','sadapay') then raise exception 'unsupported payment method' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_sender_name,''))) not between 2 and 120 then raise exception 'enter the sender account name' using errcode='22023'; end if;
 if char_length(btrim(coalesce(p_transaction_ref,''))) not between 4 and 120 then raise exception 'enter a valid transaction reference' using errcode='22023'; end if;
 if char_length(coalesce(p_note,''))>500 then raise exception 'note is too long' using errcode='22023'; end if;
 select * into o from public.plan_orders where id=p_order_id for update;
 if o.id is null or o.created_by<>auth.uid() or public.org_role(o.org_id)<>'owner' then raise exception 'order not found or not permitted' using errcode='42501'; end if;
 if o.status<>'pending' then raise exception 'order is not pending' using errcode='22023'; end if;
 insert into public.manual_payment_submissions(order_id,org_id,user_id,method,sender_name,transaction_ref,note)
 values(o.id,o.org_id,auth.uid(),p_method,btrim(p_sender_name),btrim(p_transaction_ref),coalesce(p_note,'')) returning id into sid;
 insert into public.audit_log(org_id,actor,action,detail) values(o.org_id,auth.uid(),'billing.manual_payment_submitted',jsonb_build_object('order_id',o.id,'method',p_method));
 return sid;
exception when unique_violation then raise exception 'this order or transaction reference has already been submitted' using errcode='23505';
end $$;

create or replace function public.platform_list_manual_payments(p_limit integer default 100)
returns table(id uuid,created_at timestamptz,org_name text,org_id uuid,plan_id text,amount_paisa integer,txn_ref text,method text,sender_name text,transaction_ref text,note text,status text)
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 return query select s.id,s.created_at,o.name,s.org_id,po.plan_id,po.amount_paisa,po.txn_ref,s.method,s.sender_name,s.transaction_ref,s.note,s.status
 from public.manual_payment_submissions s join public.organizations o on o.id=s.org_id join public.plan_orders po on po.id=s.order_id
 order by case when s.status='pending' then 0 else 1 end,s.created_at desc limit least(greatest(coalesce(p_limit,100),1),500);
end $$;

create or replace function public.platform_review_manual_payment(p_submission_id uuid,p_approve boolean,p_review_note text default '')
returns jsonb language plpgsql security definer set search_path=public as $$
declare s public.manual_payment_submissions; o public.plan_orders; result jsonb;
begin
 if not public.is_platform_admin() then raise exception 'owner access required' using errcode='42501'; end if;
 if char_length(coalesce(p_review_note,''))>500 then raise exception 'review note is too long' using errcode='22023'; end if;
 select * into s from public.manual_payment_submissions where id=p_submission_id for update;
 if s.id is null then raise exception 'payment submission not found' using errcode='P0002'; end if;
 if s.status<>'pending' then raise exception 'this submission has already been reviewed' using errcode='22023'; end if;
 select * into o from public.plan_orders where id=s.order_id for update;
 if o.status<>'pending' then raise exception 'the associated order is no longer pending' using errcode='22023'; end if;
 if p_approve then
  result:=public.complete_plan_order(o.txn_ref,true,'MANUAL_VERIFIED','Owner verified funds received',o.amount_paisa::bigint);
  if result->>'status'<>'paid' then raise exception 'order activation failed; submission was not approved' using errcode='55000'; end if;
  update public.manual_payment_submissions set status='approved',reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_review_note,''),500) where id=s.id;
 else
  update public.manual_payment_submissions set status='rejected',reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_review_note,''),500) where id=s.id;
 end if;
 insert into public.platform_audit(actor,action,target,detail) values(auth.uid(),case when p_approve then 'manual_payment.approved' else 'manual_payment.rejected' end,s.id::text,jsonb_build_object('order_id',s.order_id,'org_id',s.org_id,'method',s.method,'transaction_ref',s.transaction_ref));
 return jsonb_build_object('status',case when p_approve then 'approved' else 'rejected' end);
end $$;

revoke all on function public.manual_payment_instructions() from public;
revoke all on function public.admin_save_manual_payment_instructions(boolean,text,text,text,text) from public,anon;
revoke all on function public.submit_manual_payment(uuid,text,text,text,text) from public,anon;
revoke all on function public.platform_list_manual_payments(integer) from public,anon;
revoke all on function public.platform_review_manual_payment(uuid,boolean,text) from public,anon;
grant execute on function public.manual_payment_instructions() to authenticated;
grant execute on function public.admin_save_manual_payment_instructions(boolean,text,text,text,text) to authenticated;
grant execute on function public.submit_manual_payment(uuid,text,text,text,text) to authenticated;
grant execute on function public.platform_list_manual_payments(integer) to authenticated;
grant execute on function public.platform_review_manual_payment(uuid,boolean,text) to authenticated;
commit;
