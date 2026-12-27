# Script payloads in synced record fields must never run or create elements.
import os, sys
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8788'))
X = '"\'><img src=x onerror=window.__x=1>'
put('meta', 'settings', {'id': 'settings', 'setupDone': True, 'bizType': 'shop', 'bizName': X, 'ownerName': X, 'address': X, 'footer': X, 'phone': X, 'currency': 'PKR', 'schemaVersion': 3, 'brand': X})
rec = {'name': X, 'title': X, 'phone': X, 'email': X, 'note': X, 'notes': X, 'address': X, 'category': X, 'unit': X, 'status': X, 'method': X, 'no': X, 'date': '2026-12-22', 'time': X, 'amount': 100, 'price': 100, 'cost': 1, 'active': True, 'customerId': 'x1', 'customerName': X, 'lines': [{'name': X, 'qty': 1000, 'price': 100, 'cost': 1, 'disc': 0, 'unit': X}]}
for c in 'customers items invoices quotations payments expenses appointments projects cases'.split():
    put(c, 'x1', dict(rec, id='x1'))
with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(viewport={'width': 1200, 'height': 900}); ctx.route('https://mock.supabase.co/**', handle)
    ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(session)) + ')')
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8788/app/index.html?org=' + ORG); pg.wait_for_selector('#app.on')
    bad = []; seen = 0
    for r in 'home bills bill/x1 customers customer/x1 items item/x1 quotes quote/x1 expenses reports settings appts projects cases more'.split():
        pg.evaluate('r => location.hash = "#/" + r', r); pg.wait_for_timeout(350); seen += 'onerror' in pg.inner_text('body')
        if pg.evaluate('!!window.__x || !!document.querySelector("img[src=x]")'): bad.append(r)
    print('screens showing payload as text:', seen, 'injected on:', bad); sys.exit(1 if bad or not seen else 0)
