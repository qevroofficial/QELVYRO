import os
import json, base64, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
ORG='11111111-1111-1111-1111-111111111111'; UID='22222222-2222-2222-2222-222222222222'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
srv=socketserver.TCPServer(('127.0.0.1',8792),functools.partial(H,directory=os.environ.get('QV_E2E_SITE','/tmp/e2e/site'))); threading.Thread(target=srv.serve_forever,daemon=True).start()
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
b64=lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b'=').decode()
session={'access_token':b64({'alg':'HS256'})+'.'+b64({'sub':UID,'exp':4102444800})+'.s','refresh_token':'r','token_type':'bearer','expires_in':99999999,'expires_at':4102444800,'user':{'id':UID,'aud':'authenticated','email':'me@test.co','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
def handle(route,req):
    u=req.url
    if req.method=='OPTIONS': return route.fulfill(status=204,headers=CORS)
    def js(o): route.fulfill(status=200,headers={**CORS,'content-type':'application/json'},body=json.dumps(o))
    single='pgrst.object' in (req.headers.get('accept') or '')
    if '/rest/v1/memberships' in u: return js([{'role':'owner','organizations':{'id':ORG,'name':'Test Co','status':'active','plan_id':'free','created_at':'2026-01-01'}}])
    if '/rest/v1/plans' in u: return js([{'id':'free','name':'Free','max_members':3,'max_records':5000,'sort_order':1},{'id':'pro','name':'Pro','max_members':15,'max_records':100000,'sort_order':2},{'id':'business','name':'Business','max_members':None,'max_records':None,'sort_order':3}])
    if '/rest/v1/invitations' in u: return js([{'id':'i1','email':'new@x.co','role':'staff','status':'pending','created_at':'2026-01-01','expires_at':'2099-01-01'}])
    if '/rpc/org_trial_status' in u: return js({'has_access':True,'trial_status':'active','trial_active':True,'trial_ends_at':'2099-01-01T00:00:00Z'})
    if '/rpc/am_i_platform_admin' in u: return js(True)
    if '/rpc/org_usage' in u: return js({'plan':'Free','plan_id':'free','members':2,'max_members':3,'records':120,'max_records':5000})
    if '/rpc/list_members' in u: return js([{'user_id':UID,'email':'me@test.co','full_name':'Me Owner','role':'owner','joined':'2026-01-01'},{'user_id':'33333333-3333-3333-3333-333333333333','email':'sam@test.co','full_name':'Sam','role':'staff','joined':'2026-01-02'}])
    if '/rpc/admin_overview' in u: return js({'users':12,'suspended_users':1,'organizations':5,'suspended_orgs':0,'records':4210,'by_plan':{'free':4,'pro':1},'signups_30d':7})
    if '/rpc/admin_list_orgs' in u: return js([{'id':ORG,'name':'Test Co','plan_id':'free','status':'active','owner_email':'me@test.co','members':2,'records':120,'created_at':'2026-01-01'}])
    if '/rpc/admin_list_users' in u: return js([{'id':UID,'email':'me@test.co','full_name':'Me','status':'active','orgs':1,'created_at':'2026-01-01'}])
    return js([])
pages=['admin/mfa.html','index.html','pricing.html','security.html','privacy.html','terms.html','auth.html?mode=signup','workspaces.html','team.html?org='+ORG,'admin/index.html']
with sync_playwright() as p:
    b=p.chromium.launch()
    for scheme in ['light','dark']:
      for w,h,tag in [(1280,800,'desktop'),(390,800,'mobile')]:
        ctx=b.new_context(viewport={'width':w,'height':h},color_scheme=scheme); ctx.route('https://mock.supabase.co/**',handle)
        ctx.add_init_script('try{if(!localStorage.getItem("qv-auth"))localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')}catch(e){}')
        for pgname in pages:
            if pgname.startswith('auth') : continue
            pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            pg.goto('http://127.0.0.1:8792/'+pgname); pg.wait_for_timeout(900)
            sw=pg.evaluate('document.documentElement.scrollWidth>document.documentElement.clientWidth+1')
            name=pgname.split('?')[0].replace('/','_').replace('.html','')
            if scheme=='dark' or tag=='mobile' and name in('index','team','admin_index'): pg.screenshot(path=f'/tmp/e2e/p_{name}_{scheme}_{tag}.png')
            if errs or sw: print('ISSUE',scheme,tag,pgname,'jserr=',errs[:2],'hscroll=',sw)
            pg.close()
        ctx.close()
    # auth page without session
    ctx=b.new_context(viewport={'width':390,'height':800}); ctx.route('https://mock.supabase.co/**',handle); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8792/auth.html?mode=signup&invite='+'a'*64); pg.wait_for_timeout(700)
    print('auth title:',pg.inner_text('#ttl'),'| invite note shown:',pg.is_visible('#invnote'),'| errs',errs)
    pg.fill('#em','bad'); pg.fill('#pw','short'); pg.click('#go'); print('validation:',pg.inner_text('#err'))
    pg.screenshot(path='/tmp/e2e/p_auth_mobile.png'); ctx.close()
    pg2=b.new_context(viewport={'width':390,'height':800}); pg2.route('https://mock.supabase.co/**',handle); pg2.add_init_script('try{localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')}catch(e){}'); q=pg2.new_page(); q.goto('http://127.0.0.1:8792/admin/mfa.html'); q.wait_for_timeout(900); print('mfa page:',q.inner_text('#box')[:140].replace('\n',' | '))
    b.close()
print('pages checked')
