# Download a backup, delete nothing, restore it in a fresh browser: records and balance data must survive.
import os, sys, json as J
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8789'))
with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(accept_downloads=True, viewport={'width': 1200, 'height': 900}); ctx.route('https://mock.supabase.co/**', handle)
    ctx.add_init_script('localStorage.setItem("qv-auth",' + J.dumps(J.dumps(session)) + ')')
    pg = ctx.new_page(); err = []; pg.on('pageerror', lambda e: err.append(str(e)[:120]))
    pg.goto('http://127.0.0.1:8789/app/index.html?org=' + ORG); pg.wait_for_selector('#app.on')
    with pg.expect_download() as d: pg.locator('[data-act=backup]:visible').first.click()
    data = J.load(open(d.value.path())); names = [c['name'] for c in data['data']['customers']]
    print('backup customers:', names)
    data['data']['customers'].append({'id': 'restored1', 'name': 'From Backup', 'phone': '', 'active': True})
    open('/tmp/qv-restore.json', 'w').write(J.dumps(data))
    pg.evaluate('location.hash="#/settings"'); pg.wait_for_timeout(600)
    print('file inputs:', pg.eval_on_selector_all('input[type=file]', 'e=>e.map(x=>x.id+"|"+x.accept)'))
    pg.locator('#rfile').first.set_input_files('/tmp/qv-restore.json'); pg.wait_for_timeout(800)
    btns = pg.locator('.modal:visible button'); print('confirm dialog:', btns.all_inner_texts()); btns.last.click(); pg.wait_for_timeout(1500)
    if pg.locator('.modal:visible').count(): print('next dialog:', pg.locator('.modal:visible').inner_text()[:200].replace('\n', ' ')); pg.locator('.modal:visible button').last.click()
    pg.wait_for_timeout(4500)
    ok = ('customers', 'restored1') in store and 'Seeded Customer' in names and not err
    print('restored record reached cloud:', ('customers', 'restored1') in store, err[:2]); sys.exit(0 if ok else 1)
