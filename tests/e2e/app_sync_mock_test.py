import os
import json, base64, time, threading, http.server, socketserver, functools, sys
from playwright.sync_api import sync_playwright
ORG='11111111-1111-1111-1111-111111111111'; UID='22222222-2222-2222-2222-222222222222'
ROLE=sys.argv[1] if len(sys.argv)>1 else 'owner'
store={}  # (c,id)->row
def put(c,i,data,deleted=False,ts=1):
    store[(c,i)]={'collection':c,'id':i,'data':data,'deleted':deleted,'client_ts':ts,'updated_at':time.strftime('%Y-%m-%dT%H:%M:%S.000Z',time.gmtime())}
put('meta','settings',{'id':'settings','setupDone':True,'bizType':'shop','bizName':'Seeded Co','currency':'PKR','schemaVersion':3,'brand':'#8B5CF6'})
put('customers','c-seed',{'id':'c-seed','name':'Seeded Customer','phone':'','active':True,'monthlyFee':0})
pushes=[]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
Handler=functools.partial(H,directory=os.environ.get('QV_E2E_SITE','/tmp/e2e/site'))
socketserver.TCPServer.allow_reuse_address=True; srv=socketserver.TCPServer(('127.0.0.1',8791),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'}
def jwt():
    b=lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b'=').decode()
    return b({'alg':'HS256'})+'.'+b({'sub':UID,'exp':4102444800,'role':'authenticated'})+'.sig'
session={'access_token':jwt(),'refresh_token':'r','token_type':'bearer','expires_in':99999999,'expires_at':4102444800,'user':{'id':UID,'aud':'authenticated','email':'me@test.co','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
def handle(route,req):
    u=req.url; m=req.method
    if m=='OPTIONS': return route.fulfill(status=204,headers=CORS)
    def js(o,s=200): route.fulfill(status=s,headers={**CORS,'content-type':'application/json'},body=json.dumps(o))
    single='pgrst.object' in (req.headers.get('accept') or '')
    if '/rest/v1/memberships' in u: return js([{'role':ROLE,'organizations':{'id':ORG,'name':'Test Co','status':'active','plan_id':'free','created_at':'2026-01-01'}}])
    if '/rest/v1/plans' in u: return js({'name':'Free'} if single else [{'name':'Free'}])
    if '/rpc/org_trial_status' in u: return js({'has_access':True,'trial_status':'active','trial_active':True,'trial_ends_at':'2099-01-01T00:00:00Z'})
    if '/rpc/am_i_platform_admin' in u: return js(False)
    if '/rpc/push_records' in u:
        body=json.loads(req.post_data); pushes.append(body); rej=[]
        for r in body['p_rows']:
            if ROLE=='viewer': rej.append({'c':r['c'],'id':r['id'],'reason':'denied'}); continue
            put(r['c'],r['id'],None if r.get('deleted') else r['data'],r.get('deleted',False),r['ts'])
        return js({'applied':len(body['p_rows'])-len(rej),'rejected':rej})
    if '/rest/v1/records' in u:
        from urllib.parse import urlparse,parse_qs
        q=parse_qs(urlparse(u).query); off=int(q.get('offset',['0'])[0]); lim=int(q.get('limit',['1000'])[0]); return js([v for v in store.values()][off:off+lim])
    if '/auth/v1/user' in u: return js(session['user'])
    return js({})
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':800}); pg=ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console',lambda m: errs.append('console:'+m.text) if m.type=='error' and 'WebSocket' not in m.text and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
    ctx.route('https://mock.supabase.co/**',handle)
    ctx.add_init_script('try{if(!localStorage.getItem("qv-auth"))localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')}catch(e){}')
    pg.goto('http://127.0.0.1:8791/app/index.html?org='+ORG)
    pg.wait_for_selector('#app.on',timeout=15000)
    print('booted; role=',pg.evaluate('QV.role'),'readOnly=',pg.evaluate('QV.readOnly'))
    print('title:',pg.title())
    pg.goto('http://127.0.0.1:8791/app/index.html?org='+ORG+'#/customers'); pg.wait_for_timeout(800)
    print('seeded customer visible:', 'Seeded Customer' in pg.inner_text('#view'))
    pg.screenshot(path='/tmp/e2e/app_'+ROLE+'_customers.png')
    # remote change arrives live
    put('customers','c-remote',{'id':'c-remote','name':'Remote Added','phone':'','active':True,'monthlyFee':0},ts=5)
    pg.evaluate('QVSync._debug.pull(false)'); pg.wait_for_timeout(800)
    print('remote change applied live:', 'Remote Added' in pg.inner_text('#view'))
    # tombstone from remote
    put('customers','c-remote',None,True,ts=9); pg.evaluate('QVSync._debug.pull(false)'); pg.wait_for_timeout(600)
    print('remote delete applied live:', 'Remote Added' not in pg.inner_text('#view'))
    # local write via engine UI: add customer
    pg.goto('http://127.0.0.1:8791/app/index.html?org='+ORG+'#/customers'); pg.wait_for_timeout(600)
    btns=pg.locator('#view button, #view a, #top button, #top a').all_inner_texts()
    print('buttons:',[x.strip() for x in btns if x.strip()][:12])
    pg.locator('text=Add customer >> visible=true').first.click(); pg.wait_for_timeout(600)
    print('form inputs:',pg.evaluate("Array.from(document.querySelectorAll('input,textarea')).map(function(e){return e.name||e.id}).slice(0,8)"))
    try:
        pg.fill('[name=name]','Pushed Customer')
        pg.locator('[data-act*=save], button.pri').last.click(); pg.wait_for_timeout(2500)
    except Exception as e: print('form err',str(e)[:120])
    print('pushes:',len(pushes),[ (r['c'],r['id']) for b in pushes for r in b['p_rows']][:6])
    print('cloud has pushed customer:', any((v['data'] or {}).get('name')=='Pushed Customer' for v in store.values()))
    print('toasts:',pg.inner_text('#toasts')[:150])
    if ROLE=='owner':
        n0=len(pushes); ctx.set_offline(True)
        pg.goto('http://127.0.0.1:8791/app/index.html?org='+ORG+'#/customers'); pg.wait_for_timeout(500)
        pg.locator('text=Add customer >> visible=true').first.click(); pg.wait_for_timeout(400)
        pg.fill('[name=name]','Offline Customer'); pg.locator('button.pri').last.click(); pg.wait_for_timeout(1800)
        print('offline pending:',pg.evaluate('QVSync.status()'), 'outbox keys:',pg.evaluate('Object.keys(QVSync._debug.outbox()).length'))
        ctx.set_offline(False); pg.evaluate('window.dispatchEvent(new Event("online"))'); pg.wait_for_timeout(3500)
        print('after reconnect:',pg.evaluate('QVSync.status()'),'| in cloud:',any((v['data'] or {}).get('name')=='Offline Customer' for v in store.values()))
        pg.reload(); pg.wait_for_selector('#app.on'); pg.goto('http://127.0.0.1:8791/app/index.html?org='+ORG+'#/customers'); pg.wait_for_timeout(700)
        print('persisted after reload:','Offline Customer' in pg.inner_text('#view'))
    print('hidden routes for role:', pg.evaluate('Object.keys(QV.hidden)'))
    print('system check:', pg.evaluate('(function(){var r=__appDebug.check();var ok=r.filter(function(x){return x.ok}).length;return ok+"/"+r.length+" "+JSON.stringify(r.filter(function(x){return !x.ok}).map(function(x){return x.name+": "+x.det}))})()'))
    print('sync status:',pg.evaluate('QVSync.status()'))
    print('errors:',errs[:5])
    pg.screenshot(path='/tmp/e2e/app_'+ROLE+'_final.png')
    b.close()
print('pushes so far:',len(pushes))
