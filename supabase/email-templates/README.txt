QELVYRO — PREMIUM SUPABASE AUTH EMAIL TEMPLATES

Files:
- confirm-signup.html
- reset-password.html
- magic-link.html
- change-email.html

Installation:
1. Open Supabase Dashboard for the QELVYRO project.
2. Go to Authentication -> Email Templates.
3. Open the matching template type.
4. Copy the complete contents of the matching HTML file into its Message/Body field.
5. Save, then send a real test email for each flow.

Important:
- The Supabase placeholder {{ .Token }} is intentionally preserved.
- These are email-safe table layouts with inline critical styles.
- CSS animations are progressive enhancement. Many email clients strip or ignore animation;
  the layout remains complete without animation.
- Test on Gmail web/mobile and Outlook. At minimum, check a 320px-wide mobile viewport.
- Do not replace {{ .Token }} with a hard-coded code.

For required SMTP provider setup, Supabase Dashboard configuration, OTP flow mapping and delivery troubleshooting, see ../docs/AUTH_EMAIL_DELIVERY_SETUP.md.
