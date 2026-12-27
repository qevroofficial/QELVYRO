"""Website text editor: save in admin, see it on the public page, permissions. Local PostgreSQL only."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shim
from shim import one, lit
from playwright.sync_api import sync_playwright

OWNER, CUST = ('a0000000-0000-0000-0000-000000000001', 'owner@test.local'), ('c0000000-0000-0000-0000-000000000002', 'customer@test.local')
shim.fresh()
for uid, mail in (OWNER, CUST):
    one(f"insert into auth.users(id,email) values({lit(uid)},{lit(mail)});")
one(f"insert into public.platform_admins(user_id) values({lit(OWNER[0])});")
BASE = shim.serve()
R, ERR = [], []
PAGES = ['index', 'features', 'pricing', 'about', 'security', 'privacy', 'terms', '404']


def check(n, c, d=''):
    R.append(c); print(('PASS ' if c else 'FAIL ') + n + ('' if c else f'  [{d}]'))


with sync_playwright() as p:
    b = p.chromium.launch()

    def open_as(who, path, width=1280):
        ctx = b.new_context(viewport={'width': width, 'height': 900})
        ctx.route('https://mock.supabase.co/**', shim.handle)
        if who: ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(shim.session(*who))) + ')')
        pg = ctx.new_page(); pg.set_default_timeout(8000)
        pg.on('dialog', lambda d: d.accept())
        pg.on('pageerror', lambda e: ERR.append((path, str(e))))
        pg.goto(BASE + path); pg.wait_for_timeout(1000)
        return pg

    a = open_as(OWNER, 'admin/owner-content.html')
    check('editor opens on the home page with its fields', a.input_value('#page') == 'index' and a.locator('#fields textarea').count() > 10)
    for page in PAGES:
        a.select_option('#page', page); a.wait_for_timeout(700)
        check(f'editor lists fields for {page}', a.locator('#fields textarea').count() > 10, a.locator('#fields textarea').count())
    a.select_option('#page', 'index'); a.wait_for_timeout(700)
    h = a.locator('#fields label', has_text='Text: Know your numbers.').locator('textarea').first
    lead = a.locator('#fields label', has_text='Text: Billing, udhaar, stock and profit').locator('textarea').first
    nav = a.locator('#fields label', has_text='Text: Sign in').locator('textarea').first
    link = a.locator('#fields label', has_text='Link: See plans').locator('textarea').first
    h.fill('Apna hisaab jaanein.'); lead.fill('<img src=x onerror="window.pwned=1">'); nav.fill('Login karein'); link.fill('about.html')
    a.click('#form [type=submit]'); a.wait_for_timeout(1000)
    check('save reports success', 'Saved 4' in a.inner_text('#status'), a.inner_text('#status'))
    check('database holds the values', one("select count(*) from public.site_content") == '4')
    v = open_as(None, 'index.html')
    body = v.inner_text('body')
    check('visitor sees new heading', 'Apna hisaab jaanein.' in body)
    check('markup is shown as text, not run', '<img src=x' in body and v.evaluate('window.pwned') is None)
    check('link changed', v.locator('a[href="about.html"]').count() >= 2)
    v2 = open_as(None, 'about.html')
    check('header edit appears on another page', 'Login karein' in v2.inner_text('header'), v2.inner_text('header'))
    link.fill('javascript:alert(1)'); a.click('#form [type=submit]'); a.wait_for_timeout(500)
    check('unsafe link refused by the editor', 'must start with' in a.inner_text('#status'))
    link.fill('about.html')
    h.locator('xpath=ancestor::div[1]').get_by_role('button', name='Original').click(); a.click('#form [type=submit]'); a.wait_for_timeout(900)
    v.reload(); v.wait_for_timeout(1000)
    check('Original restores the built-in heading', 'Know your numbers.' in v.inner_text('body'))
    for who, label in ((CUST[0], 'customer'), (None, 'visitor')):
        try:
            shim.rpc(who, 'platform_save_site_content', {'p_page': 'index', 'p_changes': {'p_0123456789': 'x'}}); check(label + ' cannot save', False)
        except shim.DbError as e:
            check(label + ' cannot save', e.code == '42501', e.code + e.message)
    c = open_as(CUST, 'admin/owner-content.html')
    check('customer sees no editor', not c.locator('#editor').is_visible())
    m = open_as(OWNER, 'admin/owner-content.html', 320)
    check('editor fits a 320px screen', m.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    m.wait_for_timeout(1500); m.screenshot(path='/tmp/content_320.png')
    b.close()
check('no page errors', not ERR, ERR[:3])
print(f'{sum(R)} passed, {len(R) - sum(R)} failed')
sys.exit(0 if all(R) else 1)
