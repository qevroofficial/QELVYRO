-- Run on a disposable database after the payment flow test. A stranger tries every public table.
grant usage on schema public,auth to authenticated;
grant select,insert,update,delete on all tables in schema public to authenticated;
revoke all on public.manual_payment_submissions from authenticated;
insert into auth.users(id,email) values('00000000-0000-0000-0000-0000000000ff','stranger@t.pk') on conflict do nothing;
select set_config('t.uid','00000000-0000-0000-0000-0000000000ff',false);
set role authenticated;
do $$ declare t record; n bigint; u bigint; d bigint; begin
 for t in select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' order by 1 loop
  begin execute format('select count(*) from public.%I',t.relname) into n; exception when others then n:=0; end;
  begin execute format('delete from public.%I',t.relname); get diagnostics d=row_count; exception when others then d:=0; end;
  if n>0 or d>0 then raise notice 'CHECK % visible=% deleted=%',t.relname,n,d; end if;
 end loop;
end $$;
reset role;
