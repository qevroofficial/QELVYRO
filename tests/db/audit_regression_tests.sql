-- Regression tests for defects fixed in migration 036. Disposable database only.
-- Every check prints PASS or FAIL; the script raises at the end if anything failed.
\set ON_ERROR_STOP on
create temp table results(name text, ok boolean);
create temp table ids(k text primary key, v uuid);
grant all on results, ids to public;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select v from ids where k=n $$;
create or replace function pg_temp.act(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(pg_temp.u(n)::text,''), false);
  perform set_config('request.jwt.claims', jsonb_build_object('sub',pg_temp.u(n)::text,'aal','aal1')::text, false);
end $$;
create or replace function pg_temp.act_owner(n text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, false);
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub',pg_temp.u(n)::text,
    'aal','aal2',
    'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',extract(epoch from now())::bigint),jsonb_build_object('method','totp','timestamp',extract(epoch from now())::bigint)),
    'auth_time',extract(epoch from now())::bigint
  )::text, false);
  perform public.platform_owner_start_session();
end $$;
create or replace function pg_temp.ok(label text, cond boolean) returns void language sql as $$ insert into results values(label, coalesce(cond,false)) $$;
-- true when the statement is refused
create or replace function pg_temp.refused(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
create or replace function pg_temp.mkuser(n text) returns void language plpgsql as $$
declare i uuid:=gen_random_uuid(); begin insert into auth.users(id,email) values(i,n||'@test.invalid'); insert into ids values(n,i); end $$;
select pg_temp.mkuser(x) from unnest(array['root','root2','staff','owner','admin','member','payer','outsider']) x;
insert into public.platform_admins(user_id) values(pg_temp.u('root'));
update public.plans set price_paisa=100000 where id='pro';
update public.plans set price_paisa=300000 where id='business-v2';

-- 1. suspended platform accounts lose platform access
update public.profiles set status='suspended' where id=pg_temp.u('root2');
insert into public.platform_roles(user_id,role_key,permissions) values(pg_temp.u('staff'),'support_agent','{"support.read":true}');
set role authenticated;
select pg_temp.act('root2');
select pg_temp.ok('ordinary suspended user is not a platform owner', not public.is_platform_admin());
select pg_temp.ok('suspended platform admin has no permission', not public.platform_has_permission('cms.publish'));
reset role; update public.profiles set status='suspended' where id=pg_temp.u('staff'); set role authenticated;
select pg_temp.act('staff');
select pg_temp.ok('platform role row cannot grant owner permission', not public.platform_has_permission('support.read'));

-- 2. deleting a workspace must not grant a second trial
select pg_temp.act('owner');
insert into ids select 'org1', public.create_organization('First Shop');
select public.delete_organization(pg_temp.u('org1'),'First Shop');
insert into ids select 'org2', public.create_organization('Second Shop');
reset role;
select pg_temp.ok('no second trial after deleting the workspace', not public.org_has_product_access(pg_temp.u('org2')));
select pg_temp.ok('no second trial (claim kept)', (select count(*) from public.trial_claims where user_id=pg_temp.u('owner'))=1
  and (select trial_status from public.organizations where id=pg_temp.u('org2'))='not_started');
set role authenticated;

-- 3. only the owner can invite an admin; invitations are rate limited
select pg_temp.act('payer');
insert into ids select 'org3', public.create_organization('Paying Co');
reset role; insert into public.memberships(org_id,user_id,role) values(pg_temp.u('org3'),pg_temp.u('admin'),'admin'); set role authenticated;
select pg_temp.act('admin');
select pg_temp.ok('admin cannot invite another admin', pg_temp.refused(format('select public.create_invitation(%L,%L,%L)',pg_temp.u('org3'),'x@test.invalid','admin')));
select pg_temp.ok('admin can still invite staff', not pg_temp.refused(format('select public.create_invitation(%L,%L,%L)',pg_temp.u('org3'),'y@test.invalid','staff')));
do $$ declare i int; o uuid:=pg_temp.u('org3'); begin
  for i in 1..30 loop begin perform public.create_invitation(o,'spam@test.invalid','viewer'); exception when others then null; end; end loop; end $$;
reset role;
select pg_temp.ok('invitations are rate limited per hour', (select count(*) from public.invitations where org_id=pg_temp.u('org3'))<=20);
set role authenticated;

-- 4. archived or non-PKR plans cannot be ordered
reset role; update public.plans set is_archived=true where id='business-v2'; set role authenticated;
select pg_temp.act('payer');
select pg_temp.ok('archived plan cannot be ordered', pg_temp.refused(format('select public.create_plan_order(%L,%L)',pg_temp.u('org3'),'business-v2')));
reset role; update public.plans set is_archived=false, currency_code='USD' where id='business-v2'; set role authenticated;
select pg_temp.ok('non-PKR plan cannot be ordered', pg_temp.refused(format('select public.create_plan_order(%L,%L)',pg_temp.u('org3'),'business-v2')));
reset role; update public.plans set currency_code='PKR' where id='business-v2';

-- 5. trial override must never damage a paid plan
update public.trial_claims set status='expired', started_at=now()-interval '9 days', ends_at=now()-interval '2 days' where org_id=pg_temp.u('org3');
update public.organizations set plan_id='business-v2', plan_until=now()+interval '25 days', trial_status='expired' where id=pg_temp.u('org3');
set role authenticated; select pg_temp.act_owner('root');
select pg_temp.ok('extend refused on a paid workspace', pg_temp.refused(format('select public.admin_set_trial_status(%L,%L,3,%L)',pg_temp.u('org3'),'extend','support goodwill')));
select pg_temp.ok('revoke refused on a paid workspace', pg_temp.refused(format('select public.admin_set_trial_status(%L,%L,null,%L)',pg_temp.u('org3'),'revoke','support cleanup')));
reset role;
select pg_temp.ok('paid plan untouched', (select plan_id='business-v2' and plan_until>now()+interval '20 days' from public.organizations where id=pg_temp.u('org3')));

-- 6. workspace with payment history: clear refusal, history kept
set role authenticated; select pg_temp.act('payer');
select order_id from public.create_plan_order(pg_temp.u('org3'),'business-v2') \gset
select public.submit_manual_payment(:'order_id','jazzcash','Payer','TID-AUDIT-1','');
do $$ declare m text; begin
  begin perform public.delete_organization(pg_temp.u('org3'),'Paying Co'); m:='deleted';
  exception when others then m:=sqlerrm; end;
  perform pg_temp.ok('delete with payment history explains itself', m ilike '%payment history%');
end $$;

-- 7. anonymous and ordinary users cannot call internal helpers
reset role; set role anon;
select pg_temp.ok('anon cannot read payment receiver details', pg_temp.refused('select public.manual_payment_instructions()'));
select pg_temp.ok('anon can read published pages', not pg_temp.refused('select public.get_published_site_page(''x'')'));
select pg_temp.ok('anon can read brand config', not pg_temp.refused('select public.get_public_brand_config()'));
reset role; set role authenticated; select pg_temp.act('outsider');
select pg_temp.ok('outsider cannot probe another workspace plan', pg_temp.refused(format('select public.org_plan_id(%L)',pg_temp.u('org3'))));
select pg_temp.ok('outsider cannot probe another workspace access', pg_temp.refused(format('select public.org_has_product_access(%L)',pg_temp.u('org3'))));
reset role;
select pg_temp.ok('number counters have no direct grants', not has_table_privilege('anon','public.number_counters','select') and not has_table_privilege('authenticated','public.number_counters','update'));

-- 8. CMS restore keeps the live page; unpublish works
set role authenticated; select pg_temp.act_owner('root');
insert into ids select 'page', public.platform_save_page(null,'audit-page','Audit page','','','index,follow','{"sections":[{"type":"text","body":"v1"}]}');
select public.platform_publish_page(pg_temp.u('page'),true);
select public.platform_save_page(pg_temp.u('page'),'audit-page','Audit page','','','index,follow','{"sections":[{"type":"text","body":"v2 draft"}]}');
select pg_temp.ok('draft edit does not change the public page', public.get_published_site_page('audit-page')->'content'->'sections'->0->>'body'='v1');
select public.platform_restore_page(pg_temp.u('page'),1,'restore for testing');
select pg_temp.ok('restoring a revision keeps the page online', public.get_published_site_page('audit-page') is not null);
do $$ begin
  begin perform public.platform_unpublish_page(pg_temp.u('page'),'taking it down'); exception when others then null; end;
  perform pg_temp.ok('page can be unpublished', public.get_published_site_page('audit-page') is null);
end $$;

-- 9. feature gate can be removed again
select public.platform_set_feature('reports.adv','Advanced','','product','enabled','{}',true);
select public.platform_set_collection_feature_rule('cases','reports.adv');
do $$ begin
  begin perform public.platform_remove_collection_feature_rule('cases'); exception when others then null; end;
  perform pg_temp.ok('feature gate can be removed', not exists(select 1 from public.platform_list_collection_feature_rules()));
end $$;

-- 10. legacy platform role rows cannot grant platform access
reset role; update public.profiles set status='active' where id=pg_temp.u('staff');
update public.platform_roles set role_key='analyst', permissions='{"analytics.read":true,"billing.read":true}' where user_id=pg_temp.u('staff');
set role authenticated; select pg_temp.act('staff');
select pg_temp.ok('ordinary user cannot read platform analytics', pg_temp.refused('select public.platform_analytics_summary()'));
select pg_temp.ok('ordinary user cannot read platform billing', pg_temp.refused('select public.platform_billing_summary()'));
select pg_temp.ok('analyst cannot create coupons', pg_temp.refused($q$select public.platform_save_coupon(null,'ABC','', 'fixed',1,'PKR',null,null,null,'{}',true)$q$));
select pg_temp.ok('analyst cannot review payments', pg_temp.refused($q$select public.platform_review_manual_payment(gen_random_uuid(),true,'')$q$));

-- 11. admin actions on missing targets must not report success
select pg_temp.act_owner('root');
select pg_temp.ok('suspending a missing workspace fails', pg_temp.refused('select public.admin_set_org_status(gen_random_uuid(),''suspended'',''x'')'));
select pg_temp.ok('suspending a missing user fails', pg_temp.refused('select public.admin_set_user_status(gen_random_uuid(),''suspended'',''x'')'));

-- 12. changes are audited and announced
select public.platform_set_method_details('jazzcash','Title','Pay here','');
reset role;
select pg_temp.ok('payment method change is audited', exists(select 1 from public.platform_audit where action like 'manual_payment.method%'));
update public.memberships set role='viewer' where org_id=pg_temp.u('org3') and user_id=pg_temp.u('admin');
select pg_temp.ok('role change emits a workspace event', exists(select 1 from public.platform_change_events where audience='workspace' and org_id=pg_temp.u('org3') and event_type='workspace.role_changed'));

-- 13. event visibility by audience
set role anon;
select pg_temp.ok('anon sees only public events', not exists(select 1 from public.platform_change_events where audience<>'public'));
reset role; set role authenticated; select pg_temp.act('outsider');
select pg_temp.ok('outsider sees no workspace or platform events', not exists(select 1 from public.platform_change_events where audience<>'public'));
reset role;

select case when ok then 'PASS ' else 'FAIL ' end || name from results;
select count(*) filter(where ok) as passed, count(*) filter(where not ok) as failed from results;
do $$ begin if exists(select 1 from results where not ok) then raise exception 'regression failures'; end if; end $$;
