\set ON_ERROR_STOP 0
update plans set price_paisa=100000 where id='pro';
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000001','o@t.pk'),('00000000-0000-0000-0000-000000000002','x@t.pk'),('00000000-0000-0000-0000-000000000003','a@t.pk');
insert into platform_admins(user_id) values ('00000000-0000-0000-0000-000000000003');
grant usage on schema public,auth to authenticated;
set t.uid='00000000-0000-0000-0000-000000000001';
select create_organization('Shop');
select id as org from organizations limit 1 \gset
\echo TRIAL
select org_trial_status(:'org');
select order_id as oid from create_plan_order(:'org','pro') \gset
\echo submit / reject / resubmit
select submit_manual_payment(:'oid','jazzcash','Ali','TX1234') as s1 \gset
set t.uid='00000000-0000-0000-0000-000000000002';
\echo stranger approve (must fail)
select platform_review_manual_payment(:'s1',true);
set t.uid='00000000-0000-0000-0000-000000000003';
select platform_review_manual_payment(:'s1',false,'wrong ref');
set t.uid='00000000-0000-0000-0000-000000000001';
select submit_manual_payment(:'oid','jazzcash','Ali','TX9999') as s2 \gset
\echo duplicate case variant on new order (must fail)
select order_id as o2 from create_plan_order(:'org','pro') \gset
select submit_manual_payment(:'o2','jazzcash','Ali','tx9999');
set t.uid='00000000-0000-0000-0000-000000000003';
select platform_mark_manual_payment(:'s2','more_info','which bank?');
set t.uid='00000000-0000-0000-0000-000000000001';
select respond_manual_payment(:'oid','JazzCash app');
set t.uid='00000000-0000-0000-0000-000000000003';
select platform_mark_manual_payment(:'s2','under_review');
select platform_review_manual_payment(:'s2',true);
\echo double approve (must fail)
select platform_mark_manual_payment(:'s2','more_info','which bank?');
set t.uid='00000000-0000-0000-0000-000000000001';
select respond_manual_payment(:'oid','JazzCash app');
set t.uid='00000000-0000-0000-0000-000000000003';
select platform_mark_manual_payment(:'s2','under_review');
select platform_review_manual_payment(:'s2',true);
set t.uid='00000000-0000-0000-0000-000000000001';
select plan_id from organizations; select status from my_manual_payments(:'org');
\echo expired trial
update organizations set plan_id='free';

