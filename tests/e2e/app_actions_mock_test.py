# Edit, delete, receive payment, stock in and CSV export must change the (mock) cloud data correctly.
import os, sys, re
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8785'))
put('customers', 'c1', {'id': 'c1', 'name': 'Old Name', 'phone': '', 'active': True})
put('items', 'i1', {'id': 'i1', 'name': 'Widget', 'price': 10000, 'cost': 5000, 'track': True, 'trackStock': True, 'active': True, 'unit': 'pc'})
put('expenses', 'e1', {'id': 'e1', 'date': '2026-12-20', 'amount': 5000, 'category': 'Rent', 'note': 'x'})
put('invoices', 'v1', {'id': 'v1', 'no': 'INV-1', 'customerId': 'c1', 'date': '2026-12-01', 'status': 'final', 'lines': [{'name': 'Widget', 'qty': 1000, 'price': 100000, 'cost': 0, 'disc': 0}], 'discType': 'amt', 'discVal': 0, 'taxBp': 0})
res = {}
with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(accept_downloads=True, viewport={'width': 1200, 'height': 900}); ctx.route('https://mock.supabase.co/**', handle)
    ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(session)) + ')')
    pg = ctx.new_page(); err = []; pg.on('pageerror', lambda e: err.append(str(e)[:120]))
    pg.goto('http://127.0.0.1:8785/app/index.html?org=' + ORG); pg.wait_for_selector('#app.on')
    def go(r): pg.evaluate('r => location.hash = "#/" + r', r); pg.wait_for_timeout(500)
    def click(act): pg.locator(f'[data-act="{act}"]:visible').last.click(); pg.wait_for_timeout(500)
    def num(v): pg.locator('.modal:visible input[inputmode=decimal]').first.fill(v)
    def step(name, fn, check):
        try:
            fn(); pg.wait_for_timeout(4200); res[name] = bool(check())
        except Exception as e:
            res[name] = False; print(name, str(e)[:150])
        print(name, 'ok' if res[name] else 'FAILED: ' + pg.inner_text('body')[-200:].replace('\n', ' '))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    def edit(): go('customer/c1'); click('cust-edit'); pg.locator('.modal:visible input').first.fill('New Name'); click('cust-save')
    step('edit customer', edit, lambda: store[('customers', 'c1')]['data']['name'] == 'New Name')
    def recv(): go('customer/c1'); click('pay'); num('400'); click('pay-save')
    step('receive payment', recv, lambda: any(k[0] == 'payments' and v['data']['amount'] == 40000 for k, v in store.items()))
    def stock(): go('item/i1'); click('stock-in'); num('7'); pg.locator('.modal:visible button').last.click()
    step('stock in', stock, lambda: any(k[0] == 'stockMoves' for k in store))
    def delete():
        go('expenses'); click('exp-edit'); click('exp-del'); pg.locator('.modal:visible button').last.click()
    step('delete expense', delete, lambda: store[('expenses', 'e1')]['deleted'])
    def csv():
        go('reports')
        with pg.expect_download(timeout=8000) as d: pg.locator('[data-act="rep-csv"]:visible').first.click()
        res['file'] = open(d.value.path(), encoding='utf-8-sig').read()[:80]
    step('CSV export', csv, lambda: ',' in res.get('file', ''))
    print('page errors', err[:3])
sys.exit(0 if all(res.values()) and not err else 1)
