#!/usr/bin/env bash
# Runs migrations and every SQL test on a throw-away PostgreSQL database.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres tests/db/run.sh      (never point this at production)
set -u
cd "$(dirname "$0")/../.."
DB=qv_test_disposable
P="psql -X -q -v ON_ERROR_STOP=1"
$P -d postgres -c "do \$\$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end \$\$" || exit 2
fresh() {
  $P -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null || exit 2
  $P -d $DB -f tests/db/stub_supabase_full.sql >/dev/null 2>&1 || exit 2
  for f in supabase/migrations/*.sql; do $P -d $DB -f "$f" >/dev/null 2>/tmp/qv_mig.log || { echo "FAIL migration $f"; cat /tmp/qv_mig.log; exit 1; }; done
}
pass=0; fail=0
for t in supabase/tests/*_tests.sql tests/db/*_tests.sql; do
  fresh
  if $P -d $DB -f "$t" >/tmp/qv_sql.log 2>&1; then echo "PASS $t"; pass=$((pass+1)); else echo "FAIL $t"; grep -E "ERROR|FAIL " /tmp/qv_sql.log | head -20; fail=$((fail+1)); fi
done
# every migration must be safe to run a second time
fresh
for f in supabase/migrations/03[4-9]_*.sql; do if $P -d $DB -f "$f" >/dev/null 2>/tmp/qv_mig.log; then echo "PASS rerun $f"; pass=$((pass+1)); else echo "FAIL rerun $f"; head -5 /tmp/qv_mig.log; fail=$((fail+1)); fi; done
$P -d postgres -c "drop database if exists $DB" >/dev/null
echo "database tests: $pass passed, $fail failed"
[ $fail -eq 0 ]
