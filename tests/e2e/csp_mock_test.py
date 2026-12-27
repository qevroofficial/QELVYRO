# Serve the site with its real Content-Security-Policy and fail on any blocked resource.
import os, sys, re
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8787'))
CSP = re.search(r'Content-Security-Policy: (.*)', open('_headers').read()).group(1).replace('https://*.supabase.co', 'https://mock.supabase.co')
def with_csp(route):
    r = route.fetch(); route.fulfill(response=r, headers={**r.headers, 'content-security-policy': CSP})
with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(service_workers='block'); ctx.route('http://127.0.0.1:8787/**', with_csp); ctx.route('https://mock.supabase.co/**', handle)
    ctx.add_init_script('document.addEventListener("securitypolicyviolation", e => console.log("CSPV " + e.violatedDirective + " " + e.blockedURI))')
    pg = ctx.new_page(); bad = []
    pg.on('console', lambda m: bad.append((pg.url[-30:], m.text[:90])) if m.text.startswith('CSPV') else None)
    for f in 'index pricing security privacy terms auth check'.split():
        pg.goto(f'http://127.0.0.1:8787/{f}.html'); pg.wait_for_timeout(600)
    pg.evaluate('s => localStorage.setItem("qv-auth", s)', json.dumps(session))
    for u in ['workspaces.html', 'team.html?org=' + ORG, 'billing.html?org=' + ORG, 'admin/index.html', 'admin/mfa.html', 'app/index.html?org=' + ORG]:
        pg.goto('http://127.0.0.1:8787/' + u); pg.wait_for_timeout(1200)
    print('policy violations:', len(bad), bad[:5]); sys.exit(1 if bad else 0)
