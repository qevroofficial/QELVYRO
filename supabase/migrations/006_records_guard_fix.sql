
-- 006: block staff from deleting business settings; apply plan record limit when restoring deleted records.
create or replace function public.records_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim integer; n integer; k text; ex_found boolean := false; ex_deleted boolean := false;
begin
  if new.collection not in ('customers','items','invoices','quotations','payments','expenses','stockMoves','appointments','projects','cases','meta') then
    raise exception 'unknown collection %', new.collection using errcode = '22023';
  end if;
  if char_length(new.id) < 1 or char_length(new.id) > 64 then raise exception 'bad record id' using errcode = '22023'; end if;
  if new.data is not null and octet_length(new.data::text) > 2500000 then raise exception 'record too large' using errcode = '54000'; end if;
  if tg_op = 'UPDATE' and (new.org_id <> old.org_id or new.collection <> old.collection or new.id <> old.id) then
    raise exception 'record key cannot change' using errcode = '42501';
  end if;
  -- an upsert of an existing row arrives here as an INSERT first; detect it so edits are not treated as new records
  if tg_op = 'INSERT' then
    select true, r.deleted into ex_found, ex_deleted from public.records r where r.org_id = new.org_id and r.collection = new.collection and r.id = new.id;
    ex_found := coalesce(ex_found, false);
  end if;
  -- a device with a wrong clock must not be able to win every conflict forever
  if new.client_ts > (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000 then
    new.client_ts := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  end if;
  -- business settings can only be changed by the owner or an admin (bill counters, theme etc. stay open to writers)
  if new.collection = 'meta' and coalesce(public.org_role(new.org_id),'') not in ('owner','admin') then
    if tg_op = 'INSERT' and not ex_found then raise exception 'only the owner or an admin can create business settings' using errcode = '42501'; end if;
    if tg_op = 'UPDATE' then foreach k in array array['bizName','bizType','owner','phone','email','address','cc','currency','numFmt','taxPct','invPrefix','quoPrefix','casePrefix','logo','brand','footer','custom','setupDone'] loop
      if (old.data->k) is distinct from (new.data->k) then raise exception 'only the owner or an admin can change business settings (%)', k using errcode = '42501'; end if;
    end loop; end if;
  end if;
  if new.collection = 'meta' and tg_op = 'UPDATE' and old.deleted is distinct from new.deleted
     and coalesce(public.org_role(new.org_id),'') not in ('owner','admin') then
    raise exception 'only the owner or an admin can delete or restore business settings' using errcode = '42501';
  end if;
  new.updated_by := auth.uid();
  new.updated_at := clock_timestamp();
  if (tg_op = 'INSERT' and not (ex_found and not ex_deleted)) or (tg_op = 'UPDATE' and old.deleted and not new.deleted) then
    select p.max_records into lim from public.organizations o join public.plans p on p.id = public.org_plan_id(o.id) where o.id = new.org_id;
    if lim is not null then
      select count(*) into n from public.records where org_id = new.org_id and not deleted;
      if n >= lim then raise exception 'plan record limit reached (%)', lim using errcode = '53400'; end if;
    end if;
  end if;
  return new;
end $$;
