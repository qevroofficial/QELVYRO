# QELVYRO trial and owner-control implementation notes

The repository contains trial and owner-control foundations in historical migrations 010–018 and subsequent additive migrations. The project owner reports migrations 001–024 are already applied to the existing Supabase project. Do not apply these files again to that project.

Before relying on the feature in production, verify the live schema read-only, then test trial claim uniqueness, server-authoritative timestamps, exact expiry, owner permissions, staff boundaries, feature entitlements and conversion in a disposable environment with separate test accounts. Preserve existing workspaces and customer records throughout.

The presence of an owner screen or SQL function is not proof of end-to-end authorization or live behavior. Record exact test evidence before enabling any owner operation in production.
