-- QELVYRO diagnostics. Paste into Supabase > SQL Editor and Run. Read-only: it changes nothing.
-- Every row says PASS, WARN or FAIL. Fix every FAIL before you invite real users.
with
t as (select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
checks(ord, name, status, detail) as (
  select 1, 'Row Level Security on every table',
    case when count(*) filter (where not relrowsecurity) = 0 then 'PASS' else 'FAIL' end,
    coalesce(nullif(string_agg(relname, ', ') filter (where not relrowsecurity), ''), count(*) || ' tables protected') from t
  union all select 2, 'Core tables exist',
    case when (select count(*) from t where relname in ('plans','profiles','organizations','memberships','invitations','records','audit_log','platform_admins','platform_settings','platform_audit','number_counters','plan_orders')) = 12 then 'PASS' else 'FAIL' end,
    'expected 12 tables'
  union all select 3, 'Anonymous visitors cannot read business tables',
    case when not exists (select 1 from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' and table_name <> 'plans') then 'PASS' else 'FAIL' end,
    coalesce((select string_agg(distinct table_name, ', ') from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' and table_name <> 'plans'), 'anon only reads plans')
  union all select 4, 'Signed-in users cannot delete records directly',
    case when not exists (select 1 from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and table_name = 'records' and privilege_type = 'DELETE') then 'PASS' else 'FAIL' end,
    'deletes must be tombstones'
  union all select 5, 'Payment completion is not callable by users',
    case when not has_function_privilege('authenticated', 'public.complete_plan_order(text,boolean,text,text,bigint)', 'execute') and not has_function_privilege('anon', 'public.complete_plan_order(text,boolean,text,text,bigint)', 'execute') then 'PASS' else 'FAIL' end,
    'only service_role may call it'
  union all select 6, 'Plans are seeded',
    case when (select count(*) from public.plans) >= 3 then 'PASS' else 'FAIL' end, (select count(*) from public.plans) || ' plans'
  union all select 7, 'Record guard trigger installed',
    case when exists (select 1 from pg_trigger where tgname = 'records_guard_trg' and not tgisinternal) then 'PASS' else 'FAIL' end, 'validation, plan limits, settings protection'
  union all select 8, 'New-user profile trigger installed',
    case when exists (select 1 from pg_trigger where tgname = 'on_auth_user_created') then 'PASS' else 'FAIL' end, 'creates a profile when someone signs up'
  union all select 9, 'One owner per workspace enforced',
    case when exists (select 1 from pg_indexes where indexname = 'one_owner_per_org') then 'PASS' else 'FAIL' end, 'unique index'
  union all select 10, 'Realtime enabled for records',
    case when exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'records') then 'PASS' else 'WARN' end, 'without it devices refresh every 45 seconds instead of instantly'
  union all select 11, 'Private file bucket',
    case when to_regclass('storage.buckets') is null then 'WARN'
         when (xpath('/row/c/text()', query_to_xml('select count(*) as c from storage.buckets where id = ''org-files'' and public = false', false, true, '')))[1]::text::int > 0 then 'PASS' else 'FAIL' end, 'bucket org-files must exist and be private'
  union all select 12, 'At least one Super Admin',
    case when exists (select 1 from public.platform_admins) then 'PASS' else 'WARN' end, 'run the platform_admins insert from the guide'
  union all select 13, 'Super Admin two-factor requirement',
    'INFO', 'require_admin_mfa = ' || coalesce((select value::text from public.platform_settings where key = 'require_admin_mfa'), 'unset')
  union all select 14, 'Every workspace has exactly one owner',
    case when not exists (select 1 from public.organizations o where (select count(*) from public.memberships m where m.org_id = o.id and m.role = 'owner') <> 1) then 'PASS' else 'FAIL' end, 'data consistency'
  union all select 15, 'JazzCash plan prices set',
    case when exists (select 1 from public.plans where price_paisa is not null) then 'PASS' else 'INFO' end, 'optional: only needed if you sell plans online'
)
select ord as "#", name as "Check", status as "Result", detail as "Details" from checks order by ord;
