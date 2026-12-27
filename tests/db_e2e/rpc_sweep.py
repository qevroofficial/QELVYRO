"""Calls every function a signed-in user may execute and fails on structural SQL errors
(ambiguous or missing columns, tables or operators). Business-rule refusals are expected."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shim
from shim import one

shim.fresh()
O = 'a0000000-0000-0000-0000-000000000001'
one(f"insert into auth.users(id,email) values('{O}','owner@t.local'); insert into public.platform_admins(user_id) values('{O}');")
org = shim.rpc(O, 'create_organization', {'p_name': 'Sweep'})
rows = one("""select p.proname||'|'||coalesce((select string_agg(format_type(t,null),',' order by o) from unnest(proargtypes) with ordinality a(t,o)),'')
  from pg_proc p where pronamespace='public'::regnamespace and prokind='f' and prorettype<>'trigger'::regtype
  and has_function_privilege('authenticated',p.oid,'execute') order by 1""").split('\n')
dummy = {'uuid': org, 'text': 'abcdefgh123', 'integer': '1', 'bigint': '1', 'boolean': 'true', 'jsonb': '[]', 'timestamp with time zone': '2026-01-01', 'integer[]': '{24}', 'text[]': '{a}'}
STRUCTURAL = ('42702', '42703', '42P01', '42883', '42804', '42601', '42P10')
bad = []
for r in rows:
    name, args = r.split('|')
    values = ','.join(f"'{dummy.get(t, '1')}'::{t}" for t in args.split(',') if t)
    try:
        shim.as_user(O, f'begin; select * from public.{name}({values}); rollback;')
    except shim.DbError as e:
        if e.code in STRUCTURAL:
            bad.append((name, e.code, e.message))
shim.psql(f'drop database if exists {shim.DB};', 'postgres')
print(f'{len(rows)} functions swept, {len(bad)} structural errors')
for b in bad:
    print('FAIL', *b)
sys.exit(1 if bad else 0)
