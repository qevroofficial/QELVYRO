# Migration 020 — transactional email templates

Apply after 019 in a disposable project first.
- Adds owner-managed plain-text subject, heading and body templates for the three trial lifecycle email types.
- Restricts templates to known event keys and bounded field lengths; HTML is rejected.
- Supports only the `{{trial_end}}` placeholder.
- Adds owner permission-gated list/save RPCs and audit events.
- Adds `/admin/owner-email.html` to the Owner Control Centre.
- Updates the trial-notification Edge Function to use the configured templates, with safe built-in fallbacks if the table is unavailable.

The worker still requires deployment, Resend verification, server-side secrets and a scheduled invocation. No delivery is claimed until those steps are completed and tested.
