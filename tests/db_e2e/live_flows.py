"""Two browser sessions on one database: a change made by the admin must reach the other session.

Delivery here uses the missed-event catch-up (triggered by the browser's "online" event) over the
test bridge. The Supabase Realtime websocket itself is NOT exercised: verify that on a real project."""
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
shim.MFA_USERS.add(OWNER[0])
shim.rpc(OWNER[0], 'platform_owner_start_session', {})
ORG = shim.rpc(CUST[0], 'create_organization', {'p_name': 'Live Shop'})
BASE = shim.serve()
RESULTS = []


def check(name, cond):
    RESULTS.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name, flush=True)


def until(page, fn, ms=9000):
    for _ in range(ms // 250):
        try:
            if fn(): return True
        except Exception:
            pass
        page.wait_for_timeout(250)
    return False


with sync_playwright() as p:
    browser = p.chromium.launch()

    def session(who, path):
        ctx = browser.new_context()
        ctx.route('https://mock.supabase.co/**', shim.handle)
        if who:
            if who[0] in shim.MFA_USERS: shim.rpc(who[0], 'platform_owner_start_session', {})
            ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(shim.session(*who))) + ')')
        pg = ctx.new_page(); pg.goto(BASE + path); pg.wait_for_timeout(1500)
        pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(1500)   # record the current position
        return pg

    def nudge(pg):
        pg.evaluate("window.dispatchEvent(new Event('online'))")

    pricing = session(None, 'pricing.html')
    home = session(None, 'index.html')
    app = session(CUST, f'app/index.html?org={ORG}')
    admin2 = session(OWNER, 'admin/owner-control.html')
    admin3 = session(OWNER, 'admin/owner-control.html')
    admin3.fill('#reason', 'half typed note')

    shim.rpc(OWNER[0], 'admin_update_plan', {'p_id': 'starter-v2', 'p_name': 'Starter', 'p_max_members': 9, 'p_max_records': None, 'p_price_paisa': 333300, 'p_billing_days': 30, 'p_sort_order': 1, 'p_features': {}})
    nudge(pricing); check('pricing page in another session shows the new price', until(pricing, lambda: '3,333' in pricing.inner_text('body')))
    nudge(admin2); check('second admin session refreshes itself', until(admin2, lambda: '3,333' in admin2.inner_text('#plan-rows')))
    nudge(admin3); admin3.wait_for_timeout(3000)
    check('admin with unsaved typing is not reloaded', admin3.input_value('#reason') == 'half typed note')
    check('that admin is offered a Refresh button', admin3.is_visible('.qv-live-notice'))

    shim.rpc(OWNER[0], 'admin_save_brand_config', {'p_config': {'product_name': 'QELVYRO', 'primary': '#117755', 'primary_dark': '#003322', 'font': 'inter', 'radius': 'standard', 'theme_default': 'system', 'logo_light': 'assets/img/logo-mark.svg', 'logo_dark': 'assets/img/logo-mark-dark.svg'}})
    nudge(home); check('visitor homepage picks up the new brand colour', until(home, lambda: home.evaluate("document.documentElement.style.getPropertyValue('--qv-vio')").lower() == '#117755'))

    check('workspace app is open', until(app, lambda: app.evaluate('!!window.QV')))
    shim.rpc(OWNER[0], 'admin_set_org_status', {'p_org': ORG, 'p_status': 'suspended', 'p_reason': 'live test'})
    nudge(app); check('open workspace switches to the suspended screen', until(app, lambda: 'workspace suspended' in app.inner_text('body').lower(), 12000))
    app.wait_for_timeout(1000); nudge(app); app.wait_for_timeout(1500)   # the blocked screen records its position too
    shim.rpc(OWNER[0], 'admin_set_org_status', {'p_org': ORG, 'p_status': 'active', 'p_reason': 'live test'})
    nudge(app)
    check('workspace comes back after reactivation', until(app, lambda: app.evaluate('!!window.QV'), 12000))
    browser.close()

shim.psql(f'drop database if exists {shim.DB};', 'postgres')
print(f'live update flows: {sum(RESULTS)} passed, {len(RESULTS) - sum(RESULTS)} failed')
sys.exit(0 if all(RESULTS) else 1)
