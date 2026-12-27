# QELVYRO live update architecture

## What updates live

- Workspace business records continue to use the existing `records` Postgres Changes channel in `assets/js/qv-sync.js`, with the existing local-first outbox and periodic reconciliation.
- Platform admin pages subscribe to the restricted `platform_change_events` stream. Every new `platform_audit` row emits a minimal `platform.changed` event. Admin screens refresh automatically when no form field contains unsaved edits; otherwise a refresh action is shown so operator input is not discarded.
- Public brand configuration is re-fetched when a `brand.updated` event arrives. The event contains no brand configuration values.
- Pricing pages re-query the public `plans` catalogue when a `plans.updated` event arrives.
- Published CMS pages re-fetch their own slug when a `cms.changed` or `cms.published` event arrives. Draft content and revision data are never put in the event feed.
- Workspace sessions receive a generic `features.updated` event and refresh feature availability. Actual feature access remains enforced by database functions/RLS, not the browser event.

## Security boundary

`platform_change_events` stores only audience, event type, entity key and timestamp. Public subscribers can select only `audience = 'public'`. Platform subscribers can select `audience = 'platform'` only when `public.is_platform_admin()` succeeds. No payment IDs, user emails, workspace IDs, receipt data, audit detail JSON or private CMS content are broadcast to public subscribers.

Event rows are retained for seven days by the emitter. The event feed is a cache/UI invalidation signal, not an authorization mechanism. Every protected write must still be checked by the authoritative database RPC, RLS policy or Edge Function. The browser must never infer permission from receiving an event.

## Required setup

Apply `supabase/migrations/035_live_platform_updates.sql` only after reviewing the actual migration state and testing it on a disposable Supabase project. Do not run the full setup script on a populated production project. The migration adds a table, triggers, policies and Realtime publication membership; it does not reset existing records.

Realtime behavior is implemented in source but is **not live-verified** until migration 035 is applied to the intended Supabase project and tested with separate anon, platform-admin and workspace sessions. If Realtime is unavailable, existing page data remains accessible; the app's existing periodic record sync remains in place, but platform event delivery cannot be claimed.

## Workspace-scoped access changes

The event table also supports a `workspace` audience with an `org_id`. Its SELECT policy requires a matching authenticated membership row. An `organizations` trigger emits only when status, plan, plan expiry or trial state changes. The workspace gate subscribes to that org-scoped stream and refreshes access context when safe. This covers platform suspension, trial extension/revocation and verified plan activation without broadcasting workspace identifiers to the public stream.

CMS publishing uses the immutable latest `published` revision snapshot and a separate `published_slug`. Saving an edit to a published page therefore does not replace the live public content; only the publish RPC updates the published snapshot and emits the public invalidation event.
