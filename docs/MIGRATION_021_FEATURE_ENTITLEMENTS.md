# Migration 021 — server-side collection feature gates

Apply after migration 020 in a disposable project first.

- Adds an owner-only collection-to-feature rule table.
- Adds owner RPCs to inspect and set collection gates.
- Adds `platform_org_has_feature`: a paid workspace receives only enabled features present in its plan JSON; an active full-access trial receives registry features marked enabled by default.
- Replaces `can_write` with the same existing role and workspace-access checks plus an optional feature gate for the target collection.
- Existing collections remain unchanged until an owner explicitly maps them. This is deliberate to avoid silently breaking existing workflows.
- The Owner Feature Registry page now lets the owner map a collection to a feature key.

**Acceptance test required:** create a disposable paid plan with one feature true and one false, map separate collections, verify allowed writes succeed and denied writes fail through the real authenticated sync/RLS path. Verify trial workspaces receive enabled-by-default features. Verify owner/staff role limits remain unchanged. Do not assume a mapping is correct just because it saves.
