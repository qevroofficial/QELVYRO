# Migration 024 — internal support tickets

Apply after migration 023 in a disposable Supabase project.
- Adds private support ticket and internal comment tables with RLS enabled and direct table access revoked.
- Adds permission-gated RPCs for ticket list, create, status/priority/assignment update, internal comment add and comment history.
- Every ticket create/update/comment action is written to the platform audit log.
- Owner Support page adds ticket creation for a selected customer, status filters, priority, assignment by authorised staff user ID and internal comments.
- Assignment is limited to known platform owner/admin/support-agent identities. Customer-facing ticket access is not exposed.
- This is an internal basic ticket workflow, not a full SLA/notification/attachment/customer portal system.
