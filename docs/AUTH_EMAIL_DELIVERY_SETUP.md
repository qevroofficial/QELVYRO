# QELVYRO authentication email delivery (OTP, signup and password reset)

## What the application already does

The shared sign-in page `/auth.html` uses Supabase Auth for:
- New account confirmation (signup OTP).
- Passwordless sign-in code (email OTP).
- Password recovery code, followed by `verifyOtp({ type: 'recovery' })` and `updateUser({ password })`.
- Resending signup and sign-in/recovery codes.

The four HTML templates in `supabase/email-templates/` contain Supabase's live `{{ .Token }}` placeholder. Keep that placeholder intact. The browser app cannot deliver these messages itself: Supabase Auth sends them through the project's configured email provider.

## Required production setup — custom SMTP

Supabase's built-in email sender is for testing. It normally sends only to members of the Supabase project's organization and is limited to 2 emails per hour. This is why sign-up, sign-in OTP and password reset may all appear to do nothing for ordinary customer addresses.

1. Verify a sending domain with an email provider such as Resend, Postmark, Brevo, SendGrid or AWS SES. Prefer a dedicated sender subdomain such as `auth.yourdomain.com`.
2. Publish the provider's exact SPF and DKIM DNS records. Add DMARC (start with a monitoring policy if you do not already have one). Wait until the provider reports the domain as verified.
3. In the provider, create SMTP credentials. For Resend, use:
   - SMTP host: `smtp.resend.com`
   - Port: `465` (SSL) or `587` (STARTTLS)
   - Username: `resend`
   - Password: your Resend API key (keep it private)
   - From address: a verified mailbox on the verified sending domain, e.g. `no-reply@auth.yourdomain.com`
4. Open Supabase Dashboard → your QELVYRO project → Authentication → Settings (SMTP Settings / SMTP Provider).
5. Enable custom SMTP and enter the host, port, username, password, sender email and sender name (`QELVYRO`). Save.
6. In Supabase → Authentication → URL Configuration, set the production Site URL to the exact website origin. Add the production auth page and any preview/staging auth URLs to the Redirect URLs allow list. For this app, allow `https://YOUR_DOMAIN/auth.html` and the exact production origin; do not use a wildcard for the production domain.
7. In Authentication → Sign In / Providers → Email, keep Email provider enabled and Confirm email enabled. Do not turn off confirmation as a workaround.
8. In Authentication → Email Templates, paste and save the matching repository template:
   - Confirm signup: `supabase/email-templates/confirm-signup.html`
   - Magic link / OTP: `supabase/email-templates/magic-link.html`
   - Reset password: `supabase/email-templates/reset-password.html`
   - Change email: `supabase/email-templates/change-email.html`
   Ensure each relevant template contains `{{ .Token }}`, not a hard-coded code. The signup and magic-link templates both need `{{ .Token }}` because unconfirmed and confirmed users receive different templates.
9. Keep link tracking disabled for authentication messages if the SMTP provider offers click tracking; tracking can rewrite or consume authentication links. The current app's OTP flow uses codes.
10. Save, then test using a real address outside the Supabase organization.

## End-to-end test matrix

Use a fresh test email address for signup, and an already-confirmed account for sign-in and password recovery.

| Flow | Expected email | Expected app result |
|---|---|---|
| Signup | Confirm signup OTP | Code verifies; account becomes confirmed |
| Email sign-in | Magic link / OTP template with code | Code verifies; user signs in |
| Forgot password | Reset password OTP | Code verifies; new-password form appears |
| Save new password | No email required for this step | Password updates and user can sign in with it |
| Resend code | Same relevant template | A new code is delivered after the provider/Auth cooldown |

## If messages still do not arrive

1. Open Supabase Dashboard → Logs → Auth (or Logs Explorer) and inspect the exact request at the time of the test.
2. If you see `email_address_not_authorized`, custom SMTP is not enabled/configured for this project, or the recipient is not allowed by the built-in sender.
3. If you see `over_email_send_rate_limit`, the built-in provider's project-wide email quota has been hit. Configure custom SMTP; repeated clicking will not fix it.
4. If you see `429` or a resend/cooldown error, wait at least 60 seconds before requesting another code. Repeated attempts can trigger additional limits.
5. If Supabase logs show that the provider accepted the message, check the provider's email activity/events for delivered, bounced, suppressed or rejected status. Then check Spam/Junk and the recipient mailbox rules.
6. If the provider reports SPF/DKIM/authentication failure, fix the DNS records at the authoritative DNS provider and wait for verification.
7. Never put SMTP credentials, a Resend API key, or a Supabase service-role key in `assets/js/config.js`, browser code, GitHub commits or public issue comments.

## Important

Changing the HTML template alone does not configure email delivery. SMTP is a project-level Supabase setting and must be enabled in the Supabase Dashboard (or configured securely through the Supabase Management API). No repository commit can switch it on without the project's authorized SMTP credentials.
