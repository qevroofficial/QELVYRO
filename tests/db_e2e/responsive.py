"""Every page at ten widths, light and dark: horizontal overflow, page errors, screenshots.
Usage: python3 tests/db_e2e/responsive.py [screenshot-folder]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shim
from shim import one, lit
from playwright.sync_api import sync_playwright

SHOTS = sys.argv[1] if len(sys.argv) > 1 else '/tmp/qv_shots'
os.makedirs(SHOTS, exist_ok=True)
OWNER, CUST = ('a0000000-0000-0000-0000-000000000001', 'owner@test.local'), ('c0000000-0000-0000-0000-000000000002', 'a.very.long.customer.address@example-business.test')
shim.fresh()
for uid, mail in (OWNER, CUST):
    one(f"insert into auth.users(id,email) values({lit(uid)},{lit(mail)});")
one(f"insert into public.platform_admins(user_id) values({lit(OWNER[0])});")
shim.MFA_USERS.add(OWNER[0])
shim.rpc(OWNER[0], 'platform_owner_start_session', {})
ORG = shim.rpc(CUST[0], 'create_organization', {'p_name': 'Sample Traders and Wholesale Suppliers'})
rows = [{'c': 'meta', 'id': 'settings', 'data': {'id': 'settings', 'setupDone': True, 'bizType': 'shop', 'bizName': 'Sample Traders', 'currency': 'PKR', 'schemaVersion': 3}, 'ts': 1},
        {'c': 'customers', 'id': 'c1', 'data': {'id': 'c1', 'name': 'Sample customer with a fairly long name', 'phone': '0300 0000000', 'active': True}, 'ts': 1},
        {'c': 'items', 'id': 'i1', 'data': {'id': 'i1', 'name': 'Sample item', 'price': 1250, 'stock': 10, 'active': True}, 'ts': 1}]
shim.rpc(CUST[0], 'push_records', {'p_org': ORG, 'p_rows': rows})
shim.rpc(OWNER[0], 'admin_save_manual_payment_instructions', {'p_enabled': True, 'p_receiver_name': 'Test Receiver', 'p_sadapay': '', 'p_jazzcash': '03000000000', 'p_easypaisa': ''})
order = shim.rpc(CUST[0], 'create_plan_order', {'p_org': ORG, 'p_plan': 'starter-v2'})[0]
shim.rpc(CUST[0], 'submit_manual_payment', {'p_order_id': order['order_id'], 'p_method': 'jazzcash', 'p_sender_name': 'Sample Sender', 'p_transaction_ref': 'SAMPLE000123456789'})
BASE = shim.serve()

PUBLIC = ['index.html', 'features.html', 'pricing.html', 'about.html', 'security.html', 'privacy.html', 'terms.html', '404.html', 'auth.html', 'cms-page.html?slug=none', 'check.html']
USER = ['workspaces.html', f'team.html?org={ORG}', f'billing.html?org={ORG}']
APP = ['home', 'bills', 'bill', 'customers', 'customer', 'items', 'item', 'quotes', 'quote', 'expenses', 'reports', 'more', 'appts', 'projects', 'cases', 'case', 'bill-edit', 'quote-edit', 'settings', 'about', 'install', 'files', 'cloud']
ADMIN = ['admin/' + n + '.html' for n in ['login', 'index', 'mfa', 'owner-control', 'owner-plans', 'owner-billing', 'owner-analytics', 'owner-support', 'owner-brand', 'owner-cms', 'owner-content', 'owner-email', 'owner-features', 'owner-roles', 'owner-manual-payments']]
WIDTHS = [320, 360, 375, 390, 430, 600, 768, 1024, 1280, 1440, 1920]
SCREENSHOT_WIDTHS = {320, 360, 390, 768, 1280}
overflow, errors, measured, low = [], [], 0, {}
CON = '''()=>{const P=c=>(c.match(/[\\d.]+/g)||[]).map((v,i)=>c.startsWith('color(')&&i<3?v*255:Number(v)),L=c=>{const a=c.slice(0,3).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};const o={};
for(const e of document.querySelectorAll('body *')){if(![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())||!e.offsetParent)continue;let b=e,bg,img=false;while(b){const s=getComputedStyle(b);if(s.backgroundImage!='none')img=true;const c=P(s.backgroundColor);if(c.length&&(c[3]??1)>.9){bg=c;break}b=b.parentElement}
if(!bg||img)continue;const s=getComputedStyle(e),a=L(P(s.color)),z=L(bg),r=(Math.max(a,z)+.05)/(Math.min(a,z)+.05);if(r<(parseFloat(s.fontSize)>=24?3:4.5))o[e.parentElement.outerHTML.slice(0,90)+' '+s.color+' on '+bg.slice(0,3)]=r.toFixed(2)}return Object.entries(o)}'''

WIDEST = """() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1)
  .slice(0, 3).map(e => e.tagName + '#' + e.id + '.' + e.className)"""

with sync_playwright() as p:
    browser = p.chromium.launch()
    for scheme in ('light', 'dark'):
        groups = [(None, PUBLIC, None), (CUST, USER, None), (CUST, [f'app/index.html?org={ORG}'], APP), (OWNER, ADMIN, None)]
        for who, pages, routes in groups:
            ctx = browser.new_context(color_scheme=scheme, viewport={'width': 1280, 'height': 860}, reduced_motion='reduce', service_workers='block')
            ctx.route('https://mock.supabase.co/**', shim.handle)
            if who: ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(shim.session(*who))) + ')')
            pg = ctx.new_page(); current = ['']
            pg.on('pageerror', lambda e: errors.append((current[0], str(e))))
            for path in pages:
                pg.set_viewport_size({'width': 1280, 'height': 860}); current[0] = path
                pg.goto(BASE + path); pg.wait_for_timeout(1300)
                if routes:
                    pg.wait_for_selector('#app.on', timeout=15000)   # fails loudly if the app never opens
                    pg.wait_for_timeout(1500)
                for route in (routes or [None]):
                    if route:
                        pg.evaluate('r => location.hash = "#/" + r', route); pg.wait_for_timeout(350); current[0] = 'app#' + route
                    name = current[0].split('?')[0].replace('/', '_').replace('.html', '').replace('#', '_')
                    if path == 'admin/index.html' and route is None:
                        pg.set_viewport_size({'width': 320, 'height': 860})
                        pg.wait_for_timeout(200)
                        toggle = pg.locator('.adm-menu-toggle')
                        toggle.click()
                        opened = pg.evaluate("document.body.classList.contains('admin-nav-open') && document.querySelector('.side').getAttribute('aria-hidden') === 'false' && document.activeElement.closest('.side') !== null")
                        pg.keyboard.press('Escape')
                        escaped = pg.evaluate("!document.body.classList.contains('admin-nav-open') && document.activeElement.classList.contains('adm-menu-toggle') && document.querySelector('.side').inert")
                        toggle.click()
                        pg.locator('.adm-nav-backdrop').click(position={'x': 310, 'y': 20})
                        backdrop_closed = pg.evaluate("!document.body.classList.contains('admin-nav-open')")
                        toggle.click()
                        pg.locator('.side a[href="owner-control.html"]').click()
                        pg.wait_for_url('**/admin/owner-control.html')
                        route_closed = pg.evaluate("!document.body.classList.contains('admin-nav-open')")
                        errors.extend([] if opened and escaped and backdrop_closed and route_closed else [('admin/index.html navigation', f'open={opened}, escape={escaped}, backdrop={backdrop_closed}, route={route_closed}')])
                        pg.goto(BASE + path); pg.wait_for_timeout(1300)
                    for w in WIDTHS:
                        pg.set_viewport_size({'width': w, 'height': 860}); pg.wait_for_timeout(90)
                        if path == 'pricing.html':
                            pricing_layout = pg.evaluate("""() => ({
                              comparison: getComputedStyle(document.querySelector('.p-table')).display,
                              plans: [...document.querySelectorAll('#plans .qv-plan')].filter(e => getComputedStyle(e).display !== 'none').length
                            })""")
                            if w <= 640 and (pricing_layout['comparison'] != 'none' or not pricing_layout['plans']):
                                errors.append((path, f'{w}px should use the visible plan cards instead of the wide comparison matrix: {pricing_layout}'))
                            if w > 640 and pricing_layout['comparison'] == 'none':
                                errors.append((path, f'{w}px should retain the comparison table'))
                        extra = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); measured += 1
                        if extra > 0: overflow.append((scheme, current[0].split('?')[0], w, extra, pg.evaluate(WIDEST)))
                        if w == 1280:   # text contrast on the desktop layout (text over gradients is skipped)
                            for k, v in pg.evaluate(CON): low.setdefault((scheme, current[0].split('?')[0], k), v)
                        visual_page = path in ('pricing.html', 'admin/index.html') or current[0] in ('app#home', 'app#bills')
                        if w in SCREENSHOT_WIDTHS and visual_page: pg.screenshot(path=f'{SHOTS}/{name}--{w}--{scheme}.png')
            ctx.close()
    browser.close()

shim.psql(f'drop database if exists {shim.DB};', 'postgres')
print(f'{measured} page/width/theme combinations, {len(overflow)} with horizontal overflow, {len(errors)} page errors')
for o in overflow[:40]: print('OVERFLOW', o)
for e in sorted(set(errors))[:10]: print('ERROR', e)
print(f'{len(low)} low-contrast text styles at 1280px')
for k, v in list(low.items()): print('CONTRAST', v, k[0], k[1], k[2][-150:])
sys.exit(1 if overflow or errors or low else 0)
