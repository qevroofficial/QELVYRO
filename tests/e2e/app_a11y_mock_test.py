# Workspace: no sideways scroll at 320px, controls have names, Escape closes dialogs; light and dark.
import os, sys, re
src = open('tests/e2e/app_sync_mock_test.py').read()
exec(src[:src.index('with sync_playwright')].replace('8791', '8786'))
NAMES = '''()=>[...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea')].filter(e=>e.offsetParent&&!(e.innerText||'').trim()&&!e.getAttribute('aria-label')&&!e.getAttribute('title')&&!(e.labels&&e.labels.length)&&!e.getAttribute('placeholder')).map(e=>e.outerHTML.slice(0,80))'''
CON = '''()=>{const P=c=>(c.match(/[\\d.]+/g)||[]).map(Number),L=c=>{const a=c.slice(0,3).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2]};const o={};
for(const e of document.querySelectorAll('body *')){if(![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())||!e.offsetParent)continue;let b=e,bg,img=false;while(b){const s=getComputedStyle(b);if(s.backgroundImage!='none')img=true;const c=P(s.backgroundColor);if(c.length&&(c[3]??1)>.9){bg=c;break}b=b.parentElement}
if(!bg||img)continue;const s=getComputedStyle(e),a=L(P(s.color)),z=L(bg),r=(Math.max(a,z)+.05)/(Math.min(a,z)+.05);if(r<(parseFloat(s.fontSize)>=24?3:4.5))o[e.parentElement.outerHTML.slice(0,90)+' '+s.color+' on '+bg.slice(0,3)]=r.toFixed(2)}return Object.entries(o)}'''
with sync_playwright() as p:
    b = p.chromium.launch(); over = []; unnamed = set(); low = {}; stuck = []
    for scheme in ('light', 'dark'):
        ctx = b.new_context(color_scheme=scheme, viewport={'width': 320, 'height': 700}); ctx.route('https://mock.supabase.co/**', handle)
        ctx.add_init_script('localStorage.setItem("qv-auth",' + json.dumps(json.dumps(session)) + ')')
        pg = ctx.new_page(); pg.goto('http://127.0.0.1:8786/app/index.html?org=' + ORG); pg.wait_for_selector('#app.on')
        for r in 'home bills customers items quotes expenses reports settings more files appts'.split():
            pg.evaluate('r => location.hash = "#/" + r', r); pg.wait_for_timeout(500)
            if pg.evaluate('document.documentElement.scrollWidth - innerWidth') > 0: over.append((scheme, r))
            unnamed.update(pg.evaluate(NAMES))
            for k, v in pg.evaluate(CON): low[scheme + ' ' + k] = v
        pg.evaluate('location.hash = "#/customers"'); pg.wait_for_timeout(500)
        pg.locator('[data-act]:visible').filter(has_text=re.compile('Add')).first.click(); pg.wait_for_timeout(400)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        if pg.locator('.modal:visible').count(): stuck.append(scheme)
        ctx.close()
    print('overflow', over); print('unnamed', list(unnamed)[:5]); print('low contrast', len(low), list(low.items())[:8]); print('escape failed', stuck)
    sys.exit(1 if over or unnamed or low or stuck else 0)
