"""Every admin control, clicked in Chromium, checked in PostgreSQL. See shim.py for what is NOT covered.
Usage: python3 tests/db_e2e/admin_flows.py   (needs a local PostgreSQL; creates and drops its own database)"""
import json, os, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shim
from shim import one, lit
from playwright.sync_api import sync_playwright

OWNER, CUST, STAFF = ('a0000000-0000-0000-0000-000000000001', 'owner@test.local'), ('c0000000-0000-0000-0000-000000000002', 'customer@test.local'), ('50000000-0000-0000-0000-000000000003', 'staff@test.local')
shim.fresh()
for uid, mail in (OWNER, CUST, STAFF):
    one(f"insert into auth.users(id,email) values({lit(uid)},{lit(mail)});")
one(f"insert into public.platform_admins(user_id) values({lit(OWNER[0])});")
ORG = shim.rpc(CUST[0], 'create_organization', {'p_name': 'Customer Shop'})
BASE = shim.serve()
RESULTS, PAGE_ERRORS = [], []


def check(name, cond, detail=''):
    RESULTS.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f'  [{detail}]'), flush=True)


def until(page, fn, ms=6000):
    for _ in range(ms // 200):
        try:
            if fn(): return True
        except Exception:
            pass
        page.wait_for_timeout(200)
    return False


with sync_playwright() as p:
    browser = p.chromium.launch()

    def open_as(who, path, answers=None, width=1280):
        ctx = browser.new_context(viewport={'width': width, 'height': 900})
        ctx.route('https://mock.supabase.co/**', shim.handle)
        if who: ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(shim.session(*who))) + ')')
        pg = ctx.new_page(); pg.set_default_timeout(6000)
        pg.answers = list(answers or [])
        pg.on('dialog', lambda d: d.accept(pg.answers.pop(0) if d.type == 'prompt' and pg.answers else ''))
        pg.on('pageerror', lambda e: PAGE_ERRORS.append((path, str(e))))
        pg.goto(BASE + path); pg.wait_for_timeout(900)
        return pg

    def area(name, fn):
        try:
            fn()
        except Exception as e:
            check(name + ': flow completed', False, str(e).split('\n')[0][:200])

    # ---------- access control: a signed-in customer on every admin page ----------
    def access():
        for page in ['index', 'owner-control', 'owner-plans', 'owner-billing', 'owner-analytics', 'owner-support', 'owner-brand', 'owner-cms', 'owner-email', 'owner-features', 'owner-roles', 'owner-manual-payments']:
            pg = open_as(CUST, f'admin/{page}.html')
            body = pg.inner_text('body')
            visible = pg.evaluate("['app','content','panel','workspace','form'].some(i=>{const e=document.getElementById(i);return !!e&&!e.hidden&&e.offsetParent!==null})")
            check(f'customer is refused on admin/{page}', not visible and any(w in body.lower() for w in ('denied', 'required', 'permission', 'not available', 'only')), body[:120])
            pg.context.close()
        for name, args in [('admin_overview', {}), ('admin_list_users', {'p_search': '', 'p_limit': 10, 'p_offset': 0}), ('admin_set_org_status', {'p_org': ORG, 'p_status': 'suspended', 'p_reason': 'test reason'}),
                           ('admin_update_plan', {'p_id': 'pro', 'p_name': 'x', 'p_max_members': 1, 'p_max_records': 1, 'p_price_paisa': 1, 'p_billing_days': 1, 'p_sort_order': 1, 'p_features': {}}),
                           ('admin_save_brand_config', {'p_config': {}}), ('platform_list_support_tickets', {'p_status': None, 'p_limit': 5}), ('platform_billing_summary', {}),
                           ('platform_set_role', {'p_user_id': CUST[0], 'p_role': 'admin', 'p_permissions': {}, 'p_reason': 'escalate please'}), ('platform_list_manual_payments', {'p_limit': 5})]:
            for who, label in ((CUST[0], 'customer'), (None, 'visitor')):
                try:
                    shim.rpc(who, name, args); check(f'{label} cannot call {name}', False, 'call succeeded')
                except shim.DbError as e:
                    check(f'{label} cannot call {name}', e.code in ('42501', '28000', '42883') or 'allowed' in e.message or 'denied' in e.message, e.code + ' ' + e.message)

    # ---------- control centre: trial policy, trial override, plan editor ----------
    def control():
        pg = open_as(OWNER, 'admin/owner-control.html')
        pg.fill('#duration', '10'); pg.fill('#reminders', '72,24'); pg.click('#save-trial')
        check('trial policy saved to database', until(pg, lambda: shim.rpc(OWNER[0], 'admin_get_trial_settings', {})['duration_days'] == 10))
        pg.reload(); check('trial policy persists after reload', until(pg, lambda: pg.input_value('#duration') == '10'))
        before = one(f'select ends_at from public.trial_claims where org_id={lit(ORG)};')
        pg.fill('#org-id', ORG); pg.select_option('#trial-action', 'extend'); pg.fill('#extend-days', '5'); pg.fill('#reason', 'support goodwill extension'); pg.click('#override-form [type=submit]')
        check('trial extension changes the end date', until(pg, lambda: one(f'select ends_at from public.trial_claims where org_id={lit(ORG)};') > before), before)
        ws = [e for e in one(f"select event_type from public.platform_change_events where org_id={lit(ORG)};").split('\n') if e]
        check('trial extension emits a workspace live event', ws, ws)
        pg.click('[data-edit="pro"]'); pg.wait_for_selector('#p-price'); pg.fill('#p-price', '2750'); pg.fill('#p-members', '12'); pg.click('#plan-editor [type=submit]')
        check('plan price and member limit saved', until(pg, lambda: one("select price_paisa||'/'||max_members from public.plans where id='pro';") == '275000/12'), one("select price_paisa||'/'||max_members from public.plans where id='pro';"))
        pg.reload(); check('new plan price shown after reload', until(pg, lambda: '2,750' in pg.inner_text('#plan-rows')))
        pg.fill('#org-id', ORG); pg.select_option('#trial-action', 'revoke'); pg.fill('#reason', 'abuse check revoke'); pg.click('#override-form [type=submit]')
        check('trial revoke removes access', until(pg, lambda: shim.rpc(CUST[0], 'org_trial_status', {'p_org': ORG})['has_access'] is False))
        pg.context.close()
        blocked = open_as(CUST, f'app/index.html?org={ORG}')
        check('revoked workspace is blocked in the app', until(blocked, lambda: 'trial has ended' in blocked.inner_text('body').lower()), blocked.inner_text('body')[:150])
        blocked.context.close()
        pub = open_as(None, 'pricing.html')
        check('public pricing page shows the new price', until(pub, lambda: '2,750' in pub.inner_text('body')), '')
        pub.context.close()

    # ---------- plan catalogue ----------
    def plans():
        pg = open_as(OWNER, 'admin/owner-plans.html')
        for sel, val in (('#id', 'team'), ('#name', 'Team'), ('#price', '900'), ('#days', '30'), ('#members', '5'), ('#records', '500'), ('#sort', '5')): pg.fill(sel, val)
        pg.click('#create [type=submit]')
        check('plan created', until(pg, lambda: one("select price_paisa from public.plans where id='team';") == '90000'), pg.inner_text('#error'))
        pg.answers = ['team-copy', 'Team copy']; pg.click('[data-dup="team"]')
        check('plan duplicated', until(pg, lambda: one("select count(*) from public.plans where id='team-copy';") == '1'))
        pg.answers = ['retiring this tier']; pg.click('[data-archive="team"]')
        check('plan archived', until(pg, lambda: one("select is_archived from public.plans where id='team';") == 't'))
        try:
            shim.rpc(CUST[0], 'create_plan_order', {'p_org': ORG, 'p_plan': 'team'}); check('archived plan cannot be ordered', False)
        except shim.DbError:
            check('archived plan cannot be ordered', True)
        pg.reload(); pg.wait_for_timeout(900); pg.answers = ['bringing it back']; pg.click('[data-archive="team"]')
        check('plan restored', until(pg, lambda: one("select is_archived from public.plans where id='team';") == 'f'))
        pg.context.close()

    def brand():
        pg = open_as(OWNER, 'admin/owner-brand.html')
        pg.fill('#name', 'QELVYRO Test'); pg.fill('#primary', '#aa2244'); pg.click('#form [type=submit]')
        check('brand settings saved', until(pg, lambda: shim.rpc(None, 'get_public_brand_config', {})['primary'].lower() == '#aa2244'), pg.inner_text('#status'))
        pg.reload(); check('brand settings persist after reload', until(pg, lambda: pg.input_value('#primary').lower() == '#aa2244'))
        pg.context.close()
        pub = open_as(None, 'index.html')
        check('public homepage applies the new brand colour', until(pub, lambda: pub.evaluate("document.documentElement.style.getPropertyValue('--qv-vio')").lower() == '#aa2244'))
        pub.context.close()

    def email():
        pg = open_as(OWNER, 'admin/owner-email.html')
        form = 'form[data-event="trial_ending"]'
        pg.fill(form + ' [name=subject]', 'Your trial ends soon (edited)'); pg.click(form + ' [type=submit]')
        check('email template saved', until(pg, lambda: one("select subject from public.platform_email_templates where event_type='trial_ending';") == 'Your trial ends soon (edited)'))
        pg.reload(); check('email template persists after reload', until(pg, lambda: pg.input_value(form + ' [name=subject]') == 'Your trial ends soon (edited)'))
        pg.context.close()

    def features():
        pg = open_as(OWNER, 'admin/owner-features.html')
        pg.click('#new'); pg.fill('#key', 'quotes.module'); pg.fill('#name', 'Quotes'); pg.fill('#category', 'product'); pg.click('#editor [type=submit]')
        check('feature created', until(pg, lambda: one("select count(*) from public.feature_registry where feature_key='quotes.module';") == '1'), pg.inner_text('#status'))
        pg.wait_for_timeout(500); pg.fill('#rule-collection', 'quotations'); pg.select_option('#rule-feature', 'quotes.module'); pg.click('#rule-form [type=submit]')
        check('feature gate saved', until(pg, lambda: one("select count(*) from public.platform_collection_feature_rules where collection='quotations';") == '1'), pg.inner_text('#status'))
        pg.click('#rules button:has-text("Remove gate")')
        check('feature gate removed', until(pg, lambda: one("select count(*) from public.platform_collection_feature_rules where collection='quotations';") == '0'), pg.inner_text('#status'))
        pg.context.close()

    def cms():
        pg = open_as(OWNER, 'admin/owner-cms.html')
        pg.fill('#slug', 'help-page'); pg.fill('#title', 'Help page'); pg.click('#save')
        check('draft saved', until(pg, lambda: one("select status from public.public_site_pages where slug='help-page';") == 'draft'), pg.inner_text('#message'))
        check('draft is private to visitors', shim.rpc(None, 'get_published_site_page', {'p_slug': 'help-page'}) is None)
        pg.click('#publish')
        check('page published', until(pg, lambda: shim.rpc(None, 'get_published_site_page', {'p_slug': 'help-page'}) is not None), pg.inner_text('#message'))
        pub = open_as(None, 'cms-page.html?slug=help-page')
        check('published page renders for a visitor', until(pub, lambda: 'Page heading' in pub.inner_text('body')), pub.inner_text('body')[:150])
        pub.context.close()
        pg.fill('#title', 'Unpublished edit'); pg.click('#save')
        until(pg, lambda: one("select title from public.public_site_pages where slug='help-page';") == 'Unpublished edit')
        check('draft edit does not change the public copy', shim.rpc(None, 'get_published_site_page', {'p_slug': 'help-page'})['title'] == 'Help page')
        pg.answers = ['1', 'restoring the first copy']; pg.click('#history')
        check('revision restore brings back the old draft', until(pg, lambda: one("select title from public.public_site_pages where slug='help-page';") == 'Help page'), pg.inner_text('#message'))
        check('page stays online during a restore', shim.rpc(None, 'get_published_site_page', {'p_slug': 'help-page'}) is not None)
        pg.answers = ['taking it offline for review']; pg.wait_for_timeout(500); pg.click('#unpublish')
        check('page unpublished', until(pg, lambda: shim.rpc(None, 'get_published_site_page', {'p_slug': 'help-page'}) is None), pg.inner_text('#message'))
        pg.context.close()

    def support():
        pg = open_as(OWNER, 'admin/owner-support.html')
        pg.fill('#query', 'customer@'); pg.click('#search'); pg.click('#results button')
        pg.fill('#note', 'called the customer'); pg.click('#add [type=submit]')
        check('support note saved', until(pg, lambda: one("select count(*) from public.platform_support_notes where internal_note='called the customer';") == '1'), pg.inner_text('#status'))
        pg.fill('#ticket-subject', 'Cannot print'); pg.fill('#ticket-description', 'Printing fails on A4 paper'); pg.click('#ticket-create [type=submit]')
        check('support ticket created', until(pg, lambda: one("select count(*) from public.platform_support_tickets where subject='Cannot print';") == '1'), pg.inner_text('#status'))
        card = pg.locator('#tickets article', has_text='Cannot print').first
        card.locator('select').first.select_option('resolved'); pg.answers = ['fixed over phone']; card.locator('button:has-text("Update ticket")').click()
        check('ticket status updated', until(pg, lambda: one("select status from public.platform_support_tickets where subject='Cannot print';") == 'resolved'), pg.inner_text('#status'))
        card = pg.locator('#tickets article', has_text='Cannot print').first
        card.locator('input[placeholder="Internal comment"]').fill('confirmed by customer'); card.locator('button:has-text("Add comment")').click()
        check('ticket comment added', until(pg, lambda: 'confirmed by customer' in card.inner_text()), pg.inner_text('#status'))
        pg.context.close()

    def roles():
        pg = open_as(OWNER, 'admin/owner-roles.html')
        pg.fill('#query', 'staff@'); pg.click('#search'); row = pg.locator('#results .person').first
        row.locator('select').select_option('analyst'); row.locator('input').fill('monthly reporting work'); row.locator('button:has-text("Assign / update")').click()
        check('platform role assigned', until(pg, lambda: one(f"select role_key from public.platform_roles where user_id={lit(STAFF[0])};") == 'analyst'), pg.inner_text('#status'))
        a = open_as(STAFF, 'admin/owner-analytics.html')
        check('analyst can read analytics', until(a, lambda: 'Total accounts' in a.inner_text('body')), a.inner_text('body')[:150]); a.context.close()
        b = open_as(STAFF, 'admin/owner-billing.html')
        check('analyst can read billing', until(b, lambda: 'No verified paid invoices' in b.inner_text('body')), b.inner_text('body')[:200])
        check('analyst has no coupon editor', not b.is_visible('#coupon-form')); b.context.close()
        c = open_as(STAFF, 'admin/owner-control.html')
        check('analyst cannot open the control centre', not c.is_visible('#content')); c.context.close()
        pg.wait_for_timeout(500); pg.answers = ['project finished now']; pg.locator('#results button:has-text("Revoke platform role")').click()
        check('platform role revoked', until(pg, lambda: one(f"select count(*) from public.platform_roles where user_id={lit(STAFF[0])};") == '0'), pg.inner_text('#status'))
        pg.context.close()

    def payments():
        pg = open_as(OWNER, 'admin/owner-manual-payments.html')
        pg.check('#enabled'); pg.fill('#receiver-name', 'Test Receiver'); pg.fill('#jazzcash', '03001234567'); pg.click('#settings [type=submit]')
        check('receiving details saved', until(pg, lambda: shim.rpc(CUST[0], 'manual_payment_instructions', {}).get('receiver_name') == 'Test Receiver'), pg.inner_text('#settings-error'))
        def submit(ref):
            o = shim.rpc(CUST[0], 'create_plan_order', {'p_org': ORG, 'p_plan': 'pro'})[0]
            return shim.rpc(CUST[0], 'submit_manual_payment', {'p_order_id': o['order_id'], 'p_method': 'jazzcash', 'p_sender_name': 'Ali', 'p_transaction_ref': ref})
        first = submit('TID100001')
        check('a submitted payment does not activate the plan', one(f'select plan_id from public.organizations where id={lit(ORG)};') != 'pro' or shim.rpc(CUST[0], 'org_trial_status', {'p_org': ORG})['paid_active'] is False)
        pg.click('#refresh'); pg.wait_for_timeout(900)
        row = pg.locator('#requests tr', has_text='TID100001')
        pg.answers = ['reference not found in statement']; row.locator('button:has-text("Reject")').click()
        check('payment rejected', until(pg, lambda: one(f'select status from public.manual_payment_submissions where id={lit(first)};') == 'rejected'), pg.inner_text('#status'))
        second = submit('TID100002'); pg.click('#refresh'); pg.wait_for_timeout(900)
        row = pg.locator('#requests tr', has_text='TID100002'); pg.answers = ['']; row.locator('button:has-text("Approve")').click()
        check('payment approved', until(pg, lambda: one(f'select status from public.manual_payment_submissions where id={lit(second)};') == 'approved'), pg.inner_text('#status'))
        st = shim.rpc(CUST[0], 'org_trial_status', {'p_org': ORG})
        check('approval activates the paid plan', st['paid_active'] and st['plan_id'] == 'pro', st)
        check('approval creates one invoice', one(f'select count(*) from public.platform_invoices where org_id={lit(ORG)};') == '1')
        try:
            shim.rpc(OWNER[0], 'platform_review_manual_payment', {'p_id': second, 'p_approve': True}); check('second approval is refused', False)
        except shim.DbError:
            check('second approval is refused', True)
        pg.fill('form select[name=m] ~ *, form [name=t]', 'QELVYRO Receiving') if False else pg.fill('[name=t]', 'QELVYRO Receiving'); pg.fill('[name=i]', 'Send then submit the TID'); pg.click('button:has-text("Save method")')
        check('payment method details saved', until(pg, lambda: one("select account_title from public.manual_method_details where method='easypaisa';") == 'QELVYRO Receiving'), pg.inner_text('#status'))
        with pg.expect_download() as dl: pg.click('button:has-text("Export CSV")')
        check('payments export as CSV', 'TID100002' in open(dl.value.path()).read())
        pg.context.close()
        b = open_as(OWNER, 'admin/owner-billing.html')
        check('billing page lists the invoice', until(b, lambda: 'QV-' in b.inner_text('#invoices') or 'paid' in b.inner_text('#invoices').lower()), b.inner_text('#invoices')[:120])
        b.fill('#code', 'WELCOME10'); b.fill('#discount-value', '1000'); b.click('#coupon-form [type=submit]')
        check('coupon saved', until(b, lambda: one("select count(*) from public.platform_coupons where code='WELCOME10';") == '1'), b.inner_text('#coupon-error'))
        until(b, lambda: b.locator('#coupons [data-edit]').count() > 0); b.click('#coupons [data-edit]'); b.wait_for_timeout(600); b.select_option('#active', 'false'); b.click('#coupon-form [type=submit]')
        check('coupon paused', until(b, lambda: one("select active from public.platform_coupons where code='WELCOME10';") == 'f'), b.inner_text('#coupon-error'))
        b.context.close()

    def console():
        pg = open_as(OWNER, 'admin/index.html')
        for tab, text in (('overview', 'Workspaces'), ('orgs', 'Customer Shop'), ('users', 'customer@test.local'), ('orders', 'Customer Shop'), ('audit', 'trial')):
            pg.click(f'[data-t="{tab}"]')
            check(f'console tab {tab} shows database data', until(pg, lambda: text.lower() in pg.inner_text('#pane').lower()), pg.inner_text('#pane')[:100])
        for tab, key, table, ident in (('orgs', 'os', 'organizations', ORG), ('users', 'us', 'profiles', CUST[0])):
            for want in ('suspended', 'active'):
                pg.click(f'[data-t="{tab}"]'); pg.click(f'button[data-{key}="{ident}"]'); pg.fill('#rs', 'policy review'); pg.click('#rsy')
                check(f'{table[:-1]} set to {want}', until(pg, lambda: one(f'select status from public.{table} where id={lit(ident)};') == want), pg.inner_text('body')[-200:])
                if want == 'suspended':
                    app = open_as(CUST, f'app/index.html?org={ORG}')
                    if tab == 'orgs': until(app, lambda: 'workspace suspended' in app.inner_text('body').lower(), 8000)
                    try:
                        res = shim.rpc(CUST[0], 'push_records', {'p_org': ORG, 'p_rows': [{'c': 'customers', 'id': 'z1', 'data': {'id': 'z1'}, 'ts': 1}]})
                        refused = len(res['rejected']) == 1
                    except shim.DbError:
                        refused = True
                    check(f'suspended {table[:-1]} cannot write', refused)
                    if tab == 'orgs': check('suspended workspace page is shown', 'suspended' in app.inner_text('body').lower(), app.inner_text('body')[:150])
                    app.context.close()
        pg.context.close()

    for name, fn in (('access', access), ('control', control), ('plans', plans), ('brand', brand), ('email', email), ('features', features), ('cms', cms), ('support', support), ('roles', roles), ('payments', payments), ('console', console)):
        area(name, fn)
    browser.close()

PAGE_ERRORS = [e for e in PAGE_ERRORS if 'ViewTransition' not in e[1] and 'Transition was' not in e[1]]   # headless-only: the hidden tab skips the animation
check('no uncaught page errors', not PAGE_ERRORS, PAGE_ERRORS[:4])
passed = sum(ok for _, ok in RESULTS)
print(f'admin database flows: {passed} passed, {len(RESULTS) - passed} failed')
one_time = sorted({e for e in shim.ERRORS if e[0] not in ('42501',)})
print('server errors seen (incl. expected refusals):', one_time[:12])
psql_drop = shim.psql(f'drop database if exists {shim.DB};', 'postgres')
sys.exit(0 if passed == len(RESULTS) else 1)
