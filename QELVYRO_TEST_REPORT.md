# Test report (Phases 10 and 11)
`npm test`: static checks, 3 unit tests and 12 browser scripts all passed (mock Supabase, Chromium only). Some older scripts only print results, so a pass means they finished.
Accessibility script: 11 workspace routes, light and dark, 320 px: no sideways scroll, unnamed controls or measured low contrast (text over gradients excluded); Escape closed the add-customer dialog.
Not verified: SQL and RLS, live Supabase sign-in and email, JazzCash sandbox, other browsers, real phones, screen reader, full keyboard journeys, other edit and delete flows, stock adjustment, printing, report figures, load and large data.

## Added later
`tests/e2e/app_actions_mock_test.py`: edit customer, receive payment, stock in, delete expense and one report CSV export passed (mock). The app code was not changed, so the rest of the suite was not rerun.
