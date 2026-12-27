# Balance = lines - discount + tax - payments; cancelled bills and void payments are ignored.
import os, sys, re
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8793'))
line = {'itemId': None, 'name': 'Widget', 'qty': 2000, 'price': 100000, 'cost': 50000, 'disc': 0}
def inv(i, status): return {'id': i, 'no': i, 'customerId': 'c1', 'date': '2026-12-01', 'status': status, 'lines': [line], 'discType': 'pct', 'discVal': 1000, 'taxBp': 500}
put('customers', 'c1', {'id': 'c1', 'name': 'Balance Person', 'phone': ''})
put('invoices', 'i1', inv('i1', 'final')); put('invoices', 'i2', inv('i2', 'cancelled'))
for pid, amt, void in (('p1', 89000, False), ('p2', 50000, True)):
    put('payments', pid, {'id': pid, 'customerId': 'c1', 'date': '2026-12-02', 'amount': amt, 'void': void, 'allocs': [{'invoiceId': 'i1', 'amount': amt}]})
with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(); ctx.route('https://mock.supabase.co/**', handle)
    ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(session)) + ')')
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8793/app/index.html?org=' + ORG); pg.wait_for_selector('#app.on', timeout=15000)
    pg.evaluate('location.hash="#/customers"'); pg.wait_for_timeout(1200)
    text = pg.inner_text('#app'); shown = re.findall(r'Rs[\s\xa0]*[\d,.]+', text); print(shown)
    # total 1890.00 (minor units 189000) less 890.00 paid
    ok = any(x.replace('\xa0', ' ').replace(',', '').split()[-1] in ('1000', '1000.00') for x in shown)
    print('balance correct:', ok); sys.exit(0 if ok else 1)
