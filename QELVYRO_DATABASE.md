# QELVYRO database safety and integrity

## Current target state

The project owner reports that migrations 001–024 have already been applied to the existing Supabase project. This repository includes those SQL files as implementation history; their presence is not evidence that they should be run again.

**Never run `setup_all.sql`, migrations 001–024, or destructive SQL against the existing project.** Use `supabase/diagnostics.sql` for read-only inspection. Any future change must be additive, tested on a disposable database, backed up and explicitly approved.

| Area | Repository evidence | Live status |
|---|---|---|
| Schema and migrations | 001–024 are present | Owner reports all 24 applied; not independently connected/verified here |
| Row-level security | RLS policies and SQL tests are present | Not executed against the live project |
| Billing integrity | Migration 019 and related tests are present | Provider and live payment path not verified |
| Trial/owner controls | Migrations 010 and 016 are present | Lifecycle and owner permissions not live-tested |
| Backup and restore | Client backup code and unit test are present | Full restore and uploaded-file coverage remain unverified |

Run SQL/RLS tests only against a disposable PostgreSQL/Supabase environment. Never use `stub_supabase.sql`, test fixtures, or test migrations against production.
