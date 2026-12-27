# Every route and every first-level dialog, for all business types, must run without script errors.
import os, sys
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8794'))
ROUTES = 'home bills bill customers items item quotes quote expenses reports settings appts projects cases files cloud install about more'.split()
with sync_playwright() as p:
    b = p.chromium.launch(); errors = []; where = ['boot']; checked = 0; dialogs = 0; blank = []
    types = 'shop freelancer restaurant clinic tutor home services ecom wholesale agency salon lab law other custom'.split()
    for t in types:
        put('meta', 'settings', {'id': 'settings', 'setupDone': True, 'bizType': t, 'bizName': 'Seeded Co', 'currency': 'PKR', 'schemaVersion': 3, 'brand': '#8B5CF6'})
        ctx = b.new_context(viewport={'width': 390, 'height': 800}); ctx.route('https://mock.supabase.co/**', handle)
        ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(session)) + ')')
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append((where[0], str(e)[:160])))
        where[0] = t + ' boot'
        pg.goto('http://127.0.0.1:8794/app/index.html?org=' + ORG); pg.wait_for_selector('#app.on', timeout=15000)
        for r in ROUTES:
            where[0] = t + ' #' + r
            pg.evaluate('r => { if (window.closeAllModals) closeAllModals(); location.hash = "#/" + r }', r); pg.wait_for_timeout(60); checked += 1
            if len(pg.inner_text('body').strip()) < 20: blank.append(where[0])
            for a in pg.eval_on_selector_all('[data-act]', 'els => [...new Set(els.filter(e => e.offsetParent && /new|add|recv|statement/.test(e.dataset.act)).map(e => e.dataset.act))]'):
                where[0] = t + ' #' + r + ' ' + a
                pg.evaluate('a => { const e = [...document.querySelectorAll("[data-act=\\"" + a + "\\"]")].find(x => x.offsetParent); if (e) e.click() }', a); pg.wait_for_timeout(60); dialogs += 1
                pg.evaluate('r => { if (window.closeAllModals) closeAllModals(); location.hash = "#/" + r }', r); pg.wait_for_timeout(40)
        ctx.close()
    print('screens', checked, 'actions', dialogs, 'blank', blank[:6]); print('errors', len(errors), errors[:8])
    sys.exit(1 if errors or blank else 0)
