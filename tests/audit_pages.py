# Overflow, unlabeled fields, missing alt, unnamed buttons, low contrast on every non-app page.
# Run with QV_E2E_SITE pointing to a configured copy of the site.
import glob,os
root=os.environ.get('QV_E2E_SITE','.')
exec(open(os.path.join(root,'tests/e2e/app_sync_mock_test.py')).read().split('with sync_playwright() as p:')[0].replace('8791','8893'))
def h(route,req):
    u=req.url
    if req.method!='OPTIONS' and ('am_i_platform_admin' in u or 'platform_has_permission' in u): return route.fulfill(headers=CORS,content_type='application/json',body='true')
    if req.method!='OPTIONS' and '/rpc/platform_' in u: return route.fulfill(headers=CORS,content_type='application/json',body='[]')
    handle(route,req)
JS="""()=>{const o=[],vis=e=>e.offsetParent!==null;
if(document.documentElement.scrollWidth>innerWidth+1)o.push('overflow');
document.querySelectorAll('input,select,textarea').forEach(e=>{if(vis(e)&&e.type!='hidden'&&!e.labels.length&&!e.getAttribute('aria-label'))o.push('nolabel '+(e.id||e.name||e.type))});
document.querySelectorAll('img').forEach(e=>{if(!e.hasAttribute('alt'))o.push('noalt')});
document.querySelectorAll('button,a[href]').forEach(e=>{if(vis(e)&&!e.textContent.trim()&&!e.getAttribute('aria-label')&&!e.querySelector('img[alt]:not([alt=""])'))o.push('noname')});
if(!document.querySelector('h1'))o.push('no h1');
const P=s=>(s.match(/[\\d.]+/g)||[]).map(Number),L=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
document.querySelectorAll('body *').forEach(e=>{if(!vis(e)||![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()))return;let b=e,bg;while(b){const c=P(getComputedStyle(b).backgroundColor);if(c.length==3||c[3]>.9){bg=c;break}b=b.parentElement}bg=bg||[255,255,255];const s=getComputedStyle(e),a=L(P(s.color)),z=L(bg),r=(Math.max(a,z)+.05)/(Math.min(a,z)+.05);if(r<(parseFloat(s.fontSize)>=24?3:4.5))o.push('contrast '+e.tagName+'.'+e.className+' '+e.textContent.trim().slice(0,20))});
return [...new Set(o)].slice(0,4)}"""
bad=0
with sync_playwright() as p:
    b=p.chromium.launch()
    for scheme in ('light','dark'):
        for w in (320,1280):
            for page in sorted(glob.glob(root+'/*.html')+glob.glob(root+'/admin/*.html')):
                n=os.path.relpath(page,root)
                c=b.new_context(viewport={'width':w,'height':800},color_scheme=scheme,service_workers='block'); c.route('https://mock.supabase.co/**',h)
                if n!='auth.html': c.add_init_script('localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')')
                g=c.new_page()
                try:
                    g.goto('http://127.0.0.1:8893/'+n+'?org='+ORG,timeout=6000); g.wait_for_timeout(700); r=g.evaluate(JS)
                    if r: bad+=1; print(scheme,w,n,r)
                except Exception as e: print(n,'ERR',str(e)[:60])
                c.close()
print('pages with findings:',bad)
