-- Behavioural tests for roles, isolation, limits and Super Admin. Raises on first failure.
\set ON_ERROR_STOP on
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u::text, false); perform set_config('request.jwt.claims', json_build_object('sub',u,'aal','aal1')::text, false); end $$;
create or replace function pg_temp.as_platform_owner(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u::text, false);
  perform set_config('request.jwt.claims', json_build_object(
    'sub',u,'aal','aal2',
    'amr',json_build_array(json_build_object('method','password','timestamp',extract(epoch from now())::bigint),json_build_object('method','totp','timestamp',extract(epoch from now())::bigint)),
    'auth_time',extract(epoch from now())::bigint
  )::text, false);
  perform public.platform_owner_start_session();
end $$;
create or replace function pg_temp.expect_fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; raise exception 'EXPECTED FAILURE BUT SUCCEEDED: %', label;
  exception when others then
    if sqlerrm like 'EXPECTED FAILURE%' then raise; end if;
    raise notice 'ok (blocked): % -> %', label, sqlerrm;
  end;
end $$;

insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','owner@a.test','{"full_name":"Olivia Owner"}'),
 ('00000000-0000-0000-0000-0000000000a2','staff@a.test','{}'),
 ('00000000-0000-0000-0000-0000000000a3','viewer@a.test','{}'),
 ('00000000-0000-0000-0000-0000000000a4','acct@a.test','{}'),
 ('00000000-0000-0000-0000-0000000000b1','owner@b.test','{}'),
 ('00000000-0000-0000-0000-0000000000c1','platform@q.test','{}');
insert into public.platform_admins(user_id) values ('00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect_fail($q$insert into public.platform_admins(user_id) values ('00000000-0000-0000-0000-0000000000a1')$q$, 'database enforces exactly one platform owner');

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table ids(k text, v uuid);
grant all on ids to public;
insert into ids select 'orgA', public.create_organization('Alpha Traders');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into ids select 'orgB', public.create_organization('Beta Shop');

-- the first workspace starts on a full-access trial (migration 010); end it to test the free-plan limits
reset role;
create temp table saved_orgs as select id, plan_id, plan_until, trial_status from public.organizations;
create temp table saved_claims as select ctid as row_id, * from public.trial_claims;
update public.trial_claims set status='expired', started_at=now()-interval '9 days', ends_at=now()-interval '2 days';
update public.organizations set plan_id='free', plan_until=null, trial_status='expired';
set role authenticated;

-- invitations: owner invites staff/viewer/accountant, tokens stored hashed
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table toks(k text, t text); grant all on toks to public;
insert into toks select 'staff',  public.create_invitation((select v from ids where k='orgA'),'Staff@A.test','staff');
insert into toks select 'viewer', public.create_invitation((select v from ids where k='orgA'),'viewer@a.test','viewer');
-- plan limit (free = 3 members): owner + staff + viewer pending = 3 -> a 4th must fail
select pg_temp.expect_fail($q$select public.create_invitation((select v from ids where k='orgA'),'acct@a.test','accountant')$q$, 'member limit on free plan');
do $$ begin
  if exists (select 1 from public.invitations where token_hash in (select t from toks)) then raise exception 'raw token stored!'; end if;
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select public.accept_invitation((select t from toks where k='staff'));
select pg_temp.expect_fail($q$select public.accept_invitation((select t from toks where k='staff'))$q$, 'reused invitation token');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect_fail($q$select public.accept_invitation((select t from toks where k='staff'))$q$, 'token used by wrong email');
select public.accept_invitation((select t from toks where k='viewer'));

-- restore the trial so the record tests below run with write access
reset role;
update public.organizations o set plan_id=s.plan_id, plan_until=s.plan_until, trial_status=s.trial_status from saved_orgs s where s.id=o.id;
update public.trial_claims c set status=s.status, started_at=s.started_at, ends_at=s.ends_at from saved_claims s where s.org_id=c.org_id;
set role authenticated;

-- records: owner writes everything, staff cannot write expenses, viewer cannot write
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.push_records((select v from ids where k='orgA'), '[
 {"c":"customers","id":"c1","data":{"id":"c1","name":"Ali"},"ts":100},
 {"c":"invoices","id":"i1","data":{"id":"i1","total":5000},"ts":100},
 {"c":"expenses","id":"e1","data":{"id":"e1","amt":10},"ts":100},
 {"c":"meta","id":"settings","data":{"id":"settings","bizName":"Alpha"},"ts":100}]');
do $$ declare n int; begin select count(*) into n from public.records; if n<>4 then raise exception 'owner should see 4 rows, saw %', n; end if; end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
do $$ declare r jsonb; n int; begin
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"c2","data":{"id":"c2"},"ts":200},{"c":"expenses","id":"e2","data":{"id":"e2"},"ts":200}]');
  if jsonb_array_length(r->'rejected') <> 1 or (r->'rejected'->0->>'c') <> 'expenses' then raise exception 'staff expense write should be rejected: %', r; end if;
  select count(*) into n from public.records where collection='expenses'; if n<>0 then raise exception 'staff must not read expenses'; end if;
  select count(*) into n from public.records where collection='customers'; if n<>2 then raise exception 'staff should read customers'; end if;
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3');
do $$ declare r jsonb; begin
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"c9","data":{"id":"c9"},"ts":300}]');
  if jsonb_array_length(r->'rejected') <> 1 then raise exception 'viewer write should be rejected: %', r; end if;
end $$;
select pg_temp.expect_fail($q$delete from public.records$q$, 'direct delete of records');
select pg_temp.expect_fail($q$update public.memberships set role='owner'$q$, 'direct membership update');
select pg_temp.expect_fail($q$insert into public.organizations(name,owner_id) values ('x','00000000-0000-0000-0000-0000000000a3')$q$, 'direct org insert');
select pg_temp.expect_fail($q$select * from public.platform_admins$q$, 'platform_admins table read');
select pg_temp.expect_fail($q$select public.admin_overview()$q$, 'admin RPC by normal user');

-- tenant isolation
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
do $$ declare n int; r jsonb; begin
  select count(*) into n from public.records; if n<>0 then raise exception 'org B sees org A rows: %', n; end if;
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"evil","data":{"id":"evil"},"ts":999}]');
  if jsonb_array_length(r->'rejected') <> 1 then raise exception 'cross-tenant write accepted'; end if;
end $$;
select pg_temp.expect_fail($q$select * from public.list_members((select v from ids where k='orgA'))$q$, 'cross-tenant member list');

-- last-write-wins + tombstones + key immutability
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"c1","data":{"id":"c1","name":"STALE"},"ts":50}]');
do $$ begin if (select data->>'name' from public.records where collection='customers' and id='c1') <> 'Ali' then raise exception 'stale write overwrote newer data'; end if; end $$;
select public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"c1","deleted":true,"ts":400}]');
do $$ begin if not (select deleted from public.records where collection='customers' and id='c1') then raise exception 'tombstone not applied'; end if;
  if not exists (select 1 from public.audit_log where action='record.deleted') then raise exception 'delete not audited'; end if; end $$;
select pg_temp.expect_fail($q$update public.records set id='zzz' where id='i1'$q$, 'changing record key');
select pg_temp.expect_fail($q$select public.push_records((select v from ids where k='orgA'), '[{"c":"hackme","id":"1","data":{},"ts":1}]')::text || (select 1/0)::text$q$, 'unknown collection (rejected row then forced error)');
do $$ declare r jsonb; begin r := public.push_records((select v from ids where k='orgA'), '[{"c":"hackme","id":"1","data":{},"ts":1}]'); if jsonb_array_length(r->'rejected')<>1 then raise exception 'unknown collection accepted'; end if; end $$;

-- roles management guards
select public.set_member_role((select v from ids where k='orgA'),'00000000-0000-0000-0000-0000000000a2','manager');
select pg_temp.expect_fail($q$select public.set_member_role((select v from ids where k='orgA'),'00000000-0000-0000-0000-0000000000a1','viewer')$q$, 'demoting the owner');
select pg_temp.expect_fail($q$select public.remove_member((select v from ids where k='orgA'),'00000000-0000-0000-0000-0000000000a1')$q$, 'removing the owner');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2'); -- now a manager
select pg_temp.expect_fail($q$select public.create_invitation((select v from ids where k='orgA'),'new@a.test','staff')$q$, 'manager inviting');
select pg_temp.expect_fail($q$select public.delete_organization((select v from ids where k='orgA'),'Alpha Traders')$q$, 'non-owner deleting workspace');

-- Super Admin: sees metadata only, can suspend; suspended org loses access
select pg_temp.as_platform_owner('00000000-0000-0000-0000-0000000000c1');
do $$ declare o jsonb; n int; begin
  o := public.admin_overview(); if (o->>'organizations')::int <> 2 then raise exception 'overview wrong: %', o; end if;
  select count(*) into n from public.records; if n<>0 then raise exception 'platform admin can read tenant records!'; end if;
  -- migration 010 disables manual plan assignment on purpose
  begin
    perform public.admin_set_org_plan((select v from ids where k='orgA'), 'growth-v2');
    raise exception 'manual plan assignment must stay disabled';
  exception when others then
    if sqlerrm not like '%Manual plan assignment is disabled%' then raise; end if;
  end;
  perform public.admin_set_org_status((select v from ids where k='orgA'), 'suspended', 'test');
  if (select count(*) from public.admin_audit()) <> 1 then raise exception 'admin actions not audited'; end if;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ declare n int; r jsonb; begin
  select count(*) into n from public.records; if n<>0 then raise exception 'suspended org still readable'; end if;
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"c77","data":{"id":"c77"},"ts":900}]');
  if jsonb_array_length(r->'rejected') <> 1 then raise exception 'suspended org still writable'; end if;
end $$;

-- MFA requirement flips platform admin off without aal2
reset role;
update public.platform_settings set value='true'::jsonb where key='require_admin_mfa';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect_fail($q$select public.admin_overview()$q$, 'platform admin without MFA when MFA required');

-- plan record limit
reset role;
update public.platform_settings set value='false'::jsonb where key='require_admin_mfa';
update public.organizations set status='active';
-- limit whichever plan orgB is on right now (its trial), since an expired free workspace cannot write at all
create temp table limited as select public.org_plan_id((select v from ids where k='orgB')) as plan;
update public.plans set max_records=2 where id=(select plan from limited);
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
do $$ declare r jsonb; begin
  r := public.push_records((select v from ids where k='orgB'), '[{"c":"customers","id":"1","data":{},"ts":1},{"c":"customers","id":"2","data":{},"ts":1},{"c":"customers","id":"3","data":{},"ts":1}]');
  if jsonb_array_length(r->'rejected') <> 1 then raise exception 'record limit not enforced: %', r; end if;
end $$;

-- ===== bill numbers =====
reset role;
update public.plans set max_records=null where id=(select plan from limited);
update public.plans set price_paisa=150000, billing_days=30 where id='growth-v2';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
create temp table nums(a bigint, b bigint, c bigint); grant all on nums to public;
insert into nums(a) select public.reserve_numbers((select v from ids where k='orgB'),'inv',10,1);
update nums set b = public.reserve_numbers((select v from ids where k='orgB'),'inv',10,1);
update nums set c = public.reserve_numbers((select v from ids where k='orgB'),'inv',10,500);
do $$ declare x nums; begin select * into x from nums;
  if x.a<>1 or x.b<>11 then raise exception 'blocks must not overlap: % %', x.a, x.b; end if;
  if x.c<>500 then raise exception 'floor must be honoured: %', x.c; end if; end $$;
select pg_temp.expect_fail($q$select public.reserve_numbers((select v from ids where k='orgB'),'bogus',10,1)$q$, 'unknown number kind');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3');   -- viewer in org A
select pg_temp.expect_fail($q$select public.reserve_numbers((select v from ids where k='orgA'),'inv',10,1)$q$, 'viewer reserving numbers');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_fail($q$select public.reserve_numbers((select v from ids where k='orgA'),'inv',10,1)$q$, 'cross-tenant number reservation');

-- ===== plan orders =====
reset role;
update public.trial_claims set status='expired', started_at=now()-interval '9 days', ends_at=now()-interval '2 days' where org_id=(select v from ids where k='orgB');
update public.organizations set plan_id='free', plan_until=null, trial_status='expired' where id=(select v from ids where k='orgB');
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
create temp table ord(id uuid, ref text, amt int); grant all on ord to public;
insert into ord select order_id, txn_ref, amount_paisa from public.create_plan_order((select v from ids where k='orgB'),'growth-v2');
do $$ declare x ord; begin select * into x from ord; if x.amt<>150000 or length(x.ref)<>20 then raise exception 'bad order: % %', x.amt, x.ref; end if; end $$;
select pg_temp.expect_fail($q$select * from public.create_plan_order((select v from ids where k='orgB'),'free')$q$, 'buying a plan with no online price');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');   -- manager of org A
select pg_temp.expect_fail($q$select * from public.create_plan_order((select v from ids where k='orgA'),'growth-v2')$q$, 'non-owner buying a plan');
select pg_temp.expect_fail($q$select public.complete_plan_order('x', true, '000', 'ok', 1)$q$, 'normal user completing an order');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_fail($q$update public.plan_orders set status='paid'$q$, 'user marking own order paid');
reset role; set role service_role;
do $$ declare r jsonb; x ord; begin select * into x from ord;
  r := public.complete_plan_order(x.ref, true, '000', 'ok', 99);   -- wrong amount
  if r->>'status' <> 'failed' then raise exception 'amount mismatch accepted: %', r; end if;
end $$;
reset role;
do $$ declare r jsonb; x ord; oid uuid; ref2 text; begin
  select * into x from ord;
  if (select plan_id from public.organizations where id=(select v from ids where k='orgB'))<>'free' then raise exception 'plan changed by failed payment'; end if;
end $$;
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into ord select order_id, txn_ref, amount_paisa from public.create_plan_order((select v from ids where k='orgB'),'growth-v2');
reset role; set role service_role;
do $$ declare r jsonb; x text; begin select ref into x from ord order by amt limit 1 offset 0;
  select ref into x from ord offset 1 limit 1;
  r := public.complete_plan_order(x, true, '000', 'Thank you', 150000);
  if r->>'status' <> 'paid' then raise exception 'payment not applied: %', r; end if;
  r := public.complete_plan_order(x, true, '000', 'Thank you', 150000);
  if (r->>'repeat')::boolean is not true then raise exception 'replay not idempotent: %', r; end if;
end $$;
reset role;
do $$ declare u timestamptz; begin
  select plan_until into u from public.organizations where id=(select v from ids where k='orgB');
  if (select plan_id from public.organizations where id=(select v from ids where k='orgB'))<>'growth-v2' or u < now()+interval '29 days' or u > now()+interval '31 days' then raise exception 'plan not upgraded for 30 days: %', u; end if;
end $$;
-- expiry falls back to free limits without deleting anything
update public.organizations set plan_until = now() - interval '1 day' where id=(select v from ids where k='orgB');
do $$ begin if public.org_plan_id((select v from ids where k='orgB'))<>'free' then raise exception 'expired plan still active'; end if; end $$;
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
do $$ begin if (public.org_usage((select v from ids where k='orgB'))->>'plan_id')<>'free' then raise exception 'usage should show free after expiry'; end if; end $$;
-- anonymous visitors: plans readable, nothing else
reset role; set role anon;
select count(*) from public.plans;
select pg_temp.expect_fail($q$select * from public.organizations$q$, 'anonymous read of organizations');
select pg_temp.expect_fail($q$select public.reserve_numbers('00000000-0000-0000-0000-000000000001','inv',1,1)$q$, 'anonymous reserve_numbers');
reset role;

-- ===== hardening tests =====
reset role;
update public.organizations set status='active'; update public.plans set max_records=null;
set role authenticated; select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.push_records((select v from ids where k='orgA'), '[{"c":"meta","id":"settings","data":{"id":"settings","bizName":"Alpha","invNext":1,"currency":"PKR"},"ts":1000}]');
-- a manager (user a2) may bump counters but not change business settings
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
do $$ declare r jsonb; begin
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"meta","id":"settings","data":{"id":"settings","bizName":"Alpha","invNext":9,"currency":"PKR"},"ts":2000}]');
  if jsonb_array_length(r->'rejected') <> 0 then raise exception 'manager counter bump rejected: %', r; end if;
end $$;
reset role; update public.memberships set role='staff' where user_id='00000000-0000-0000-0000-0000000000a2'; set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
do $$ declare r jsonb; begin
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"meta","id":"settings","data":{"id":"settings","bizName":"HACKED","invNext":10,"currency":"PKR"},"ts":3000}]');
  if jsonb_array_length(r->'rejected') <> 1 then raise exception 'staff changed business name: %', r; end if;
  r := public.push_records((select v from ids where k='orgA'), '[{"c":"meta","id":"settings","data":{"id":"settings","bizName":"Alpha","invNext":11,"currency":"PKR","theme":"dark"},"ts":3100}]');
  if jsonb_array_length(r->'rejected') <> 0 then raise exception 'staff counter/theme change rejected: %', r; end if;
end $$;
-- clock skew: a far-future client timestamp is capped
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.push_records((select v from ids where k='orgA'), '[{"c":"customers","id":"skew","data":{"id":"skew","name":"future"},"ts":99999999999999}]');
do $$ begin if (select client_ts from public.records where collection='customers' and id='skew') > (extract(epoch from now())*1000)::bigint + 400000 then raise exception 'clock skew not capped'; end if; end $$;
-- invitation to a suspended workspace cannot be accepted
create temp table tk(t text); grant all on tk to public;
insert into tk select public.create_invitation((select v from ids where k='orgA'),'acct@a.test','accountant');
reset role; update public.organizations set status='suspended' where id=(select v from ids where k='orgA'); set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
select pg_temp.expect_fail($q$select public.accept_invitation((select t from tk))$q$, 'accepting an invitation into a suspended workspace');
reset role; update public.organizations set status='active'; 
-- profile email follows the sign-in email
update auth.users set email='owner2@a.test' where id='00000000-0000-0000-0000-0000000000a1';
do $$ begin if (select email from public.profiles where id='00000000-0000-0000-0000-0000000000a1')<>'owner2@a.test' then raise exception 'profile email not synced'; end if; end $$;
-- editing an existing record at the plan limit must still work; a new record must not
-- orgB's paid period expired above; give it an active paid period so writes are allowed
reset role;
update public.organizations set plan_id='growth-v2', plan_until=now()+interval '30 days' where id=(select v from ids where k='orgB');
update public.plans set max_records=3 where id='growth-v2';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select public.push_records((select v from ids where k='orgB'), '[{"c":"items","id":"x1","data":{"id":"x1"},"ts":10},{"c":"items","id":"x2","data":{"id":"x2"},"ts":10},{"c":"items","id":"x3","data":{"id":"x3"},"ts":10},{"c":"items","id":"x4","data":{"id":"x4"},"ts":10}]');
do $$ declare r jsonb; begin
  r := public.push_records((select v from ids where k='orgB'), '[{"c":"items","id":"x1","data":{"id":"x1","name":"edited"},"ts":20}]');
  if jsonb_array_length(r->'rejected') <> 0 or (select data->>'name' from public.records where id='x1') <> 'edited' then raise exception 'edit at plan limit blocked: %', r; end if;
end $$;
select 'ALL SQL TESTS PASSED' as result;
