-- Disposable database, after the payment flow test. What can each workspace role do?
grant usage on schema public,auth to authenticated;
grant select,insert,update,delete on public.records,public.organizations,public.memberships to authenticated;
select id as org from organizations where name='Shop' \gset
update organizations set plan_id='business',plan_until=now()+interval '20 days' where id=:'org';
select set_config('t.org',:'org',false);
do $$ declare r text; u uuid; o uuid:=current_setting('t.org')::uuid; w boolean; pay boolean; adm boolean; begin
 foreach r in array array['admin','manager','staff','accountant','viewer'] loop
  u:=gen_random_uuid();
  insert into auth.users(id,email) values(u,r||'@t.pk');
  insert into public.memberships(org_id,user_id,role) values(o,u,r);
  perform set_config('t.uid',u::text,false);
  execute 'set local role authenticated';
  begin insert into public.records(org_id,collection,id,data,client_ts) values(o,'invoices',r,'{}',1); w:=true; exception when others then w:=false; end;
  begin perform public.my_subscription_history(o); pay:=true; exception when others then pay:=false; end;
  begin perform public.platform_payment_receipts(); adm:=true; exception when others then adm:=false; end;
  execute 'reset role';
  raise notice 'ROLE % write_bill=% see_billing=% platform_admin=%',r,w,pay,adm;
 end loop;
end $$;
