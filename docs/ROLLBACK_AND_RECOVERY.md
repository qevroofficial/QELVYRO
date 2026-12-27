# QELVYRO rollback and recovery

The existing Supabase project is reported to have migrations 001–024 applied. Never rerun `setup_all.sql` or historical migrations as a rollback. Do not drop/truncate tables or reset production.

## Frontend-only rollback
Redeploy the last known-good static artifact. This does not require a database migration and should not change customer data.

## Database recovery
Before any approved database change, create and verify a restorable backup. Recovery must use the matching backup and a reviewed environment-specific procedure. Do not attempt to reverse production changes by replaying historical migration files or dropping objects based on this document.

## Testing
Use a disposable Supabase/PostgreSQL project for SQL/RLS tests and migration rehearsal. Never run `stub_supabase.sql` or destructive tests against production.
