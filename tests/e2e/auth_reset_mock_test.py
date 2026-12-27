# A password-reset link must show the new-password form, even when a session already exists.
import os, sys
src = open('tests/e2e/pages_smoke_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8792', '8795'))
with sync_playwright() as p:
    pg = p.chromium.launch().new_page(); pg.route('https://mock.supabase.co/**', handle)
    pg.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(session)) + ')')
    pg.goto('http://127.0.0.1:8795/auth.html?mode=reset'); pg.wait_for_timeout(1500)
    ok = 'auth.html' in pg.url and pg.inner_text('#ttl') == 'Choose a new password'
    print('reset form shown:', ok); sys.exit(0 if ok else 1)
