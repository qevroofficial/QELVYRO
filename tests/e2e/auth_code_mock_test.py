# Sign-up, sign-in code and reset must use a typed code; the Google button must start OAuth.
import os, sys
src = open('tests/e2e/pages_smoke_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8792', '8784'))
calls = []
def auth(route):
    u = route.request.url; calls.append((u.split('/auth/v1/')[1], route.request.post_data or ''))
    if '/authorize' in u: return route.fulfill(status=200, body='google')
    body = session if '/verify' in u else session['user'] if '/signup' in u or '/user' in u else {}
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for mode, verify_type in (('signup', 'signup'), ('otp', 'email'), ('forgot', 'recovery')):
        ctx = b.new_context(); ctx.route('https://mock.supabase.co/**', handle); ctx.route('https://mock.supabase.co/auth/v1/**', auth)
        pg = ctx.new_page(); pg.goto('http://127.0.0.1:8784/auth.html?mode=' + mode); calls.clear()
        pg.fill('#em', 'a@b.co')
        if mode == 'signup': pg.fill('#pw', 'password123')
        pg.click('#go'); pg.wait_for_selector('#cd', state='visible', timeout=8000); pg.fill('#cd', '123456'); pg.click('#go'); pg.wait_for_timeout(1200)
        sent = any('verify' in u and f'"{verify_type}"' in d for u, d in calls)
        res[mode] = sent and (pg.inner_text('#ttl') == 'Choose a new password' if mode == 'forgot' else 'auth.html' not in pg.url)
        ctx.close()
    ctx = b.new_context(); ctx.route('https://mock.supabase.co/auth/v1/**', auth)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8784/auth.html'); calls.clear(); pg.click('#goog'); pg.wait_for_timeout(1500)
    res['google'] = any('authorize' in u and 'provider=google' in u for u, d in calls)
    pg.goto('http://127.0.0.1:8784/auth.html'); pg.set_viewport_size({'width': 390, 'height': 780}); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/auth.png')
print(res); sys.exit(0 if all(res.values()) else 1)
